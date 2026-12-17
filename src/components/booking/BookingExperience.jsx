import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  bookConsultation,
  cancelBookedConsultation,
  getBookingPage,
  rescheduleConsultation,
} from "@/lib/consultation-fns";
import { SlotPicker } from "@/components/booking/SlotPicker";
import { dayLabel, timeLabel, visitorTimeZone } from "@/components/booking/slotFormat";

const REFUSALS = {
  slot_taken: "That time was just taken. Choose another.",
  already_booked: "You already have an appointment. Use Change time to move it.",
  booking_disabled: "Booking is not open yet.",
  link_exhausted: "This link has been used too many times. Contact the studio.",
  not_booked: "There is no appointment to change.",
  expired: "This link has expired.",
  revoked: "This link was withdrawn.",
  closed: "This project is closed.",
  missing: "This link is not valid.",
};

// The public booking page: one project, one token, no account. It shows only the time choices and
// the appointment, never other project information.
export function BookingExperience({ token }) {
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [chosen, setChosen] = useState("");
  const [mode, setMode] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const timeZone = useMemo(() => visitorTimeZone(), []);

  const load = useCallback(async () => {
    try {
      setPage(await getBookingPage({ data: { token } }));
    } catch (e) {
      setError(e?.message || "This page could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (kind) => {
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      const payload = { token, start: chosen, timezone: timeZone };
      const result =
        kind === "cancel"
          ? await cancelBookedConsultation({ data: { token } })
          : kind === "reschedule"
            ? await rescheduleConsultation({ data: payload })
            : await bookConsultation({ data: payload });
      if (!result?.ok) {
        setError(REFUSALS[result?.code] || "That did not go through. Please try again.");
        await load();
        return;
      }
      setMode("");
      setChosen("");
      setNotice(kind === "cancel" ? "Your appointment is cancelled." : "Your appointment is confirmed and the calendar invitation has been sent.");
      await load();
    } catch (e) {
      setError(e?.message || "That did not go through. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const booked = page?.scheduled;
  const showSlots = page?.state === "ready" && (!booked || mode === "reschedule");

  return (
    <main className="min-h-screen bg-background px-5 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-[680px]">
        <p className="label-eyebrow">ORA Collective Studios</p>
        <h1 className="mt-3 font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-tight tracking-[-0.01em]">
          {booked ? "Your consultation." : "Choose a time to talk."}
        </h1>
        {page?.project_code ? (
          <p className="mt-2 text-[12.5px] text-muted-foreground">
            {page.project_title ? `${page.project_title} · ` : ""}Project {page.project_code} · {page.duration} minutes
          </p>
        ) : null}

        {loading ? (
          <div className="mt-8 flex items-center gap-2 border border-border bg-card px-4 py-6 text-[13px] text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading available times…
          </div>
        ) : null}

        {!loading && page && !["ready"].includes(page.state) ? (
          <div className="mt-8 border border-border bg-card px-4 py-6">
            <p className="text-[13px]">{REFUSALS[page.state] || "This link is no longer available."}</p>
            <p className="mt-2 text-[12px] text-muted-foreground">Reply to the studio's message and we will pick it up from there.</p>
          </div>
        ) : null}

        {!loading && page?.state === "ready" ? (
          <div className="mt-8 space-y-5">
            {booked ? (
              <section className="border border-border bg-card p-4">
                <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Booked</p>
                <p className="mt-2 font-display text-[22px]">{dayLabel(booked.start, timeZone)}</p>
                <p className="text-[14px]">
                  {timeLabel(booked.start, timeZone)} your time · {timeLabel(booked.start, page.studio_timezone)} studio
                </p>
                <p className="mt-2 text-[12px] text-muted-foreground">
                  {booked.calendar_status === "failed"
                    ? "The appointment is held. The calendar invitation could not be created yet — the studio will send it."
                    : "The studio's calendar holds this appointment."}
                </p>
                {booked.meet_link ? (
                  <a href={booked.meet_link} target="_blank" rel="noreferrer" className="mt-3 inline-block min-h-[44px] border border-border px-4 py-3 text-[12.5px] underline-offset-4 hover:underline">
                    Join link
                  </a>
                ) : null}
                {mode === "cancel" ? (
                  <div className="mt-4 border-t border-border pt-4">
                    <p className="text-[13px]">Cancel this appointment?</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => run("cancel")} disabled={!!busy} className="min-h-[44px] bg-foreground px-4 text-[12.5px] text-primary-foreground disabled:opacity-60">
                        {busy === "cancel" ? "Cancelling…" : "Yes, cancel it"}
                      </button>
                      <button type="button" onClick={() => setMode("")} className="min-h-[44px] border border-border px-4 text-[12.5px]">
                        Keep it
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                    <button type="button" onClick={() => setMode("reschedule")} className="min-h-[44px] border border-border px-4 text-[12.5px] hover:border-foreground">
                      Change time
                    </button>
                    <button type="button" onClick={() => setMode("cancel")} className="min-h-[44px] px-2 text-[12.5px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                      Cancel appointment
                    </button>
                  </div>
                )}
              </section>
            ) : null}

            {showSlots ? (
              <section className="space-y-4">
                <p className="text-[12px] text-muted-foreground">
                  Times shown in {timeZone} (your time), with the studio's time underneath.
                  {page.source === "recorded" ? " Live calendar availability could not be read, so only the studio's booked appointments are excluded." : ""}
                </p>
                <SlotPicker
                  slots={page.slots ?? []}
                  value={chosen}
                  onChange={setChosen}
                  timeZone={timeZone}
                  studioTimeZone={page.studio_timezone}
                  duration={page.duration}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!chosen || !!busy}
                    onClick={() => run(mode === "reschedule" ? "reschedule" : "book")}
                    className="min-h-[48px] bg-foreground px-5 text-[13px] text-primary-foreground disabled:opacity-50"
                  >
                    {busy ? "Saving…" : mode === "reschedule" ? "Move my appointment" : "Confirm this time"}
                  </button>
                  {mode === "reschedule" ? (
                    <button type="button" onClick={() => setMode("")} className="min-h-[48px] border border-border px-4 text-[12.5px]">
                      Keep my current time
                    </button>
                  ) : null}
                </div>
              </section>
            ) : null}
          </div>
        ) : null}

        {notice ? <p className="mt-5 border border-border bg-card px-4 py-3 text-[12.5px]">{notice}</p> : null}
        {error ? (
          <p role="alert" className="mt-5 border border-destructive/40 bg-destructive/5 px-4 py-3 text-[12.5px] text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </main>
  );
}