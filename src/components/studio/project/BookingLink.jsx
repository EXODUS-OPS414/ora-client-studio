import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { createBookingLink, getConsultationAvailability, revokeBookingLink } from "@/lib/consultation-fns";
import { describeError } from "@/lib/useCommand";
import { Button } from "@/components/workflow/ui";
import { useProject } from "@/components/studio/project/context";
import { dayLabel, timeLabel } from "@/components/booking/slotFormat";

// The studio's side of consultation booking: the times the calendar really offers, and a link the
// client can use without an account. The link is only created once booking is switched on.
export function BookingLink() {
  const { view } = useProject();
  const project = view.project;
  const [state, setState] = useState({ loading: true, enabled: false, invites: [], slots: [], source: "", warning: "" });
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await getConsultationAvailability({ data: { project_id: project.id } });
      setState({ loading: false, ...data });
    } catch (error) {
      setState((prev) => ({ ...prev, loading: false }));
      toast.error(describeError(error).message);
    }
  }, [project.id]);

  useEffect(() => {
    load();
  }, [load]);

  const active = (state.invites ?? []).filter((invite) => invite.status === "active");
  const linkFor = (invite) => `${typeof window === "undefined" ? "" : window.location.origin}/book/${invite.token}`;

  const copy = async (invite) => {
    try {
      await navigator.clipboard.writeText(linkFor(invite));
      toast.success("Booking link copied.");
    } catch {
      toast.message("Copy the link below and send it to the client.");
    }
  };

  const create = async () => {
    setBusy("create");
    try {
      await createBookingLink({ data: { project_id: project.id, origin: window.location.origin } });
      toast.success("Booking link created. Send it to the client when you are ready.");
      await load();
    } catch (error) {
      toast.error(describeError(error).message);
    } finally {
      setBusy("");
    }
  };

  const revoke = async (invite) => {
    setBusy(invite.id);
    try {
      await revokeBookingLink({ data: { id: invite.id } });
      toast.success("Link withdrawn. It no longer opens a booking page.");
      await load();
    } catch (error) {
      toast.error(describeError(error).message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-3 border-t border-border pt-3">
      <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Booking link</p>
      {!state.enabled ? (
        <p className="text-[12px] text-muted-foreground">
          Consultation booking is off. Set the studio's hours in Settings, then switch it on to create a link.
        </p>
      ) : (
        <>
          <p className="text-[12px] text-muted-foreground">
            {state.slots?.length
              ? `Next open times: ${state.slots.slice(0, 3).map((slot) => `${dayLabel(slot.start, state.settings?.timezone || "America/New_York")} ${timeLabel(slot.start, state.settings?.timezone || "America/New_York")}`).join(" · ")}`
              : "No open times in the current window."}
            {state.source === "unavailable"
              ? " The studio calendar cannot be read (calendar permission), so no times are offered and booking stays closed until it can be."
              : ""}
          </p>
          <Button variant="secondary" pending={busy === "create"} onClick={create}>
            Create a booking link
          </Button>
        </>
      )}
      {active.map((invite) => (
        <div key={invite.id} className="space-y-1 border border-border p-2">
          <p className="break-all font-mono text-[11px]">{linkFor(invite)}</p>
          <p className="text-[11px] text-muted-foreground">
            Expires {invite.expires_at ? new Date(invite.expires_at).toLocaleDateString("en-US") : "—"} · used {invite.booking_count ?? 0} time
            {(invite.booking_count ?? 0) === 1 ? "" : "s"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="quiet" onClick={() => copy(invite)}>
              Copy link
            </Button>
            <Button variant="quiet" pending={busy === invite.id} onClick={() => revoke(invite)}>
              Withdraw
            </Button>
          </div>
        </div>
      ))}
      {(state.invites ?? []).some((invite) => invite.status !== "active") ? (
        <p className="text-[11px] text-muted-foreground">
          {(state.invites ?? []).filter((invite) => invite.status !== "active").length} earlier link(s) withdrawn or expired.
        </p>
      ) : null}
    </div>
  );
}