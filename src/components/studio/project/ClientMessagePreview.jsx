// What the client will actually receive, rendered by the server from the same message the send
// uses. Read-only: nothing is sent and nothing is written while the studio looks.
import { useEffect, useState } from "react";
import { Phone } from "lucide-react";
import { previewClientMessage } from "@/lib/workflow-fns";
import { describeError } from "@/lib/useCommand";

export function ClientMessagePreview({ project, command, values, clientLink }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const message = String((command === "request_client_action" ? values.request : values.message) ?? "");
  const due = String(values.due_date ?? "");

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const result = await previewClientMessage({
          data: {
            project_id: project.id,
            command,
            message,
            request: message,
            due_date: due,
            origin: typeof window !== "undefined" ? window.location.origin : "",
          },
        });
        if (!cancelled) {
          setData(result);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(describeError(err).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [project.id, command, message, due]);

  if (error) {
    return (
      <div className="border border-destructive/40 p-3 text-[12px] text-destructive">
        The preview could not be rendered: {error}
      </div>
    );
  }

  if (!data) {
    return <div className="h-[92px] animate-pulse border border-border bg-background" />;
  }

  if (!data.has_email) {
    return (
      <div className="border border-border bg-background p-3">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Email preview</p>
        <p className="mt-2 text-[12.5px] leading-relaxed">
          This project has no client email, so nothing will be sent. The update is saved to the project
          {clientLink?.phone ? ` and the client is reached on ${clientLink.phone}` : ""}.
        </p>
        <p className="mt-2 flex items-center gap-2 text-[11.5px] text-muted-foreground">
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          Use “Log phone follow-up” to record the call.
        </p>
      </div>
    );
  }

  return (
    <div className="border border-border bg-background">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Email preview</p>
        {loading ? <span className="text-[10.5px] text-muted-foreground">Updating…</span> : null}
      </div>
      <dl className="grid gap-x-4 gap-y-1 px-3 py-3 text-[11.5px] sm:grid-cols-[auto_minmax(0,1fr)]">
        <dt className="text-muted-foreground">To</dt>
        <dd className="break-all">{data.recipient}</dd>
        <dt className="text-muted-foreground">Reply address</dt>
        <dd className="break-all">{data.reply_to || "Not set"}</dd>
        <dt className="text-muted-foreground">Project reference</dt>
        <dd>{data.project_reference}</dd>
        <dt className="text-muted-foreground">Subject</dt>
        <dd>{data.subject}</dd>
      </dl>
      {data.client_confirmed ? null : (
        <p className="border-t border-border px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          This client has not confirmed their address yet, so the real send carries a one-time confirmation
          link instead of the project link.
        </p>
      )}
      <iframe
        title="Email preview"
        srcDoc={data.html}
        sandbox=""
        className="h-[380px] w-full border-0 border-t border-border bg-white"
      />
    </div>
  );
}