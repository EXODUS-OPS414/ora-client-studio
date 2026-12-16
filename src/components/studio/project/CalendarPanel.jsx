// The project's deadline as it stands on the studio's Google Calendar. Read-only apart from the
// sync button: the deadline itself is changed through the schedule action, and follows the project
// automatically once it moves.
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, ExternalLink } from "lucide-react";
import { Button, Panel } from "@/components/workflow/ui";
import { useProject } from "@/components/studio/project/context";
import { syncProjectCalendar } from "@/lib/studio-fns";
import { formatDate, formatDateTime } from "@/lib/format";

const KIND = { promised: "Promised delivery", expected: "Expected ready", requested: "Requested date" };
const STATUS = {
  synced: "On the studio calendar",
  failed: "Not on the calendar",
  removed: "No deadline on the calendar",
};

export function CalendarPanel() {
  const { view, reload } = useProject();
  const project = view.project;
  const calendar = view.calendar;
  const sync = useServerFn(syncProjectCalendar);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  const hasDeadline = !!(project.confirmed_delivery || project.expected_ship_date || project.target_date);
  const status = calendar?.status ?? "";
  const eventLink = calendar?.event_link || "";

  const run = async () => {
    setPending(true);
    setMessage("");
    try {
      const result = await sync({ data: { id: project.id } });
      setMessage(result?.calendar?.status === "failed" ? result.calendar.last_error || "The calendar did not accept the event." : "Deadline synced.");
      await reload();
    } catch (error) {
      setMessage(error?.message || "The sync did not go through.");
    } finally {
      setPending(false);
    }
  };

  return (
    <Panel title="Deadline calendar" id="calendar">
      <div className="space-y-3 px-4 py-4">
        {hasDeadline ? (
          <p className="text-[12.5px]">
            {KIND[calendar?.deadline_kind] ?? "Deadline"}: {calendar?.deadline_day ? formatDate(calendar.deadline_day) : "not synced yet"}
            <span className="block text-[11px] text-muted-foreground">
              {STATUS[status] ?? "Not synced yet"}
              {calendar?.synced_at ? ` · last attempt ${formatDateTime(calendar.synced_at)}` : ""}
            </span>
          </p>
        ) : (
          <p className="text-[12.5px]">
            No deadline yet.
            <span className="block text-[11px] text-muted-foreground">
              A promised or expected date puts this project on the studio calendar the moment it is set.
            </span>
          </p>
        )}

        {eventLink ? (
          <a href={eventLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12px] underline underline-offset-4">
            Open in Google Calendar <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        ) : null}

        {calendar?.last_error ? (
          <p role="alert" className="border border-destructive/40 bg-destructive/5 p-2 text-[11.5px] leading-relaxed text-destructive">
            {calendar.last_error}
          </p>
        ) : null}
        {message ? <p className="text-[11.5px] text-muted-foreground">{message}</p> : null}

        {hasDeadline ? (
          <Button variant="secondary" pending={pending} onClick={run} className="w-full sm:w-auto">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            {status === "synced" ? "Sync again" : "Sync deadline"}
          </Button>
        ) : null}
      </div>
    </Panel>
  );
}