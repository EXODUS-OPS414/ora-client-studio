// Shared state for the studio project page: the loaded view, the command runner and which
// action form is open (kept in the URL as ?action=, so a deep link can open it).
import { createContext, useContext } from "react";
import { useServerFn } from "@tanstack/react-start";
import { draftReviewNotes } from "@/lib/review-ai-fns";
import { useCommand } from "@/lib/useCommand";
import { studioCommand } from "@/lib/workflow-fns";
import { ActionForm, ActionToggle } from "@/components/workflow/ui";
import { actionSpec } from "@/components/studio/project/actions";
import { ClientMessagePreview } from "@/components/studio/project/ClientMessagePreview";

const ProjectCtx = createContext(null);

export function ProjectProvider({ view, user, reload, openAction, setOpenAction, children }) {
  const cmd = useCommand(studioCommand, { projectId: view.project.id, version: view.version, onDone: reload });
  return <ProjectCtx.Provider value={{ view, user, reload, cmd, openAction, setOpenAction }}>{children}</ProjectCtx.Provider>;
}

export function useProject() {
  const value = useContext(ProjectCtx);
  if (!value) throw new Error("useProject outside ProjectProvider");
  return value;
}

export const draftKey = (user, project, name) => `studio:${user?.id ?? "me"}:${project.id}:${name}`;

// A command the project's state allows, as a button that opens its form in place.
export function CommandAction({ command, label, hint, variant = "secondary", hidden, keySuffix = "", disabled }) {
  const { view, user, reload, cmd, openAction, setOpenAction } = useProject();
  const draftReview = useServerFn(draftReviewNotes);
  if (!view.allowed.includes(command)) return null;
  const spec = actionSpec(command, view.project, view, keySuffix);
  const actionKey = keySuffix ? `${command}:${keySuffix}` : command;
  const open = openAction === actionKey;
  return (
    <ActionToggle
      id={`action-${actionKey.replace(/:/g, "-")}`}
      label={label ?? spec.title}
      hint={hint}
      open={open}
      disabled={disabled}
      variant={spec.tone === "danger" ? "danger" : variant}
      onOpenChange={(next) => setOpenAction(next ? actionKey : "")}
    >
      <ActionForm
        draftKey={draftKey(user, view.project, actionKey)}
        fields={spec.fields}
        submitLabel={spec.submit}
        confirm={spec.confirm}
        tone={spec.tone}
        hidden={{ ...(spec.hidden ?? {}), ...(hidden ?? {}) }}
        pending={cmd.pending === command}
        error={cmd.error?.command === command ? cmd.error : null}
        onReload={reload}
        onCancel={() => {
          cmd.clearError();
          setOpenAction("");
        }}
        preview={
          spec.preview === "client_message"
            ? (values) => <ClientMessagePreview project={view.project} command={command} values={values} clientLink={view.client_link} />
            : undefined
        }
        assist={
          command === "review_inquiry"
            ? {
                label: "Draft review with AI",
                hint: "Reads this project's brief and recommendation. Everything stays editable.",
                run: async (values) => {
                  const draft = await draftReview({
                    data: {
                      project_id: view.project.id,
                      current_outcome: values.outcome ?? "",
                      current_next_action: values.next_action ?? "",
                    },
                  });
                  return { outcome: draft.outcome, next_action: draft.next_action };
                },
              }
            : undefined
        }
        onSubmit={async (input) => {
          const result = await cmd.run(command, spec.transform ? spec.transform(input) : input, { success: spec.success });
          if (result.ok) setOpenAction("");
          return result;
        }}
      />
    </ActionToggle>
  );
}