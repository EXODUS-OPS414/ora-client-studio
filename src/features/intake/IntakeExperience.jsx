// The container: connects useIntake (behaviour) and content.js (words) to the
// presentational components in src/components/landing/. Swap those components
// for a redesign; this wiring and the logic behind it stay as they are.

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useStudioSettings } from "@/hooks/useStudioSettings";
import { CHAPTER_COUNT, useIntake } from "./useIntake";
import { ACCEPT_ATTRIBUTE, MAX_DETAILS, MAX_FILES, asksIdeaDescription, localToday, parseQuantity } from "./schema";
import {
  AUDIENCE_LABEL,
  AVENUES,
  CHAPTERS,
  CONNECT_COPY,
  DEADLINE_KINDS,
  DECORATION_LABEL,
  DESIGN_COUNT_LABEL,
  DETAILS_PLACEHOLDER,
  DEVELOPMENT_GOAL_LABEL,
  EVALUATION_LABEL,
  GARMENTS,
  INTAKE_PANEL,
  PROCESS_STAGE_LABEL,
  PROJECT_TYPE_LABEL,
  REORDER_CHANGE_LABEL,
  SERVICE_LABEL,
  UPLOAD_COPY,
  quantityLabel,
} from "./content";
import { ActionBar, BrandPanel, ChapterHeading, ChapterProgress, ChapterRail, IntakeStage } from "@/components/landing/IntakeStage";
import { ChapterVision } from "@/components/landing/ChapterVision";
import { ChapterPreferences } from "@/components/landing/ChapterPreferences";
import { ChapterConnect } from "@/components/landing/ChapterConnect";
import { ReviewPanel } from "@/components/landing/ReviewPanel";
import { MessageStudio } from "@/components/public/MessageStudio";
import { Confirmation } from "@/components/landing/Confirmation";
import { PrimaryButton, TextButton, solidAction } from "@/components/landing/primitives";
import { DraftDecision } from "@/components/landing/DraftDecision";
import { projectSummary } from "./summary";

const OPTIONS = {
  garments: GARMENTS,
  uploadCopy: UPLOAD_COPY,
  accept: ACCEPT_ATTRIBUTE,
  maxFiles: MAX_FILES,
  maxDetails: MAX_DETAILS,
  detailsPlaceholder: DETAILS_PLACEHOLDER,
};

const INTROS = [
  "Start with what you know.",
  "Let's refine the details.",
  "Where should we reply? Check your answers, then send.",
];

const avenueName = (avenue) => AVENUES.find((item) => item.value === avenue)?.label ?? "";

/** A draft counts as progress only once it holds an answer — a timestamp alone never does. */
const hasProgress = (draft) =>
  !!(
    draft.project_type ||
    draft.garments.length ||
    draft.quantity_band ||
    draft.quantity_exact ||
    draft.quantity_undecided ||
    draft.services.length ||
    draft.process_stage ||
    draft.deadline_kind ||
    draft.details.trim() ||
    draft.files.length ||
    draft.name ||
    draft.email ||
    draft.phone
  );

const dayLabel = (day) =>
  day
    ? new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : "";

/** Only the answers that were actually given, grouped by chapter. */
function reviewGroups(draft) {
  const forWhom = AUDIENCE_LABEL[draft.audience] ?? "";
  const quantity = quantityLabel({
    quantity_exact: parseQuantity(draft.quantity_exact),
    quantity_undecided: draft.quantity_undecided,
    quantity_band: draft.quantity_band,
  });
  const development = [
    DEVELOPMENT_GOAL_LABEL[draft.development_goal],
    parseQuantity(draft.sample_quantity)
      ? `${parseQuantity(draft.sample_quantity)} sample${parseQuantity(draft.sample_quantity) === 1 ? "" : "s"}`
      : "",
    draft.development_evaluate.map((e) => EVALUATION_LABEL[e]).filter(Boolean).join(", "),
    draft.development_future_quantity ? `Later quantity: ${quantityLabel({ quantity_band: draft.development_future_quantity })}` : "",
  ].filter(Boolean);

  const project = [
    // The service the visitor came through, named before the purpose it was chosen for.
    draft.avenue ? { label: "Service", value: avenueName(draft.avenue) } : null,
    { label: "Purpose", value: PROJECT_TYPE_LABEL[draft.project_type] ?? "—" },
    forWhom ? { label: "For", value: forWhom } : null,
    draft.garments.length ? { label: "Garments", value: draft.garments.join(", ") } : null,
    // A sample request never hides the quantity the client gave.
    quantity
      ? { label: "Quantity", value: draft.sample_first ? `${quantity} · sample or prototype first` : quantity }
      : null,
    draft.reorder_reference.trim() ? { label: "Previous project", value: draft.reorder_reference.trim() } : null,
    draft.reorder_changes.length
      ? { label: "Changing", value: draft.reorder_changes.map((c) => REORDER_CHANGE_LABEL[c]).filter(Boolean).join(" ") }
      : null,
  ].filter(Boolean);

  const preferences = [
    draft.process_stage ? { label: "Stage", value: PROCESS_STAGE_LABEL[draft.process_stage] } : null,
    draft.services.length ? { label: "ORA handles", value: draft.services.map((s) => SERVICE_LABEL[s]).filter(Boolean).join(", ") } : null,
    draft.deadline_kind
      ? {
          label: "Timing",
          value:
            draft.deadline_kind === "fixed_date"
              ? `${dayLabel(draft.requested_date)}${draft.deadline_is_event ? " (fixed event)" : ""}`
              : DEADLINE_KINDS.find((k) => k.value === draft.deadline_kind)?.label ?? "",
        }
      : null,
    development.length ? { label: "Development", value: development.join(" · ") } : null,
    draft.design_count ? { label: "Designs", value: DESIGN_COUNT_LABEL[draft.design_count] } : null,
    // Only what was actually attached: an empty row tells the visitor nothing.
    draft.files.length ? { label: "Uploaded files", value: draft.files.map((file) => file.file_name).join(", ") } : null,
    draft.details.trim() ? { label: asksIdeaDescription(draft) ? "Your idea" : "Notes", value: draft.details.trim() } : null,
  ].filter(Boolean);

  const contact = [
    draft.name.trim() ? { label: "Name", value: draft.name.trim() } : null,
    draft.organization_name.trim() ? { label: "Organization", value: draft.organization_name.trim() } : null,
    { label: "Preferred contact", value: draft.preferred_contact === "phone" ? "Phone" : "Email" },
    draft.preferred_contact === "phone"
      ? draft.phone.trim()
        ? { label: "Phone", value: draft.phone.trim() }
        : null
      : draft.email.trim()
        ? { label: "Email", value: draft.email.trim() }
        : null,
  ].filter(Boolean);

  return [
    { title: "Project", index: 0, rows: project },
    { title: "Preferences", index: 1, rows: preferences },
    { title: "Contact", rows: contact },
  ];
}

export const IntakeExperience = forwardRef(function IntakeExperience({ exploreHref, publicSettings }, ref) {
  // The landing page's loader already fetched these, so the intake never repeats the request.
  const settings = useStudioSettings(publicSettings);
  const intake = useIntake({ settings });
  const { draft, errors, status } = intake;
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const stageRef = useRef(null);
  const headingRef = useRef(null);
  const confirmationRef = useRef(null);
  const interacted = useRef(false);

  const summary = projectSummary(draft);
  const search = useSearch({ strict: false });
  const navigate = useNavigate();
  const [linkedAvenue, setLinkedAvenue] = useState("");
  const [decision, setDecision] = useState(null);
  // Set when the visitor came back from the review, so the way back is one visible action.
  const [editing, setEditing] = useState(false);
  const intentResolved = useRef(false);
  const [guiding, setGuiding] = useState(false);
  const choosing = Boolean(decision || guiding);
  useEffect(() => {
    if (!choosing) return;
    stageRef.current?.scrollIntoView({ block: "start" });
    stageRef.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [decision, guiding, choosing]);

  // One handoff from URL to draft, resolved once per navigation and only after the saved draft has
  // been hydrated. A blank intake opens the door the link names; a real draft is never overwritten —
  // the visitor is asked whether to continue it or start the requested project.
  useEffect(() => {
    const intent = search?.service;
    if (!intent) { intentResolved.current = false; return; }
    if (intentResolved.current || !intake.hydrated || status.result) return;
    intentResolved.current = true;
    const value = String(intent).toLowerCase();
    // Consume it, keeping other parameters and the hash, so a reload or Back never re-applies it.
    navigate({ to: "/", hash: "begin", search: (prev) => ({ ...prev, service: undefined }), replace: true });

    if (value === "guide") {
      if (hasProgress(draft)) setDecision({ previous: draft.avenue, requested: "guide" });
      else setGuiding(true);
      return;
    }
    if (value !== "branded" && value !== "custom") return; // unknown intent: general entry

    if (!hasProgress(draft)) {
      intake.startService(value);
      setLinkedAvenue(value);
      return;
    }
    setDecision({ previous: draft.avenue, requested: value });
  }, [search?.service, intake.hydrated]);

  /** Keep the saved project, from the earliest chapter whose answers still hold. */
  const keepDraft = () => {
    intake.resume();
    setLinkedAvenue("");
    setDecision(null);
  };

  /** Replace it: a clean draft on the requested door, its own submission key, chapter one. */
  const startNewProject = () => {
    setEditing(false);
    if (decision.requested === "guide") {
      setDecision(null);
      setGuiding(true);
      return;
    }
    intake.startService(decision.requested);
    setLinkedAvenue(decision.requested);
    setDecision(null);
  };

  /** Back to the review, which revalidates every chapter on the way in. */
  const backToReview = () => {
    intake.jump(CHAPTER_COUNT - 1);
    setEditing(false);
  };

  const editGroup = (index) => {
    setEditing(true);
    intake.jump(index);
  };

  const chapter = CHAPTERS[draft.chapter];

  useImperativeHandle(ref, () => ({
    begin() {
      stageRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      window.setTimeout(() => headingRef.current?.focus({ preventScroll: true }), reduceMotion ? 0 : 450);
    },
  }));

  useEffect(() => {
    if (!interacted.current || choosing) return;
    stageRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    headingRef.current?.focus({ preventScroll: true });
  }, [draft.chapter, reduceMotion, choosing]);

  const errorsRef = useRef(errors);
  errorsRef.current = errors;
  useEffect(() => {
    if (!intake.errorSignal) return;
    const first = Object.keys(errorsRef.current).find((key) => errorsRef.current[key]);
    if (!first) return;
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(`q-${first}`);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [intake.errorSignal, reduceMotion]);

  useEffect(() => {
    if (status.result) {
      stageRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      confirmationRef.current?.focus({ preventScroll: true });
    }
  }, [status.result, reduceMotion]);

  const withInteraction =
    (fn) =>
    (...args) => {
      interacted.current = true;
      return fn(...args);
    };

  const motionProps = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.2, 0.7, 0.1, 1] } },
        exit: { opacity: 0, y: -12, transition: { duration: 0.22 } },
      };

  // Says what actually happened: a draft is only described as saved once it has been written.
  const statusLine = status.result
    ? "Received by ORA"
    : intake.restored
      ? "Welcome back — your draft was restored"
      : intake.saved
        ? "Saved on this device"
        : "Project inquiry";

  if (settings.intake_open === false && !status.result) {
    return (
      <IntakeStage ref={stageRef} status="Intake paused" rail={<BrandPanel {...INTAKE_PANEL} />}>
        <div className="max-w-[60ch]">
          <h2 className="font-ora-display text-ora-chapter font-medium">The studio is at capacity.</h2>
          <p className="mt-4 text-[17px] font-light leading-relaxed text-ora-text/90">
            {settings.intake_closed_message || "We're not taking new projects through the intake right now. Please check back soon."}
          </p>
          <MessageStudio className="mt-5 min-h-11 underline underline-offset-4">Ask about availability</MessageStudio>
        </div>
      </IntakeStage>
    );
  }

  if (status.result) {
    const accountAction =
      user && status.result.portal_ready ? (
        <Link to="/projects/$code" params={{ code: status.result.project_code }} className={solidAction}>
          Open my project
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      ) : null;
    return (
      <IntakeStage ref={stageRef} status={statusLine} rail={<BrandPanel {...INTAKE_PANEL} />}>
        <Confirmation
          ref={confirmationRef}
          result={status.result}
          accountAction={accountAction}
          exploreHref={exploreHref}
          onStartAnother={withInteraction(intake.reset)}
        />
      </IntakeStage>
    );
  }

  const isLast = draft.chapter === CHAPTER_COUNT - 1;
  if (choosing) {
    const choose = (key) => {
      interacted.current = true;
      setEditing(false);
      setLinkedAvenue(key);
      if (key) intake.startService(key);
      else {
        intake.startService("");
        intake.startGuidance();
      }
      setGuiding(false);
    };
    return (
      <IntakeStage ref={stageRef} status="" rail={<BrandPanel {...INTAKE_PANEL} />}>
        {decision ? (
          <DraftDecision
            previousLabel={avenueName(decision.previous) || "your current"}
            requestedLabel={decision.requested === "guide" ? "guided" : avenueName(decision.requested)}
            onContinue={withInteraction(keepDraft)}
            onStartNew={withInteraction(startNewProject)}
          />
        ) : (
          <section aria-labelledby="guide-title">
            <h2 id="guide-title" className="font-ora-display text-4xl leading-tight">Could we start with a garment that already exists?</h2>
            <div className="mt-8 divide-y divide-ora-line border-y border-ora-line">
              {[
                ["branded", "Yes, add my branding to an existing piece.", "Branded Apparel"],
                ["custom", "I need a new fit, fabric or construction.", "Custom Apparel"],
                ["", "I’m still exploring.", "Describe my idea or add a reference"],
              ].map(([key, label, hint]) => (
                <button key={hint} type="button" className="block w-full py-5 text-left focus-visible:outline-2" onClick={() => choose(key)}>
                  <span className="block text-lg">{label}</span>
                  <span className="text-sm text-ora-muted">{hint} ↗</span>
                </button>
              ))}
            </div>
            <button type="button" className="mt-5 min-h-11 underline" onClick={() => setGuiding(false)}>Back to project</button>
          </section>
        )}
      </IntakeStage>
    );
  }

  return (
    <IntakeStage
      ref={stageRef}
      status={statusLine}
      progress={<ChapterProgress chapters={CHAPTERS} current={draft.chapter} />}
      rail={
        <ChapterRail
          chapters={CHAPTERS}
          current={draft.chapter}
          onJump={withInteraction(intake.jump)}
          kicker={INTAKE_PANEL.kicker}
          footer={INTAKE_PANEL.footer}
          summary={summary}
        />
      }
    >
      <form
        noValidate
        aria-label={`Chapter ${chapter.numeral}: ${chapter.title}`}
        onSubmit={(event) => {
          event.preventDefault();
          interacted.current = true;
          if (isLast) intake.send();
          else intake.next();
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={chapter.key} {...motionProps}>
            <ChapterHeading ref={headingRef} chapter={chapter} intro={INTROS[draft.chapter]} />
            <div className="mt-10">
              {draft.chapter === 0 ? (
                <ChapterVision
                  draft={draft}
                  errors={errors}
                  settings={settings}
                  options={OPTIONS}
                  onChange={intake.update}
                  onToggleGarment={intake.toggleGarment}
                  onToggleReorderChange={intake.toggleReorderChange}
                  onToggleEvaluation={intake.toggleEvaluation}
                  linkedAvenue={linkedAvenue}
                  onChangeAvenue={setLinkedAvenue}
                  onStartGuidance={withInteraction(() => {
                    if (hasProgress(draft)) setDecision({ previous: draft.avenue, requested: "guide" });
                    else setGuiding(true);
                  })}
                />
              ) : null}
              {draft.chapter === 1 ? (
                <ChapterPreferences
                  draft={draft}
                  errors={errors}
                  options={{ ...OPTIONS, today: localToday() }}
                  uploads={intake.uploads}
                  onChange={intake.update}
                  onToggleService={intake.toggleService}
                  onAddFiles={intake.addFiles}
                  onRemoveFile={intake.removeFile}
                />
              ) : null}
              {draft.chapter === 2 ? (
                <ChapterConnect
                  draft={draft}
                  errors={errors}
                  copy={CONNECT_COPY}
                  studioPhone={settings.studio_phone}
                  onChange={intake.update}
                  onHoneypot={intake.setHoneypot}
                  review={<ReviewPanel groups={reviewGroups(draft)} onEdit={withInteraction(editGroup)} />}
                />
              ) : null}
            </div>
          </motion.div>
        </AnimatePresence>

        {status.error ? (
          <div className="mt-8 rounded-ora-field border border-ora-error/50 bg-ora-panel p-4 text-[14px] text-ora-error">
            <p role="alert">{status.error}</p>
            <MessageStudio className="block min-h-11 text-ora-text underline underline-offset-4">Need help? Message ORA</MessageStudio>
          </div>
        ) : null}

        {editing && draft.chapter < CHAPTER_COUNT - 1 ? (
          <div className="mt-8 flex justify-end">
            <TextButton onClick={withInteraction(backToReview)}>Back to review</TextButton>
          </div>
        ) : null}

        <ActionBar sticky={!isLast} note={draft.chapter === 0 ? "No budget needed. Nothing is binding." : ""}>
          {draft.chapter > 0 ? (
            <TextButton onClick={withInteraction(intake.back)}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </TextButton>
          ) : null}
          <PrimaryButton
            type="submit"
            aria-label={isLast ? undefined : `Continue to ${CHAPTERS[draft.chapter + 1].title}`}
            disabled={status.submitting || (isLast && intake.uploads.busy > 0)}
            className="ml-auto w-full sm:w-auto sm:min-w-[300px]"
          >
            {isLast ? (
              status.submitting ? (
                "Sending…"
              ) : (
                CONNECT_COPY.submit
              )
            ) : (
              <span>
                <span className="sm:hidden">Continue</span>
                <span className="hidden sm:inline">Continue to {CHAPTERS[draft.chapter + 1].title}</span>
              </span>
            )}
            {status.submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            )}
          </PrimaryButton>
        </ActionBar>
      </form>
    </IntakeStage>
  );
});