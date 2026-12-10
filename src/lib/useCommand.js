// Runs a workflow command from the browser.
// - One command id per intent: a retry after a network failure reuses it, so the server replays
//   instead of repeating; a new intent (different input) gets a new id.
// - A second tap while a command is in flight is ignored.
// - Results come back as { ok, code, message }: "stale" (someone else changed the project),
//   "session" (signed out), or a rule the project's state does not allow.
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function describeError(error) {
  const status = error?.status ?? error?.statusCode ?? error?.response?.status;
  const message = String(error?.message ?? "");
  if (status === 401 || /unauthori[sz]ed|not signed in/i.test(message)) {
    return { code: "session", message: "Your session has ended. Sign in again; your unsaved text is kept on this device." };
  }
  if (status === 404) return { code: "not_found", message: message || "Not found." };
  if (status === 403) return { code: "forbidden", message: message || "You do not have access to this." };
  // Browser-level failures ("Failed to fetch", "Load failed", "NetworkError…") mean nothing to people.
  const offline = error?.name === "TypeError" || /failed to fetch|load failed|networkerror|network request failed|fetch failed/i.test(message);
  return {
    code: "network",
    retryable: true,
    message: !offline && message && message.length < 200 ? message : "Could not reach the studio. Check your connection and try again; nothing you entered is lost.",
  };
}

export function useCommand(serverFn, { projectId, version, onDone } = {}) {
  const ids = useRef(new Map());
  const inFlight = useRef(false);
  const [pending, setPending] = useState("");
  const [error, setError] = useState(null);

  const run = useCallback(
    async (command, input = {}, { success, quiet } = {}) => {
      if (inFlight.current) return { ok: false, code: "busy" };
      inFlight.current = true;
      setPending(command);
      setError(null);
      const intent = `${command}:${JSON.stringify(input)}`;
      if (!ids.current.has(intent)) ids.current.set(intent, newId());
      const command_id = ids.current.get(intent);
      try {
        const result = await serverFn({
          data: {
            command,
            project_id: projectId,
            command_id,
            expected_version: version ?? undefined,
            input,
            origin: typeof window !== "undefined" ? window.location.origin : "",
          },
        });
        if (!result?.ok) {
          ids.current.delete(intent); // nothing was written; a corrected attempt is a new intent
          setError({ command, ...result });
          return result;
        }
        ids.current.delete(intent);
        const failed = (result.deliveries ?? []).filter((d) => d.status !== "sent");
        if (!quiet) toast.success(result.replayed ? "Already saved." : success || "Saved.");
        if (failed.length) {
          toast.warning(`Saved, but ${failed.length === 1 ? "an email" : `${failed.length} emails`} did not send. Retry from Communications.`);
        }
        if (onDone) await onDone(result);
        return result;
      } catch (err) {
        const described = describeError(err);
        setError({ command, ok: false, ...described });
        return { ok: false, ...described };
      } finally {
        inFlight.current = false;
        setPending("");
      }
    },
    [serverFn, projectId, version, onDone],
  );

  return { run, pending, error, clearError: () => setError(null) };
}
