// Project deadlines on the studio's Google Calendar, through the app's shared connector.
//
// The connector is the studio's own Google account, so these are studio milestones: no attendee
// is added and no invitation is sent, and nothing here can email a client. One all-day event per
// project, marked "free" so a reminder can never take a day out of the studio's availability.
//
// Isolation: the event id is derived from the project's id, the database and a generation, so two
// syncs racing each other land on the same event instead of creating two, Test data can never share
// an event with Production, and a deleted event's id (which Google keeps) is not reused. Events
// made while the editor is on the Test database are labelled [TEST] and tagged ora_env=test.
//
// A 409 means the id is taken. Before taking that event over, the sync reads it and checks it
// belongs to this project and this database; anything else is left untouched.

import { getRequestHeader } from "@tanstack/react-start/server";
import { deadlineOf } from "@/lib/deadline";

const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const BASE32 = "0123456789abcdefghijklmnopqrstuv";
// A deleted event keeps its id in Google, so a replacement moves on to the next generation.
const GENERATION_TRIES = 3;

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
 * The event id a project's deadline uses: one per project, per database, per generation. Google
 * accepts a caller-chosen id and refuses a second insert of the same one with 409, so concurrent
 * syncs converge on a single event; the database is part of the seed, so a Test project and a
 * Production project never share an event even when their identifiers overlap.
 */
export function eventIdFor(project, env = "prod", generation = 0) {
  const seed = `ora:${env}:${project?.id ?? ""}:${generation}`;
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

const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });
const jsonHeaders = (token) => ({ ...authHeaders(token), "Content-Type": "application/json" });

async function failure(response) {
  const payload = await response.json().catch(() => ({}));
  return new Error(payload?.error?.message || `Calendar request failed (${response.status})`);
}

async function tokenFor(sr) {
  const connection = await sr.connectors.getConnection("googlecalendar");
  const token = connection?.accessToken ?? connection?.access_token;
  if (!token) throw new Error("Google Calendar is not connected for this app");
  return token;
}

/** The project's calendar record for this database, or null when it has never been synced. */
export async function projectCalendarRecord(sr, projectId, env = "prod") {
  const page = await sr.entities.ProjectCalendarEvent.filter({ project_id: projectId, env }, { sort: "-created_date", limit: 20 });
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
    headers: authHeaders(token),
  });
  if (!response.ok && response.status !== 404 && response.status !== 410) throw await failure(response);
}

/** The event Google holds under this id, or null when it is gone. */
async function readEvent(token, eventId) {
  const response = await fetch(`${EVENTS}/${encodeURIComponent(eventId)}`, { headers: authHeaders(token) });
  if (response.status === 404 || response.status === 410) return null;
  if (!response.ok) throw await failure(response);
  return await response.json().catch(() => null);
}

/**
 * Whether the event under one of our ids is this project's deadline in this database. Checked
 * before any update, so a 409 never overwrites an event that belongs to something else.
 */
export function belongsToProject(event, project, env) {
  const props = event?.extendedProperties?.private ?? {};
  return event?.status !== "cancelled" && props.ora_project_id === project.id && props.ora_env === env;
}

/**
 * Writes the deadline event: moves the event already recorded for this project, or creates one.
 * Creation uses a chosen id so racing syncs converge; when the id is taken by our own event the
 * sync takes it over, and when it is a cancelled leftover or someone else's event it moves on.
 */
async function writeEvent(token, project, env, { eventId, generation }) {
  const body = deadlineEventBody(project, { env });
  const patch = (id) =>
    fetch(`${EVENTS}/${encodeURIComponent(id)}`, { method: "PATCH", headers: jsonHeaders(token), body: JSON.stringify({ ...body, id }) });
  const insert = (id) =>
    fetch(EVENTS, { method: "POST", headers: jsonHeaders(token), body: JSON.stringify({ ...body, id }) });

  if (eventId) {
    const response = await patch(eventId);
    if (response.ok) return { event: await response.json(), generation };
    // Gone from Google since the last sync: create a replacement rather than stay wrong.
    if (response.status !== 404 && response.status !== 410) throw await failure(response);
  }

  for (let step = 0; step < GENERATION_TRIES; step += 1) {
    const candidate = generation + step;
    const id = eventIdFor(project, env, candidate);
    const response = await insert(id);
    if (response.ok) return { event: await response.json(), generation: candidate };
    if (response.status !== 409) throw await failure(response);
    const found = await readEvent(token, id);
    // Not this project's event in this database (or a cancelled leftover): never take it over.
    if (!belongsToProject(found, project, env)) continue;
    const patched = await patch(id);
    if (patched.ok) return { event: await patched.json(), generation: candidate };
  }
  throw new Error("The calendar refused every available event id for this project");
}

/**
 * Brings the calendar in line with the project's deadline: creates the event, moves it, or takes it
 * off when no eligible date remains or the project is closed (`closed`). Never throws — the outcome
 * is recorded on the project's calendar record, so a calendar problem cannot block a studio action.
 */
export async function syncProjectDeadline(sr, project, { env = calendarEnv(), closed = false } = {}) {
  const existing = await projectCalendarRecord(sr, project.id, env);
  const current = deadlineOf(project);
  const target = closed ? null : current;
  const synced_at = new Date().toISOString();
  const generation = existing?.generation ?? 0;
  const save = (data) =>
    upsert(sr, existing, {
      project_id: project.id,
      project_code: project.project_code,
      deadline_day: current?.day ?? "",
      deadline_kind: current?.kind ?? "",
      env,
      generation,
      ...data,
    });
  const kept = { event_id: existing?.event_id ?? "", event_link: existing?.event_link ?? "" };

  if (!target) {
    if (!kept.event_id) return save({ status: "removed", ...kept, last_error: "", synced_at });
    try {
      await removeEvent(await tokenFor(sr), kept.event_id);
      // The removed id stays in Google, so the next event for this project uses a fresh one.
      return save({ status: "removed", event_id: "", event_link: "", generation: generation + 1, last_error: "", synced_at });
    } catch (error) {
      return save({ status: "failed", ...kept, last_error: message(error), synced_at });
    }
  }

  try {
    const written = await writeEvent(await tokenFor(sr), project, env, { eventId: kept.event_id, generation });
    return await save({
      status: "synced",
      event_id: written.event.id,
      event_link: written.event.htmlLink ?? "",
      generation: written.generation,
      last_error: "",
      synced_at,
    });
  } catch (error) {
    return save({ status: "failed", ...kept, last_error: message(error), synced_at });
  }
}