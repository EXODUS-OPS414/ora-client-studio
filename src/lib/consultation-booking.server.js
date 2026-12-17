// Consultation booking: real availability from the studio's Google Calendar, a durable slot hold,
// and calendar events that are created once and then updated in place. Server-only.
import { loadSettings } from "@/lib/studio-core.server";
import { calendarEnv } from "@/lib/calendar-deadline.server";
import { normalizeConsultationSettings } from "@/lib/consultation-settings";
import { buildSlots, holdWinner, inviteState } from "@/lib/consultation-availability";

const DAY_MS = 86400000;
const MAX_BOOKING_CHANGES = 6;

export async function calendarToken(sr) {
  const connection = await sr.connectors.getConnection("googlecalendar");
  const token = connection?.accessToken;
  if (!token) throw new Error("The studio calendar is not connected.");
  return token;
}

export async function consultationSettings(sr) {
  return normalizeConsultationSettings(await loadSettings(sr));
}

// Busy time on the studio calendar. When the calendar cannot be read the studio's own booked
// consultations still keep two appointments from overlapping, and the caller is told which source
// the answer came from — it is never presented as a full calendar check.
export async function busyIntervals(sr, { timeMin, timeMax }) {
  try {
    const token = await calendarToken(sr);
    const response = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        timeMin: new Date(timeMin).toISOString(),
        timeMax: new Date(timeMax).toISOString(),
        items: [{ id: "primary" }],
      }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error?.message || `Calendar availability failed (${response.status})`);
    const busy = body?.calendars?.primary?.busy ?? [];
    return { busy: busy.map((interval) => ({ start: interval.start, end: interval.end })), source: "calendar", error: "" };
  } catch (error) {
    return { busy: [], source: "recorded", error: String(error?.message ?? error).slice(0, 200) };
  }
}

export async function bookedIntervals(sr, { timeMin, timeMax, excludeConsultationId }) {
  const page = await sr.entities.Consultation.filter({ status: "scheduled" }, { limit: 200 });
  return (page.items ?? [])
    .filter((item) => item.id !== excludeConsultationId && item.scheduled_start && item.scheduled_end)
    .filter((item) => new Date(item.scheduled_end).getTime() > timeMin && new Date(item.scheduled_start).getTime() < timeMax)
    .map((item) => ({ start: item.scheduled_start, end: item.scheduled_end }));
}

// Availability is only offered when the studio's calendar could actually be read. If it could not,
// the answer is "unknown": no slots are offered and no booking may be confirmed, because the
// studio's own records alone cannot say whether the studio is free.
export async function availableSlots(sr, { settings, now = Date.now(), excludeConsultationId, limit = 40 }) {
  const timeMax = now + settings.horizonDays * DAY_MS;
  const [busy, taken] = await Promise.all([
    busyIntervals(sr, { timeMin: now, timeMax }),
    bookedIntervals(sr, { timeMin: now, timeMax, excludeConsultationId }),
  ]);
  if (busy.source !== "calendar") {
    return { slots: [], available: false, source: "unavailable", warning: busy.error };
  }
  return {
    slots: buildSlots({ settings, now, busy: busy.busy, taken, limit }),
    available: true,
    source: "calendar",
    warning: "",
  };
}

// Overlap check used when the studio confirms a request: two appointments may not sit closer than
// the studio's buffer, even across different projects. Called at confirmation, not before, because
// the studio's decision is what creates the appointment.
export async function overlappingConsultation(sr, { start, end, bufferMs = 0, excludeId }) {
  const page = await sr.entities.Consultation.filter({ status: "scheduled" }, { limit: 200 });
  const from = new Date(start).getTime() - bufferMs;
  const to = new Date(end).getTime() + bufferMs;
  return (
    (page.items ?? []).find((item) => {
      if (item.id === excludeId || !item.scheduled_start || !item.scheduled_end) return false;
      return new Date(item.scheduled_start).getTime() < to && new Date(item.scheduled_end).getTime() > from;
    }) ?? null
  );
}

/* ------------------------------------------------------------------ */
/* Invitations                                                         */
/* ------------------------------------------------------------------ */

export function newInviteToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createInvite(sr, { project, actor }) {
  const settings = await consultationSettings(sr);
  const expires = new Date(Date.now() + settings.inviteExpiryDays * DAY_MS).toISOString();
  const open = await sr.entities.Consultation.filter({ project_id: project.id, status: { $in: ["required", "proposed"] } }, { limit: 2 });
  return sr.entities.ConsultationInvite.create({
    project_id: project.id,
    project_code: project.project_code,
    token: newInviteToken(),
    status: "active",
    expires_at: expires,
    consultation_id: (open.items ?? [])[0]?.id ?? "",
    booking_count: 0,
    created_by: actor || "",
    env: calendarEnv(),
  });
}

// A token that is not this database's, not well-formed, revoked or expired resolves to nothing:
// the page then shows no project information at all.
export async function findInvite(sr, token) {
  const clean = String(token ?? "").trim();
  if (!/^[a-f0-9]{32,64}$/.test(clean)) return { invite: null, state: "missing" };
  const page = await sr.entities.ConsultationInvite.filter({ token: clean }, { limit: 2 });
  const invite = (page.items ?? [])[0] ?? null;
  if (invite && (invite.env || "prod") !== calendarEnv()) return { invite: null, state: "missing" };
  return { invite, state: inviteState(invite) };
}

export async function revokeInvite(sr, invite) {
  return sr.entities.ConsultationInvite.update(invite.id, { status: "revoked" });
}

export async function touchInvite(sr, invite) {
  const count = Number(invite.booking_count ?? 0) + 1;
  if (count > MAX_BOOKING_CHANGES) return { ok: false, count };
  await sr.entities.ConsultationInvite.update(invite.id, { booking_count: count, last_used_at: new Date().toISOString() });
  return { ok: true, count };
}

/* ------------------------------------------------------------------ */
/* Slot holds                                                          */
/* ------------------------------------------------------------------ */

// A hold is written first and then read back: whichever request's hold is the earliest for that
// instant keeps the slot, the other releases its own. This is a verified check, not a database
// unique constraint, so it narrows a race to a window of milliseconds rather than removing it.
export async function reserveSlot(sr, { consultationId, projectId, start, end }) {
  const env = calendarEnv();
  const slotKey = `${env}:${start}`;
  const booked = await sr.entities.ConsultationHold.filter({ slot_key: slotKey, status: "booked" }, { limit: 10 });
  if ((booked.items ?? []).some((hold) => hold.consultation_id !== consultationId)) return { ok: false, code: "slot_taken" };

  const hold = await sr.entities.ConsultationHold.create({
    slot_key: slotKey,
    start,
    end,
    status: "held",
    consultation_id: consultationId,
    project_id: projectId,
    env,
    held_by: "booking",
  });
  const page = await sr.entities.ConsultationHold.filter({ slot_key: slotKey, status: "held" }, { limit: 20 });
  const winner = holdWinner(page.items ?? []);
  if (!winner || winner.id !== hold.id) {
    await sr.entities.ConsultationHold.update(hold.id, { status: "released" });
    return { ok: false, code: "slot_taken" };
  }
  return { ok: true, hold };
}

export async function settleHold(sr, holdId, status) {
  if (!holdId) return;
  await sr.entities.ConsultationHold.update(holdId, { status });
}

export async function releaseHoldsFor(sr, consultationId, { keepStart } = {}) {
  const page = await sr.entities.ConsultationHold.filter({ consultation_id: consultationId, status: { $in: ["held", "booked"] } }, { limit: 50 });
  const stale = (page.items ?? []).filter((hold) => !keepStart || hold.start !== keepStart);
  if (stale.length) await sr.entities.ConsultationHold.bulkUpdate(stale.map((hold) => ({ id: hold.id, status: "released" })));
}

/* ------------------------------------------------------------------ */
/* Calendar events                                                     */
/* ------------------------------------------------------------------ */

// Deterministic id: a retried booking updates the same event instead of leaving a second one.
const eventIdFor = (consultationId) => `ora${String(consultationId).toLowerCase().replace(/[^a-z0-9]/g, "")}`;

export async function writeCalendarEvent(sr, consultation, project) {
  try {
    const token = await calendarToken(sr);
    const body = {
      summary: `ORA consultation — ${project.project_code}`,
      description: `Consultation about ${project.title}. Project reference: ${project.project_code}.`,
      start: { dateTime: consultation.scheduled_start, timeZone: consultation.timezone || "America/New_York" },
      end: { dateTime: consultation.scheduled_end, timeZone: consultation.timezone || "America/New_York" },
      attendees: consultation.attendee_email ? [{ email: consultation.attendee_email }] : [],
      reminders: { useDefault: true },
    };
    const eventId = consultation.calendar_event_id || eventIdFor(consultation.id);
    const insert = !consultation.calendar_event_id;
    const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    let response = await fetch(
      insert
        ? "https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all&conferenceDataVersion=1"
        : `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=all`,
      {
        method: insert ? "POST" : "PATCH",
        headers,
        body: JSON.stringify(
          insert
            ? { id: eventId, ...body, conferenceData: { createRequest: { requestId: eventId, conferenceSolutionKey: { type: "hangoutsMeet" } } } }
            : body,
        ),
      },
    );
    let payload = await response.json().catch(() => ({}));
    if (insert && response.status === 409) {
      response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=all`,
        { method: "PATCH", headers, body: JSON.stringify(body) },
      );
      payload = await response.json().catch(() => ({}));
    }
    if (!response.ok) throw new Error(payload?.error?.message || `Calendar request failed (${response.status})`);
    return await sr.entities.Consultation.update(consultation.id, {
      calendar_event_id: payload.id || eventId,
      calendar_link: payload.htmlLink ?? consultation.calendar_link ?? "",
      meet_link:
        payload.hangoutLink ??
        payload.conferenceData?.entryPoints?.find((point) => point.entryPointType === "video")?.uri ??
        consultation.meet_link ??
        "",
      calendar_status: insert ? "created" : "updated",
      calendar_error: "",
    });
  } catch (error) {
    // The appointment stands even when the calendar refuses: the studio sees the failure and retries.
    return await sr.entities.Consultation.update(consultation.id, {
      calendar_status: "failed",
      calendar_error: String(error?.message ?? error).slice(0, 300),
    });
  }
}

export async function deleteCalendarEvent(sr, consultation) {
  if (!consultation?.calendar_event_id) return consultation;
  try {
    const token = await calendarToken(sr);
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(consultation.calendar_event_id)}?sendUpdates=all`,
      { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok && ![404, 410].includes(response.status)) throw new Error(`Calendar request failed (${response.status})`);
    return await sr.entities.Consultation.update(consultation.id, { calendar_status: "cancelled", calendar_error: "" });
  } catch (error) {
    return await sr.entities.Consultation.update(consultation.id, {
      calendar_error: `Cancel failed: ${String(error?.message ?? error).slice(0, 260)}`,
    });
  }
}