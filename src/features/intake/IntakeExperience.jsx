// The container: connects useIntake (behaviour) and content.js (words) to the
// presentational components in src/components/landing/. Swap those components
// for a redesign; this wiring and the logic behind it stay as they are.

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useStudioSettings } from "@/hooks/useStudioSettings";
import { CHAPTER_COUNT, useIntake } from "./useIntake";
import { ACCEPT_ATTRIBUTE, MAX_DETAILS, MAX_FILES, localToday, parseQuantity } from "./schema";
import {
  CHAPTERS,
  CONNECT_COPY,
  DECORATIONS,
  DECORATION_LABEL,
  DETAILS_PLACEHOLDER,
  DEVELOPMENT_STAGES,
  FULFILMENT_LABEL,
  FULFILMENT_OPTIONS,
  GARMENTS,
  INVOLVEMENT_OPTIONS,
  INTAKE_PANEL,
  INVOLVEMENT_OPTION_LABEL,
  ORDER_TYPES,
  PROJECT_TYPES,
  PROJECT_TYPE_LABEL,
  QUANTITY_NOTE,
  QUANTITY_PRESETS,
  UPLOAD_COPY,
  quantityLabel,
} from "./content";
import {
  ActionBar,
  BrandPanel,
  ChapterHeading,
  ChapterProgress,
  ChapterRail,
  IntakeStage,
} from "@/components/landing/IntakeStage";
import { ChapterConnect, ChapterPreferences, ChapterVision, ReviewPanel } from "@/components/landing/Chapters";
import { Confirmation } from "@/components/landing/Confirmation";
import { PrimaryButton, TextButton, solidAction } from "@/components/landing/primitives";

const OPTIONS = {
  projectTypes: PROJECT_TYPES,
  orderTypes: ORDER_TYPES,
  garments: GARMENTS,
  quantityPresets: QUANTITY_PRESETS,
  quantityNote: QUANTITY_NOTE,
  decorations: DECORATIONS,
  fulfilment: FULFILMENT_OPTIONS,
  stages: DEVELOPMENT_STAGES,
  involvement: INVOLVEMENT_OPTIONS,
  uploadCopy: UPLOAD_COPY,
  accept: ACCEPT_ATTRIBUTE,
  maxFiles: MAX_FILES,
  maxDetails: MAX_DETAILS,
  detailsPlaceholder: DETAILS_PLACEHOLDER,
};

const INTROS = [
  "A few quick taps. Approximate is perfect — we refine everything together.",
  "How it's made and how it reaches you. The date, files and notes are optional.",
  "Where should we reply? Check your answers, then send.",
];

function reviewGroups(draft) {
  return [
    {
      title: "Your Vision",
      rows: [
        { label: "Project", value: PROJECT_TYPE_LABEL[draft.project_type] ?? "—" },
        {
          label: "For",
          value:
            draft.order_type === "organization"
              ? draft.organization_name.trim() || "An organization"
              : draft.order_type === "individual"
                ? "Just me"
                : "—",
        },
        { label: "Garments", value: draft.garments.join(", ") || "—" },
        {
          label: "Quantity",
          value:
            quantityLabel({
              quantity_exact: parseQuantity(draft.quantity_exact),
              quantity_undecided: draft.quantity_undecided,
            }) || "—",
        },
        { label: "Stage", value: draft.development_stage || "—" },
      ],
    },
    {
      title: "Your Preferences",
      rows: [
        { label: "Decoration", value: draft.decoration_methods.map((m) => DECORATION_LABEL[m] ?? m).join(", ") || "—" },
        { label: "Involvement", value: INVOLVEMENT_OPTION_LABEL[draft.involvement] ?? "—" },
        { label: "Delivery", value: FULFILMENT_LABEL[draft.fulfilment_method] ?? "—" },
        ...(draft.requested_date
          ? [
              {
                label: "Needed by",
                value: new Date(`${draft.requested_date}T12:00:00`).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                }),
              },
            ]
          : []),
        { label: "Files", value: draft.files.length ? `${draft.files.length} attached` : "None" },
        ...(draft.details.trim() ? [{ label: "Details", value: draft.details.trim() }] : []),
      ],
    },
  ];
}

export const IntakeExperience = forwardRef(function IntakeExperience({ exploreHref }, ref) {
  const intake = useIntake();
  const { draft, errors, status } = intake;
  const { user } = useAuth();
  const settings = useStudioSettings();
  const reduceMotion = useReducedMotion();
  const stageRef = useRef(null);
  const headingRef = useRef(null);
  const confirmationRef = useRef(null);
  const interacted = useRef(false);

  const chapter = CHAPTERS[draft.chapter];

  // "Begin" from the hero: bring the stage into view and focus the first question.
  useImperativeHandle(ref, () => ({
    begin() {
      stageRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      window.setTimeout(() => headingRef.current?.focus({ preventScroll: true }), reduceMotion ? 0 : 450);
    },
  }));

  // On chapter change (after the first interaction), return to the top of the stage and announce the chapter.
  useEffect(() => {
    if (!interacted.current) return;
    stageRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    headingRef.current?.focus({ preventScroll: true });
  }, [draft.chapter, reduceMotion]);

  // After a failed attempt to continue, move focus to the first field with a problem.
  const errorsRef = useRef(errors);
  errorsRef.current = errors;
  useEffect(() => {
    if (!intake.errorSignal) return;
    const first = Object.keys(errorsRef.current).find((key) => errorsRef.current[key]);
    if (!first) return;
    // Wait a frame so a chapter that just changed has rendered its fields.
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

  const statusLine = status.result
    ? "Sent to the studio"
    : intake.restored
      ? "Welcome back — your draft was restored"
      : "About 60–90 seconds · Saved as you go";

  if (settings.intake_open === false && !status.result) {
    return (
      <IntakeStage ref={stageRef} status="Intake paused" rail={<BrandPanel {...INTAKE_PANEL} />}>
        <div className="max-w-[60ch]">
          <h2 className="font-ora-display text-ora-chapter font-medium">The studio is at capacity.</h2>
          <p className="mt-4 text-[17px] font-light leading-relaxed text-ora-text/90">
            {settings.intake_closed_message ||
              "We're not taking new projects through the intake right now. Please check back soon."}
          </p>
        </div>
      </IntakeStage>
    );
  }

  if (status.result) {
    const firstName = draft.name.trim().split(" ")[0];
    const accountAction =
      status.result.contact_kind !== "email" ? null : user ? (
        <Link
          to="/projects/$code"
          params={{ code: status.result.project_code }}
          className={solidAction}
        >
          Open my project
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      ) : (
        <Link
          to="/register"
          search={{ returnTo: "/projects" }}
          className={solidAction}
        >
          Create an account to follow along
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      );
    return (
      <IntakeStage ref={stageRef} status={statusLine} rail={<BrandPanel {...INTAKE_PANEL} />}>
        <Confirmation
          ref={confirmationRef}
          firstName={firstName}
          result={status.result}
          accountAction={accountAction}
          exploreHref={exploreHref}
          onStartAnother={withInteraction(intake.reset)}
        />
      </IntakeStage>
    );
  }

  const isLast = draft.chapter === CHAPTER_COUNT - 1;

  return (
    <IntakeStage
      ref={stageRef}
      status={statusLine}
      timing={INTAKE_PANEL.timing}
      progress={<ChapterProgress chapters={CHAPTERS} current={draft.chapter} />}
      rail={
        <ChapterRail
          chapters={CHAPTERS}
          current={draft.chapter}
          onJump={withInteraction(intake.jump)}
          kicker={INTAKE_PANEL.kicker}
          footer={INTAKE_PANEL.footer}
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
                  options={OPTIONS}
                  onChange={intake.update}
                  onToggleGarment={intake.toggleGarment}
                />
              ) : null}
              {draft.chapter === 1 ? (
                <ChapterPreferences
                  draft={draft}
                  errors={errors}
                  options={{ ...OPTIONS, today: localToday() }}
                  uploads={intake.uploads}
                  onChange={intake.update}
                  onToggleDecoration={intake.toggleDecoration}
                  onAddFiles={intake.addFiles}
                  onRemoveFile={intake.removeFile}
                />
              ) : null}
              {draft.chapter === 2 ? (
                <ChapterConnect
                  draft={draft}
                  errors={errors}
                  copy={CONNECT_COPY}
                  contact={intake.contact}
                  onChange={intake.update}
                  onHoneypot={intake.setHoneypot}
                  review={<ReviewPanel groups={reviewGroups(draft)} onEdit={withInteraction(intake.jump)} />}
                />
              ) : null}
            </div>
          </motion.div>
        </AnimatePresence>

        {status.error ? (
          <p
            role="alert"
            className="mt-8 rounded-ora-field border border-ora-error/50 bg-ora-panel p-4 text-[14px] text-ora-error"
          >
            {status.error}
          </p>
        ) : null}

        <ActionBar>
          {draft.chapter > 0 ? (
            <TextButton onClick={withInteraction(intake.back)}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </TextButton>
          ) : (
            <span className="hidden text-[12.5px] font-light text-ora-muted sm:block">
              No budget needed. Nothing is binding.
            </span>
          )}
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
              // Short label on phones; the full destination stays the accessible name.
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
