import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { studioOverrideQualification } from "@/lib/server-fns";
import { QUALIFICATION_LABEL, QUALIFICATION_ORDER, PRODUCTION_AUTHORIZATION_COPY } from "@/features/intake/qualification";
import { formatDateTime } from "@/lib/format";
import { Panel } from "@/components/workflow/ui";
import { CommandAction, useProject } from "@/components/studio/project/context";
import { QualificationBadge } from "@/components/studio/QualificationBadge";

const linkClass =
  "inline-flex min-h-[36px] items-center border border-border px-3 text-[11.5px] transition-colors hover:border-foreground";

/** The computed recommendation, its reasons, and the studio's override — side by side. */
export function QualificationPanel() {
  const { view, reload } = useProject();
  const project = view.project;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(project.qualification ?? "");
  const [reason, setReason] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const override = useServerFn(studioOverrideQualification);

  if (!project.qualification) return null;
  const overridden = Boolean(project.qualification_override_reason);
  const tabLink = (tab, action) => ({
    to: "/studio/projects/$code",
    params: { code: project.project_code },
    search: { tab, ...(action ? { action } : {}) },
  });
  const missing = project.qualification_missing ?? [];

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await override({ data: { id: project.id, qualification: value, reason: reason.trim(), next_action: nextAction.trim() } });
      toast.success("Recommendation overridden");
      setEditing(false);
      setReason("");
      setNextAction("");
      await reload();
    } catch (problem) {
      setError(problem?.message || "Could not record the override");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel title="Qualification" id="qualification">
      <div className="space-y-3 px-4 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <QualificationBadge value={project.qualification} />
          {project.consultation_recommended ? (
            <span className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Consultation advised</span>
          ) : null}
          {project.manual_review_required ? (
            <span className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Manual review</span>
          ) : null}
        </div>

        {project.qualification_reason ? <p className="text-[13px] leading-relaxed">{project.qualification_reason}</p> : null}

        {missing.length ? (
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Still needed</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12.5px]">
              {missing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {project.qualification_guideline ? (
          <p className="text-[11.5px] text-muted-foreground">Guideline applied: {project.qualification_guideline}</p>
        ) : null}
        {project.qualification_next_action ? (
          <p className="text-[11.5px] text-muted-foreground">Suggested next action: {project.qualification_next_action}</p>
        ) : null}

        <p className="text-[11px] leading-relaxed text-muted-foreground">{PRODUCTION_AUTHORIZATION_COPY}</p>

        {overridden ? (
          <div className="border-t border-border pt-3">
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Studio decision</p>
            <p className="mt-1 text-[12.5px]">
              {QUALIFICATION_LABEL[project.qualification_original] ?? (project.qualification_original || "Original")} →{" "}
              {QUALIFICATION_LABEL[project.qualification]}
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {project.qualification_override_reason} · {project.qualification_overridden_by} ·{" "}
              {formatDateTime(project.qualification_overridden_at)}
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          <Link {...tabLink("quotes")} className={linkClass}>
            Prepare quotation
          </Link>
          <Link {...tabLink("communications", "request_client_action")} className={linkClass}>
            {missing.length ? "Request missing details" : "Request clarification"}
          </Link>
          <Link {...tabLink("communications")} className={linkClass}>
            Recommend consultation
          </Link>
          {project.qualification === "reorder_review" ? (
            <Link
              to="/studio/inquiries"
              search={{ q: project.reorder_reference || project.project_code }}
              className={linkClass}
            >
              Retrieve previous project
            </Link>
          ) : null}
          <CommandAction command="require_consultation" variant="secondary" />
          <button type="button" onClick={() => setEditing((open) => !open)} className={linkClass} aria-expanded={editing}>
            {overridden ? "Change decision" : "Override recommendation"}
          </button>
        </div>

        {editing ? (
          <form onSubmit={save} className="space-y-3 border-t border-border pt-3">
            <label className="block text-[10px] uppercase tracking-[0.16em] text-muted-foreground" htmlFor="override-qualification">
              Studio decision
            </label>
            <select
              id="override-qualification"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className="min-h-[40px] w-full border border-border bg-card px-3 text-[13px] focus:border-foreground focus:outline-none"
            >
              {QUALIFICATION_ORDER.map((key) => (
                <option key={key} value={key}>
                  {QUALIFICATION_LABEL[key]}
                </option>
              ))}
            </select>
            <input
              value={nextAction}
              onChange={(event) => setNextAction(event.target.value)}
              placeholder="Next action (optional)"
              className="min-h-[40px] w-full border border-border bg-card px-3 text-[13px] focus:border-foreground focus:outline-none"
            />
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required
              minLength={4}
              placeholder="Why this differs from the recommendation"
              className="min-h-[70px] w-full border border-border bg-card px-3 py-2 text-[13px] focus:border-foreground focus:outline-none"
            />
            {error ? <p className="text-[12px] text-destructive">{error}</p> : null}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={saving || reason.trim().length < 4}
                className="inline-flex min-h-[40px] items-center gap-2 bg-foreground px-4 text-[12px] font-medium text-primary-foreground disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                Record decision
              </button>
              <button type="button" onClick={() => setEditing(false)} className="min-h-[40px] px-2 text-[12px] text-muted-foreground hover:text-foreground">
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </Panel>
  );
}