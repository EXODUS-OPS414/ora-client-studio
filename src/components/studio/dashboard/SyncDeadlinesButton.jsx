// Backfills every live project's deadline onto the studio calendar, and clears the reminders of
// completed, cancelled and archived projects. Deadlines set from here on sync themselves; this is
// for the first run, and to repair after a connection problem.
import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, Loader2 } from "lucide-react";
import { syncAllDeadlines } from "@/lib/studio-fns";

export function SyncDeadlinesButton() {
  const syncAll = useServerFn(syncAllDeadlines);
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  const run = async () => {
    setPending(true);
    setMessage("");
    try {
      const result = await syncAll();
      const parts = [];
      if (result.total) parts.push(`${result.total} deadline${result.total === 1 ? "" : "s"} on the calendar`);
      if (result.removed) parts.push(`${result.removed} reminder${result.removed === 1 ? "" : "s"} removed`);
      if (result.failed) parts.push(`${result.failed} failed (${result.errors[0] ?? "see the projects"})`);
      setMessage(parts.length ? `${parts.join("; ")}.` : "No live projects have a deadline yet.");
      await router.invalidate();
    } catch (error) {
      setMessage(error?.message || "The sync did not go through.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        aria-busy={pending ? "true" : undefined}
        className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />}
        Sync deadlines
      </button>
      {message ? <p className="max-w-[260px] text-right text-[11px] leading-snug text-muted-foreground">{message}</p> : null}
    </div>
  );
}