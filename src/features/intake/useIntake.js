import { captureCampaign } from "@/lib/campaign";
// All intake behaviour, with no markup: state, draft persistence, validation,
// private uploads and submission. Presentational components receive what this
// returns as props, so the look can be redesigned without touching any of it.

import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { submitLandingIntake } from "@/lib/intake-fns";
import {
  MAX_FILES,
  applyChange,
  asksDevelopment,
  checkUploadCandidate,
  parseContact,
  parseQuantity,
  sanitizeDraft,
  toggleService,
  validateChapter,
} from "./schema";
import { DECORATION_FOR_SERVICE, PROJECT_TYPE_UNSURE } from "./content";

// v3: adaptive pathways (audience, quantity bands, development, reorder, services). A v2 draft
// keeps every answer that still means the same thing; a v1 draft keeps what survived into v2.
const DRAFT_KEY = "ora-landing-intake-v3";
const OLD_DRAFT_KEYS = ["ora-landing-intake-v2", "ora-landing-intake-v1"];
export const CHAPTER_COUNT = 3;

const STAGE_CARRY = {
  "Just an idea": "idea",
  "References or sketches": "references",
  "Artwork ready": "artwork_ready",
  "Tech pack or samples": "sample_or_prototype",
  "Ready for production": "complete_specs",
};
const SERVICE_CARRY = { embroidery: "embroidery", printing: "printing", custom_development: "custom_development" };

const newKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `ora-${Date.now()}-${Math.random().toString(16).slice(2)}`;

// Only named milestones, never form values, contact data, file names or IDs.
function milestone(eventName) {
  if (typeof window === "undefined" || !["oracollectivestudios.com", "www.oracollectivestudios.com"].includes(window.location.hostname)) return;
  try { base44.analytics?.track({ eventName }); } catch { /* measurement must never block the inquiry */ }
}

const blankDraft = () => ({
  // Which door the client came through. Never submitted: it only decides what is asked next.
  avenue: "",
  project_type: "",
  audience: "",
  organization_name: "",
  garments: [],
  garment_note: "",
  quantity_band: "",
  quantity_exact: "",
  quantity_undecided: false,
  sample_first: false,
  low_volume_reason: "",
  design_count: "",
  services: [],
  // The services the intake pre-selected for the chosen project type, so a later change of type
  // can withdraw exactly those and leave the client's own choices alone.
  services_auto: [],
  process_stage: "",
  development_goal: "",
  development_evaluate: [],
  development_future_quantity: "",
  sample_quantity: "",
  reorder_reference: "",
  reorder_prior_email: "",
  reorder_changes: [],
  deadline_kind: "",
  deadline_is_event: false,
  requested_date: "",
  fulfilment_method: "",
  details: "",
  files: [],
  name: "",
  email: "",
  phone: "",
  preferred_contact: "email",
  chapter: 0,
  started_at: 0,
  idempotency_key: newKey(),
});

/** A saved draft from an earlier intake, translated to today's questions. */
function carryDraft(stored) {
  if (!stored?.idempotency_key || !stored?.started_at) return null;
  if (stored.quantity_band !== undefined) return sanitizeDraft({ ...blankDraft(), ...stored });
  const contact = parseContact(stored.contact ?? "");
  return sanitizeDraft({
    ...blankDraft(),
    idempotency_key: stored.idempotency_key,
    started_at: stored.started_at,
    project_type: stored.project_type === "creative_design" ? "sample_development" : (stored.project_type ?? ""),
    audience: stored.order_type === "organization" ? "organization" : stored.order_type === "individual" ? "personal" : "",
    organization_name: stored.organization_name ?? "",
    garments: stored.garments ?? [],
    quantity_exact: stored.quantity_undecided ? "" : String(stored.quantity_exact ?? ""),
    quantity_undecided: !!stored.quantity_undecided,
    services: (stored.decoration_methods ?? []).map((m) => SERVICE_CARRY[m]).filter(Boolean),
    process_stage: STAGE_CARRY[stored.development_stage] ?? "",
    deadline_kind: stored.requested_date ? "fixed_date" : "",
    requested_date: stored.requested_date ?? "",
    fulfilment_method: stored.fulfilment_method ?? "",
    details: stored.details ?? "",
    files: stored.files ?? [],
    name: stored.name ?? "",
    email: contact.kind === "email" ? stored.contact : "",
    phone: contact.kind === "phone" ? stored.contact : "",
    preferred_contact: contact.kind === "phone" ? "phone" : "email",
    chapter: 0,
  });
}

/** The default upload adapter: Base44 private storage (never a public URL). */
async function uploadPrivate(file) {
  const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
  return file_uri;
}

export function useIntake({ upload = uploadPrivate, submit = submitLandingIntake, settings } = {}) {
  const [draft, setDraft] = useState(blankDraft);
  const [hydrated, setHydrated] = useState(false);
  const [restored, setRestored] = useState(false);
  // True once this visit has actually written the draft to the device, so the page can say so
  // instead of claiming a save that hasn't happened yet.
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState({});
  const [errorSignal, setErrorSignal] = useState(0); // bumps on each failed validation attempt
  const [uploads, setUploads] = useState({ busy: 0, error: "" });
  const [status, setStatus] = useState({ submitting: false, error: "", result: null });
  const honeypot = useRef("");
  // The guidelines as they were when the draft was restored: the restore effect runs once, so it
  // reads them through a ref rather than re-running when the studio's settings arrive.
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  // A second send (a double click, Enter on the button) must never reach the server twice.
  const inFlight = useRef(false);

  // Restore a draft after hydration (browser storage is never read during render).
  useEffect(() => {
    try {
      let stored = JSON.parse(window.localStorage.getItem(DRAFT_KEY) || "null");
      if (!stored) {
        for (const key of OLD_DRAFT_KEYS) {
          const older = JSON.parse(window.localStorage.getItem(key) || "null");
          if (older) {
            stored = older;
            break;
          }
        }
      }
      OLD_DRAFT_KEYS.forEach((key) => window.localStorage.removeItem(key));
      const carried = carryDraft(stored);
      if (carried) {
        // Back to the chapter they were on after a refresh, but never past an answer that is
        // still missing — the earliest incomplete chapter wins.
        let chapter = Math.min(Number(carried.chapter) || 0, CHAPTER_COUNT - 1);
        for (let i = 0; i < chapter; i += 1) {
          if (Object.keys(validateChapter(i, carried, settingsRef.current)).length) {
            chapter = i;
            break;
          }
        }
        setDraft({ ...carried, chapter, phone: carried.preferred_contact === "phone" ? carried.phone : "" });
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
      const campaign = draft.campaign ?? captureCampaign();
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, campaign }));
      if (draft.campaign == null) setDraft((prev) => prev.idempotency_key === draft.idempotency_key ? { ...prev, campaign } : prev);
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [draft, hydrated, status.result]);

  /** One answer change, with everything it invalidates cleared. */
  const measured = useRef(new Set());
  const measureOnce = useCallback((name) => {
    if (measured.current.has(name)) return;
    measured.current.add(name);
    milestone(name);
  }, []);
  useEffect(() => {
    if (!hydrated || status.result || !draft.started_at) return;
    measureOnce("inquiry_started");
    if (draft.avenue === "branded") measureOnce("branded_selected");
    if (draft.avenue === "custom") measureOnce("custom_selected");
    if (draft.project_type === "guidance") measureOnce("guidance_selected");
    if (draft.chapter === 1) measureOnce("preferences_reached");
    if (draft.chapter === 2) measureOnce("contact_reached");
  }, [hydrated, draft.started_at, draft.avenue, draft.project_type, draft.chapter, status.result, measureOnce]);

  const update = useCallback(
    (patch) => {
      setDraft((prev) => ({ ...applyChange(prev, patch, settings), started_at: prev.started_at || Date.now() }));
      setErrors((prev) => {
        const next = { ...prev };
        Object.keys(patch).forEach((key) => delete next[key]);
        return next;
      });
    },
    [settings],
  );

  const toggleIn = useCallback(
    (field, value, exclusive) =>
      setDraft((prev) => {
        const list = prev[field] ?? [];
        let next;
        if (exclusive?.includes(value)) next = list.includes(value) ? [] : [value];
        else {
          const without = list.filter((item) => !exclusive?.includes(item));
          next = without.includes(value) ? without.filter((item) => item !== value) : [...without, value];
        }
        setErrors((e) => ({ ...e, [field]: undefined }));
        return { ...prev, started_at: prev.started_at || Date.now(), [field]: next };
      }),
    [],
  );

  const toggleGarment = useCallback(
    (garment) => toggleIn("garments", garment, ["Not sure yet"]),
    [toggleIn],
  );
  const toggleServiceItem = useCallback(
    (value) =>
      setDraft((prev) => {
        setErrors((e) => ({ ...e, services: undefined }));
        return { ...prev, started_at: prev.started_at || Date.now(), services: toggleService(prev.services ?? [], value) };
      }),
    [],
  );
  const toggleReorderChange = useCallback((value) => toggleIn("reorder_changes", value, ["same"]), [toggleIn]);
  const toggleEvaluation = useCallback((value) => toggleIn("development_evaluate", value), [toggleIn]);

  const fail = (found) => {
    setErrors(found);
    setErrorSignal((n) => n + 1);
  };

  const check = (index) => {
    const found = validateChapter(index, draft, settings);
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
    measureOnce(draft.chapter === 0 ? "vision_completed" : "preferences_completed");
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
      const found = validateChapter(i, draft, settings);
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
    if (inFlight.current) return;
    for (let i = 0; i < CHAPTER_COUNT; i += 1) {
      const found = validateChapter(i, draft, settings);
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
    inFlight.current = true;
    setStatus({ submitting: true, error: "", result: null });
    const email = draft.email.trim().toLowerCase();
    try {
      const result = await submit({
        data: {
          idempotency_key: draft.idempotency_key,
          campaign: draft.campaign ?? captureCampaign(),
          project_type: draft.project_type,
          audience: draft.audience,
          organization_name: draft.organization_name.trim(),
          garments: draft.garments,
          garment_note: draft.garment_note.trim(),
          quantity_band: draft.quantity_band,
          quantity_exact: draft.quantity_undecided ? null : parseQuantity(draft.quantity_exact) || null,
          quantity_undecided: !!draft.quantity_undecided,
          sample_first: !!draft.sample_first,
          low_volume_reason: draft.low_volume_reason,
          design_count: draft.design_count,
          services: draft.services,
          process_stage: draft.process_stage,
          development_goal: draft.development_goal,
          development_evaluate: draft.development_evaluate,
          development_future_quantity: draft.development_future_quantity,
          sample_quantity: asksDevelopment(draft) ? parseQuantity(draft.sample_quantity) || null : null,
          reorder_reference: draft.reorder_reference.trim(),
          reorder_prior_email: draft.reorder_prior_email.trim(),
          reorder_changes: draft.reorder_changes,
          deadline_kind: draft.deadline_kind,
          deadline_is_event: !!draft.deadline_is_event,
          requested_date: draft.deadline_kind === "fixed_date" ? draft.requested_date : "",
          fulfilment_method: draft.fulfilment_method || "undecided",
          involvement: draft.process_stage === "complete_specs" ? "decided" : "guided",
          decoration_methods: [...new Set(draft.services.map((s) => DECORATION_FOR_SERVICE[s]).filter(Boolean))],
          details: draft.details.trim(),
          files: draft.files,
          name: draft.name.trim(),
          email,
          phone: draft.preferred_contact === "phone" ? draft.phone.trim() : "",
          preferred_contact: draft.preferred_contact,
          // A draft resumed the next day still submits: the server's 24-hour ceiling is a sanity
          // check on the timing figure, never a reason to refuse a real request.
          intake_seconds: Math.min(86400, Math.max(0, Math.round((Date.now() - (draft.started_at || Date.now())) / 1000))),
          honeypot: honeypot.current,
          origin: window.location.origin,
        },
      });
      if (!result?.project_code) throw new Error("We couldn’t confirm receipt. Your answers are still here. Please try again.");
      setSaved(false);
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }
      if (!result.duplicate) measureOnce("inquiry_saved");
      setStatus({ submitting: false, error: "", result });
    } catch (error) {
      setStatus({
        submitting: false,
        error:
          error?.message && !/^\s*[{[]|failed to fetch|networkerror|load failed|internal server error/i.test(error.message)
            ? error.message
            : "We couldn’t confirm receipt. Your answers are still here. Check your connection and try again.",
        result: null,
      });
    } finally {
      inFlight.current = false;
    }
  };

  const reset = () => {
    measured.current.clear();
    setDraft(blankDraft());
    setErrors({});
    setRestored(false);
    setUploads({ busy: 0, error: "" });
    setStatus({ submitting: false, error: "", result: null });
  };

  /**
   * A new project opened from a service link: every answer, file and the previous idempotency key
   * are replaced by the blank draft, the door is set, and the first question is the one shown.
   */
  const startService = (avenue) => {
    measured.current.clear();
    setDraft({ ...blankDraft(), avenue, started_at: Date.now() });
    setErrors({});
    setRestored(false);
    setUploads({ busy: 0, error: "" });
    setStatus({ submitting: false, error: "", result: null });
  };

  /**
   * "I'm still figuring it out": the door is the whole of Chapter I, so choosing it opens Chapter II
   * directly instead of leaving the visitor on a page with nothing left to answer.
   */
  const startGuidance = () => {
    setDraft((prev) => ({
      ...applyChange(prev, { avenue: "", project_type: PROJECT_TYPE_UNSURE.value }, settings),
      started_at: prev.started_at || Date.now(),
      chapter: 1,
    }));
    setErrors({});
  };

  /** Continue the saved draft, but only from the earliest chapter whose answers are still valid. */
  const resume = () => {
    let target = CHAPTER_COUNT - 1;
    for (let i = 0; i < CHAPTER_COUNT; i += 1) {
      if (Object.keys(validateChapter(i, draft, settings)).length) {
        target = i;
        break;
      }
    }
    setErrors({});
    goTo(target);
    return target;
  };

  return {
    draft,
    hydrated,
    restored,
    saved,
    errors,
    errorSignal,
    uploads,
    status,
    contact: parseContact(draft.email || draft.phone),
    update,
    toggleGarment,
    toggleService: toggleServiceItem,
    toggleReorderChange,
    toggleEvaluation,
    next,
    back,
    jump,
    addFiles,
    removeFile,
    send,
    reset,
    startService,
    startGuidance,
    resume,
    setHoneypot: (value) => {
      honeypot.current = value;
    },
  };
}