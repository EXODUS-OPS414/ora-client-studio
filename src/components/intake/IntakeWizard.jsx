import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Loader2, X } from "lucide-react";
import { submitInquiry } from "@/lib/server-fns";
import { useAuth } from "@/lib/AuthContext";
import { useStudioSettings } from "@/hooks/useStudioSettings";
import { IntakeProgress } from "@/components/intake/IntakeProgress";
import { StagePurpose } from "@/components/intake/StagePurpose";
import { StageDirection } from "@/components/intake/StageDirection";
import { StageContact } from "@/components/intake/StageContact";
import { StageReview } from "@/components/intake/StageReview";
import { Submitted } from "@/components/intake/Submitted";
import { ContactDialog } from "@/components/site/ContactDialog";

const DRAFT_KEY = "ora-intake-draft-v1";
const NEEDS_GARMENTS = ["uniforms", "merchandise", "brand_development", "reorder"];
const NEEDS_QUANTITY = ["uniforms", "merchandise", "brand_development", "reorder"];
const NEEDS_DESCRIPTION = ["guidance", "other", "creative_design"];

const emptyDraft = () => ({
  purpose: "",
  involvement: "",
  title: "",
  description: "",
  garment_categories: [],
  quantity_range: "",
  target_date: "",
  date_flexibility: "",
  budget_range: "",
  artwork_status: "",
  work_environment: "",
  development_stage: "",
  creative_deliverables: [],
  intended_use: "",
  special_requirements: "",
  reorder_reference: "",
  client_name: "",
  client_email: "",
  client_phone: "",
  organization_name: "",
  website: "",
  preferred_contact: "",
  files: [],
  stage: 1,
  started_at: "",
  idempotency_key: "",
});

const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `ora-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function IntakeWizard({ initialPurpose, initialInvolvement }) {
  const { user } = useAuth();
  const settings = useStudioSettings();
  const [draft, setDraft] = useState(null);
  const [restored, setRestored] = useState(false);
  const [maxReached, setMaxReached] = useState(1);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState(null);
  const [contactOpen, setContactOpen] = useState(false);

  useEffect(() => {
    let stored = null;
    try {
      stored = JSON.parse(window.localStorage.getItem(DRAFT_KEY) || "null");
    } catch {
      stored = null;
    }
    const base = {
      ...emptyDraft(),
      purpose: initialPurpose || "",
      involvement: initialInvolvement || "",
      started_at: new Date().toISOString(),
      idempotency_key: newId(),
    };
    if (stored && stored.idempotency_key) {
      setDraft({ ...base, ...stored });
      setMaxReached(stored.stage || 1);
      setRestored(true);
    } else {
      setDraft(base);
    }
  }, [initialPurpose, initialInvolvement]);

  useEffect(() => {
    if (!draft || !user) return;
    setDraft((prev) => {
      if (prev.client_email) return prev;
      return { ...prev, client_name: prev.client_name || user.full_name || "", client_email: user.email || "" };
    });
  }, [user, draft]);

  if (!draft) {
    return (
      <div className="mx-auto max-w-[860px] px-5 py-16">
        <div className="h-40 animate-pulse border border-border bg-card" />
      </div>
    );
  }

  const update = (patch) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable — the flow still works for this visit */
      }
      return next;
    });
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((key) => delete next[key]);
      return next;
    });
  };

  const goTo = (stage) => {
    update({ stage });
    setMaxReached((prev) => Math.max(prev, stage));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const validate = (stage) => {
    const found = {};
    if (stage === 1 && !draft.purpose) found.purpose = "Choose the closest fit so we can ask the right questions.";
    if (stage === 2) {
      if (NEEDS_GARMENTS.includes(draft.purpose) && draft.garment_categories.length === 0)
        found.garment_categories = "Select at least one garment category — 'Not sure yet' is fine.";
      if (NEEDS_QUANTITY.includes(draft.purpose) && !draft.quantity_range)
        found.quantity_range = "Choose an estimated quantity range.";
      if (NEEDS_DESCRIPTION.includes(draft.purpose) && draft.description.trim().length < 10)
        found.description = "Tell us a little about what you have in mind.";
    }
    if (stage === 3) {
      if (draft.client_name.trim().length < 2) found.client_name = "Enter your full name.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(draft.client_email.trim()))
        found.client_email = "Enter an email address we can reply to.";
    }
    return found;
  };

  const next = () => {
    const found = validate(draft.stage);
    setErrors(found);
    if (Object.keys(found).length) return;
    goTo(Math.min(4, draft.stage + 1));
  };

  const submit = async () => {
    const found = { ...validate(1), ...validate(2), ...validate(3) };
    setErrors(found);
    if (Object.keys(found).length) {
      goTo(Object.keys(found).some((k) => ["client_name", "client_email"].includes(k)) ? 3 : 2);
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await submitInquiry({
        data: {
          idempotency_key: draft.idempotency_key,
          purpose: draft.purpose,
          involvement: draft.involvement || undefined,
          title: draft.title || undefined,
          description: draft.description || undefined,
          garment_categories: draft.garment_categories,
          quantity_range: draft.quantity_range || undefined,
          target_date: draft.target_date || undefined,
          date_flexibility: draft.date_flexibility || undefined,
          budget_range: draft.budget_range || undefined,
          artwork_status: draft.artwork_status || undefined,
          work_environment: draft.work_environment || undefined,
          development_stage: draft.development_stage || undefined,
          creative_deliverables: draft.creative_deliverables,
          intended_use: draft.intended_use || undefined,
          special_requirements: draft.special_requirements || undefined,
          reorder_reference: draft.reorder_reference || undefined,
          client_name: draft.client_name.trim(),
          client_email: draft.client_email.trim(),
          client_phone: draft.client_phone || undefined,
          organization_name: draft.organization_name || undefined,
          website: draft.website || undefined,
          preferred_contact: draft.preferred_contact || undefined,
          files: draft.files.map(({ file_uri, file_name, file_type, kind }) => ({
            file_uri,
            file_name,
            file_type,
            kind,
          })),
          intake_seconds: draft.started_at
            ? Math.max(0, Math.round((Date.now() - new Date(draft.started_at).getTime()) / 1000))
            : 0,
          honeypot: "",
          origin: window.location.origin,
        },
      });
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }
      setResult(response);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setSubmitError(
        error?.message ||
          "We could not submit your project. Your answers are saved on this device — please try again in a moment.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <Submitted
        result={result}
        clientName={draft.client_name}
        isAuthenticated={!!user}
        onStartAnother={() => {
          setResult(null);
          setDraft({ ...emptyDraft(), started_at: new Date().toISOString(), idempotency_key: newId() });
          setMaxReached(1);
        }}
      />
    );
  }

  if (settings.intake_open === false) {
    return (
      <div className="mx-auto max-w-[640px] px-5 py-16">
        <div className="border border-border bg-card p-8">
          <h1 className="font-display text-[32px] leading-tight">Intake is paused.</h1>
          <p className="mt-3 text-[13.5px] leading-relaxed text-muted-foreground">
            {settings.intake_closed_message ||
              "The studio is not accepting new project requests through the studio right now. Send us a message and we will reply personally."}
          </p>
          <button
            type="button"
            onClick={() => setContactOpen(true)}
            className="mt-6 inline-flex min-h-[48px] items-center gap-2 bg-foreground px-5 text-[13px] text-primary-foreground"
          >
            Message the studio
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <ContactDialog open={contactOpen} onOpenChange={setContactOpen} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[960px] px-[clamp(18px,4.2vw,68px)] py-10 sm:py-14">
      <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
        <p className="text-[10px] uppercase tracking-[0.22em] text-foreground">ORA / Begin a project</p>
        <div className="flex items-center gap-5">
          <p className="hidden text-[9.5px] uppercase tracking-[0.2em] text-muted-foreground sm:block">
            {restored ? "Draft restored" : "Draft saves as you go"}
          </p>
          <Link
            to="/"
            aria-label="Close and return to the studio"
            className="flex h-8 w-8 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="mt-5">
        <IntakeProgress stage={draft.stage} onJump={goTo} maxReached={maxReached} />
      </div>

      <div className="mt-7 border border-border bg-card p-5 sm:p-9">
        {draft.stage === 1 ? <StagePurpose draft={draft} update={update} error={errors.purpose} /> : null}
        {draft.stage === 2 ? <StageDirection draft={draft} update={update} errors={errors} /> : null}
        {draft.stage === 3 ? <StageContact draft={draft} update={update} errors={errors} user={user} /> : null}
        {draft.stage === 4 ? <StageReview draft={draft} onEdit={goTo} /> : null}

        {submitError ? (
          <p role="alert" className="mt-6 border border-destructive/40 p-3 text-[12px] leading-relaxed text-destructive">
            {submitError}
          </p>
        ) : null}

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {draft.stage > 1 ? (
              <button
                type="button"
                onClick={() => goTo(draft.stage - 1)}
                className="inline-flex min-h-[48px] items-center gap-2 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="text-[12px] text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
            >
              Ask a person
            </button>
          </div>

          {draft.stage < 4 ? (
            <button
              type="button"
              onClick={next}
              className="inline-flex min-h-[52px] items-center justify-between gap-4 bg-foreground px-6 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90 sm:min-w-[200px]"
            >
              Continue
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={submitting}
              className="inline-flex min-h-[52px] items-center justify-between gap-4 bg-foreground px-6 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60 sm:min-w-[220px]"
            >
              {submitting ? "Submitting…" : "Submit project request"}
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      <ContactDialog
        open={contactOpen}
        onOpenChange={setContactOpen}
        defaultName={draft.client_name}
        defaultEmail={draft.client_email}
      />
    </div>
  );
}