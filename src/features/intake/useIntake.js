// All intake behaviour, with no markup: state, draft persistence, validation,
// private uploads and submission. Presentational components receive what this
// returns as props, so the look can be redesigned without touching any of it.

import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { submitLandingIntake } from "@/lib/intake-fns";
import { MAX_FILES, checkUploadCandidate, parseContact, parseQuantity, validateChapter } from "./schema";

// v2: exact quantities, who it's for, decoration and delivery. A v1 draft keeps the answers
// that still mean the same thing (type, stage, involvement, notes, files, name, contact); its
// garment and quantity-range choices no longer exist, so those are asked again.
const DRAFT_KEY = "ora-landing-intake-v2";
const V1_DRAFT_KEY = "ora-landing-intake-v1";
const V1_CARRIED = ["project_type", "development_stage", "involvement", "details", "files", "name", "contact", "idempotency_key", "started_at"];
export const CHAPTER_COUNT = 3;

const newKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `ora-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const blankDraft = () => ({
  project_type: "",
  order_type: "",
  organization_name: "",
  garments: [],
  quantity_exact: "",
  quantity_undecided: false,
  development_stage: "",
  decoration_methods: [],
  involvement: "",
  fulfilment_method: "",
  requested_date: "",
  details: "",
  files: [],
  name: "",
  contact: "",
  chapter: 0,
  started_at: 0,
  idempotency_key: newKey(),
});

/** The default upload adapter: Base44 private storage (never a public URL). */
async function uploadPrivate(file) {
  const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
  return file_uri;
}

export function useIntake({ upload = uploadPrivate, submit = submitLandingIntake } = {}) {
  const [draft, setDraft] = useState(blankDraft);
  const [hydrated, setHydrated] = useState(false);
  const [restored, setRestored] = useState(false);
  const [errors, setErrors] = useState({});
  const [errorSignal, setErrorSignal] = useState(0); // bumps on each failed validation attempt
  const [uploads, setUploads] = useState({ busy: 0, error: "" });
  const [status, setStatus] = useState({ submitting: false, error: "", result: null });
  const honeypot = useRef("");

  // Restore a draft after hydration (browser storage is never read during render).
  useEffect(() => {
    try {
      let stored = JSON.parse(window.localStorage.getItem(DRAFT_KEY) || "null");
      const v1 = JSON.parse(window.localStorage.getItem(V1_DRAFT_KEY) || "null");
      if (!stored && v1) stored = Object.fromEntries(V1_CARRIED.filter((key) => key in v1).map((key) => [key, v1[key]]));
      if (v1) window.localStorage.removeItem(V1_DRAFT_KEY);
      if (stored?.idempotency_key && stored.started_at) {
        setDraft({ ...blankDraft(), ...stored });
        setRestored(true);
      }
    } catch {
      /* storage unavailable: the intake still works for this visit */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || !draft.started_at || status.result) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* ignore */
    }
  }, [draft, hydrated, status.result]);

  const update = useCallback((patch) => {
    setDraft((prev) => ({ ...prev, started_at: prev.started_at || Date.now(), ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((key) => delete next[key]);
      return next;
    });
  }, []);

  const toggleGarment = useCallback(
    (garment) =>
      setDraft((prev) => {
        const has = prev.garments.includes(garment);
        let garments = has ? prev.garments.filter((g) => g !== garment) : [...prev.garments, garment];
        // "Not sure yet" is exclusive of specific garments.
        if (!has && garment === "Not sure yet") garments = ["Not sure yet"];
        else if (!has) garments = garments.filter((g) => g !== "Not sure yet");
        setErrors((e) => ({ ...e, garments: undefined }));
        return { ...prev, started_at: prev.started_at || Date.now(), garments };
      }),
    [],
  );

  // Multi-select where "Not sure yet" (undecided) excludes the specific choices, and vice versa.
  const toggleDecoration = useCallback(
    (method) =>
      setDraft((prev) => {
        const has = prev.decoration_methods.includes(method);
        let list = has ? prev.decoration_methods.filter((m) => m !== method) : [...prev.decoration_methods, method];
        if (!has && method === "undecided") list = ["undecided"];
        else if (!has) list = list.filter((m) => m !== "undecided");
        setErrors((e) => ({ ...e, decoration_methods: undefined }));
        return { ...prev, started_at: prev.started_at || Date.now(), decoration_methods: list };
      }),
    [],
  );

  /** Returns true when the chapter is valid; otherwise sets errors and returns false. */
  const fail = (found) => {
    setErrors(found);
    setErrorSignal((n) => n + 1);
  };

  const check = (index) => {
    const found = validateChapter(index, draft);
    if (Object.keys(found).length) {
      fail(found);
      return false;
    }
    setErrors({});
    return true;
  };

  const goTo = (index) => setDraft((prev) => ({ ...prev, chapter: Math.max(0, Math.min(CHAPTER_COUNT - 1, index)) }));
  const next = () => {
    if (!check(draft.chapter)) return false;
    goTo(draft.chapter + 1);
    return true;
  };
  const back = () => {
    setErrors({});
    goTo(draft.chapter - 1);
  };
  /** Jump to an earlier chapter, or a later one only if every chapter before it is complete. */
  const jump = (index) => {
    for (let i = 0; i < index; i += 1) {
      const found = validateChapter(i, draft);
      if (Object.keys(found).length) {
        goTo(i);
        fail(found);
        return;
      }
    }
    setErrors({});
    goTo(index);
  };

  const addFiles = async (fileList) => {
    const incoming = Array.from(fileList ?? []);
    if (!incoming.length) return;
    if (draft.files.length + incoming.length > MAX_FILES) {
      setUploads((u) => ({ ...u, error: `You can attach up to ${MAX_FILES} files.` }));
      return;
    }
    const problems = [];
    const valid = incoming.filter((file) => {
      const problem = checkUploadCandidate(file);
      if (problem) problems.push(problem);
      return !problem;
    });
    setUploads((u) => ({ busy: u.busy + valid.length, error: problems.join(" ") }));
    for (const file of valid) {
      try {
        const file_uri = await upload(file);
        setDraft((prev) => ({
          ...prev,
          started_at: prev.started_at || Date.now(),
          files: [...prev.files, { file_uri, file_name: file.name, file_type: file.type || "", size: file.size }],
        }));
      } catch (error) {
        problems.push(`${file.name} didn't upload${error?.message ? ` (${error.message})` : ""}. Try again.`);
        setUploads((u) => ({ ...u, error: problems.join(" ") }));
      } finally {
        setUploads((u) => ({ ...u, busy: u.busy - 1 }));
      }
    }
  };

  const removeFile = (file_uri) =>
    setDraft((prev) => ({ ...prev, files: prev.files.filter((f) => f.file_uri !== file_uri) }));

  const send = async () => {
    for (let i = 0; i < CHAPTER_COUNT; i += 1) {
      const found = validateChapter(i, draft);
      if (Object.keys(found).length) {
        fail(found);
        goTo(i);
        return;
      }
    }
    if (uploads.busy) {
      setStatus((s) => ({ ...s, error: "Hold on — your files are still uploading." }));
      return;
    }
    setStatus({ submitting: true, error: "", result: null });
    try {
      const result = await submit({
        data: {
          idempotency_key: draft.idempotency_key,
          project_type: draft.project_type,
          order_type: draft.order_type,
          organization_name: draft.order_type === "organization" ? draft.organization_name.trim() : "",
          garments: draft.garments,
          quantity_exact: draft.quantity_undecided ? null : parseQuantity(draft.quantity_exact),
          quantity_undecided: !!draft.quantity_undecided,
          decoration_methods: draft.decoration_methods,
          fulfilment_method: draft.fulfilment_method,
          requested_date: draft.requested_date,
          development_stage: draft.development_stage,
          involvement: draft.involvement,
          details: draft.details.trim(),
          files: draft.files,
          name: draft.name.trim(),
          contact: draft.contact.trim(),
          intake_seconds: Math.max(0, Math.round((Date.now() - (draft.started_at || Date.now())) / 1000)),
          honeypot: honeypot.current,
          origin: window.location.origin,
        },
      });
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }
      setStatus({ submitting: false, error: "", result });
    } catch (error) {
      setStatus({
        submitting: false,
        error:
          error?.message && !/^\s*[{[]/.test(error.message)
            ? error.message
            : "We couldn't reach the studio. Your answers are saved on this device — please try again.",
        result: null,
      });
    }
  };

  const reset = () => {
    setDraft(blankDraft());
    setErrors({});
    setRestored(false);
    setStatus({ submitting: false, error: "", result: null });
  };

  return {
    draft,
    hydrated,
    restored,
    errors,
    errorSignal,
    uploads,
    status,
    contact: parseContact(draft.contact),
    update,
    toggleGarment,
    toggleDecoration,
    next,
    back,
    jump,
    addFiles,
    removeFile,
    send,
    reset,
    setHoneypot: (value) => {
      honeypot.current = value;
    },
  };
}
