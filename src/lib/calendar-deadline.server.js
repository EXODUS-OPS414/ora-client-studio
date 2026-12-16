// Project deadlines on the studio's Google Calendar, through the app's shared connector.
//
// The connector is the studio's own Google account, so these are studio milestones: no attendee
// is added and no invitation is sent, and nothing here can email a client. One all-day event per
// project, marked "free" so a reminder can never take a day out of the studio's availability.
//
// Isolation: the event id is derived from the project's id, so two syncs racing each other land on
// the same event instead of creating two. Events made while the editor is on the Test database are
// labelled [TEST] and tagged ora_env=test, so test data can never be mistaken for a commitment.

import { getRequestHeader } from "@tanstack/react-start/server";
import { deadlineOf } from "@/lib/deadline";

const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const BASE32 = "0123456789abcdefghijklmnopqrstuv";

/**
 * Which database the caller is working in: "test" when the editor is switched to the Test
 * database, otherwise "prod". Outside a request (tests, scripts) there is no header, so prod.
 */
export function calendarEnv() {
  try {
    return getRequestHeader("x-data-env") === "dev" ? "test" : "prod";
  } catch {
    return "prod";
  }
}

const nextDay = (day) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};

const fnv = (value) => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
};

/**
 * The event id a project's deadline always uses. Google accepts a caller-chosen id and refuses a
 * second insert of the same one with 409, so concurrent syncs converge on a single event.
 */
export function eventIdFor(project) {
  const seed = `ora:${project?.id ?? ""}`;
  let out = "";
  for (let index = 0; index < 12; index += 1) out += BASE32[fnv(`${seed}:${index}`) % 32];
  return `ora${out}`;
}

/** The all-day event for a project's deadline. Google ends an all-day event on the following day. */
export function deadlineEventBody(project, { env = "prod" } = {}) {
  const deadline = deadlineOf(project);
  if (!deadline) return null;
  const test = env === "test";
  const title = project.title || "Project";
  const lines = [
    `${project.project_code} — ${project.title || "Untitled project"}`,
    `${deadline.label}: ${deadline.day} — ${deadline.note.toLowerCase()}`,
    `Client: ${project.client_name || "—"}`,
  ];
  if (project.organization_name) lines.push(`Organization: ${project.organization_name}`);
  if (project.quantity_exact) lines.push(`Pieces: ${project.quantity_exact}`);
  lines.push(`Studio: /studio/projects/${project.project_code}`);
  return {
    id: eventIdFor(project),
    summary: `${test ? "[TEST] " : ""}${project.project_code} — ${deadline.label}: ${title}`,
    description: (test ? ["TEST DATA — not a commitment. Delete when the test run is done.", ""] : []).concat(lines).join("\n"),
    start: { date: deadline.day },
    end: { date: nextDay(deadline.day) },
    // Free, not busy: an all-day reminder must never make the day unavailable for consultations.
    transparency: "transparent",
    extendedProperties: {
      private: {
        ora_project_id: project.id,
        ora_project_code: project.project_code,
        ora_deadline: deadline.day,
        ora_deadline_kind: deadline.kind,
        ora_env: env,
      },
    },
    reminders: { useDefault: true },
  };
}

const message = (error) => String(error?.message ?? error ?? "Calendar sync failed").slice(0, 300);

async function tokenFor(sr) {
  const connection = await sr.connectors.getConnection("googlecalendar");
  const token = connection?.accessToken ?? connection?.access_token;
  if (!token) throw new Error("Google Calendar is not connected for this app");
  return token;
}

/** The project's calendar record, or null when it has never been synced. */
export async function projectCalendarRecord(sr, projectId) {
  const page = await sr.entities.ProjectCalendarEvent.filter({ project_id: projectId }, { sort: "-created_date", limit: 20 });
  const list = page?.items ?? (Array.isArray(page) ? page : []);
  // Two syncs racing on a project with no record can both create one. The newest wins and the
  // older copies go, so the project keeps a single record pointing at the single event.
  for (const stale of list.slice(1)) await sr.entities.ProjectCalendarEvent.delete(stale.id);
  return list[0] ?? null;
}

async function upsert(sr, existing, data) {
  if (existing) return await sr.entities.ProjectCalendarEvent.update(existing.id, data);
  return await sr.entities.ProjectCalendarEvent.create(data);
}

async function removeEvent(token, eventId) {
  const response = await fetch(`${EVENTS}/${encodeURIComponent(eventId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok && response.status !== 404 && response.status !== 410) {
    throw new Error(`Calendar request failed (${response.status})`);
  }
}

async function putEvent(token, body, eventId) {
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  let response = null;
  if (eventId) {
    response = await fetch(`${EVENTS}/${encodeURIComponent(eventId)}`, { method: "PATCH", headers, body: JSON.stringify(body) });
    // Deleted in Google since the last sync: create it again rather than stay wrong.
    if (response.status === 404 || response.status === 410) response = null;
  }
  if (!response) response = await fetch(EVENTS, { method: "POST", headers, body: JSON.stringify(body) });
  if (response.status === 409) {
    // Another sync created this project's event first, or Google still holds the id of a deleted
    // one. Take the existing event over; if it is only a cancelled leftover, insert a fresh event
    // without a chosen id so the calendar really holds the deadline.
    const patched = await fetch(`${EVENTS}/${encodeURIComponent(body.id)}`, { method: "PATCH", headers, body: JSON.stringify(body) });
    const existing = await patched.json().catch(() => ({}));
    if (patched.ok && existing.status !== "cancelled") return existing;
    const { id, ...unclaimed } = body;
    response = await fetch(EVENTS, { method: "POST", headers, body: JSON.stringify(unclaimed) });
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || `Calendar request failed (${response.status})`);
  return payload;
}

/**
 * Brings the calendar in line with the project's deadline: creates the event, moves it, or takes it
 * off when no eligible date remains or the project is closed (`closed`). Never throws — the outcome
 * is recorded on the project's calendar record, so a calendar problem cannot block a studio action.
 */
export async function syncProjectDeadline(sr, project, { env = calendarEnv(), closed = false } = {}) {
  const existing = await projectCalendarRecord(sr, project.id);
  const current = deadlineOf(project);
  const target = closed ? null : current;
  const synced_at = new Date().toISOString();
  const save = (data) =>
    upsert(sr, existing, {
      project_id: project.id,
      project_code: project.project_code,
      deadline_day: current?.day ?? "",
      deadline_kind: current?.kind ?? "",
      env,
      ...data,
    });
  const kept = { event_id: existing?.event_id ?? "", event_link: existing?.event_link ?? "" };

  if (!target) {
    if (!kept.event_id) return save({ status: "removed", ...kept, last_error: "", synced_at });
    try {
      await removeEvent(await tokenFor(sr), kept.event_id);
      return save({ status: "removed", event_id: "", event_link: "", last_error: "", synced_at });
    } catch (error) {
      return save({ status: "failed", ...kept, last_error: message(error), synced_at });
    }
  }

  try {
    const token = await tokenFor(sr);
    const payload = await putEvent(token, deadlineEventBody(project, { env }), kept.event_id);
    return await save({ status: "synced", event_id: payload.id, event_link: payload.htmlLink ?? "", last_error: "", synced_at });
  } catch (error) {
    return save({ status: "failed", ...kept, last_error: message(error), synced_at });
  }
}