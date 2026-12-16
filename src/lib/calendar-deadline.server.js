// Project deadlines on the studio's Google Calendar, through the app's shared connector.
//
// The connector is the studio's own Google account, so these are studio milestones: no attendee
// is added and no invitation is sent, and nothing here can email a client. One calendar event
// per project, created the first time a deadline exists and updated when the deadline moves.

const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const DAY = /^(\d{4}-\d{2}-\d{2})/;

export const DEADLINE_KIND = {
  promised: "Promised delivery",
  expected: "Expected ready",
  requested: "Requested date",
};

const dayOf = (value) => {
  const match = DAY.exec(String(value ?? ""));
  return match ? match[1] : "";
};

/**
 * The date the calendar should hold: the studio's promise first, then its own expected ready
 * date, then the date the client asked for. Only the first two are commitments.
 */
export function deadlineOf(project) {
  const promised = dayOf(project?.confirmed_delivery);
  if (promised) return { day: promised, kind: "promised" };
  const expected = dayOf(project?.expected_ship_date);
  if (expected) return { day: expected, kind: "expected" };
  const requested = dayOf(project?.target_date);
  if (requested) return { day: requested, kind: "requested" };
  return null;
}

const nextDay = (day) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};

/** The all-day event for a project's deadline. Google ends an all-day event on the following day. */
export function deadlineEventBody(project) {
  const deadline = deadlineOf(project);
  if (!deadline) return null;
  const label = DEADLINE_KIND[deadline.kind];
  const lines = [
    `${project.project_code} — ${project.title || "Untitled project"}`,
    `${label}: ${deadline.day}`,
    `Client: ${project.client_name || "—"}`,
  ];
  if (project.organization_name) lines.push(`Organization: ${project.organization_name}`);
  if (project.quantity_exact) lines.push(`Pieces: ${project.quantity_exact}`);
  lines.push(`Studio: /studio/projects/${project.project_code}`);
  return {
    summary: `${project.project_code} — ${label}: ${project.title || "Project"}`,
    description: lines.join("\n"),
    start: { date: deadline.day },
    end: { date: nextDay(deadline.day) },
    extendedProperties: {
      private: { ora_project_id: project.id, ora_project_code: project.project_code, ora_deadline: deadline.day },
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
  const page = await sr.entities.ProjectCalendarEvent.filter({ project_id: projectId }, { sort: "-created_date", limit: 1 });
  const list = page?.items ?? (Array.isArray(page) ? page : []);
  return list[0] ?? null;
}

async function upsert(sr, existing, data) {
  if (existing) return await sr.entities.ProjectCalendarEvent.update(existing.id, data);
  return await sr.entities.ProjectCalendarEvent.create(data);
}

/**
 * Brings the calendar in line with the project's deadline: creates the event, moves it, or takes
 * it off when the deadline is cleared. Never throws — the outcome is recorded on the project's
 * calendar record, so a calendar problem can never block a studio action.
 */
export async function syncProjectDeadline(sr, project) {
  const existing = await projectCalendarRecord(sr, project.id);
  const deadline = deadlineOf(project);
  const synced_at = new Date().toISOString();
  const save = (data) =>
    upsert(sr, existing, {
      project_id: project.id,
      project_code: project.project_code,
      deadline_day: deadline?.day ?? "",
      deadline_kind: deadline?.kind ?? "",
      ...data,
    });
  const kept = { event_id: existing?.event_id ?? "", event_link: existing?.event_link ?? "" };

  if (!deadline) {
    if (!kept.event_id) return save({ status: "removed", ...kept, last_error: "", synced_at });
    try {
      const token = await tokenFor(sr);
      const response = await fetch(`${EVENTS}/${encodeURIComponent(kept.event_id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok && response.status !== 404 && response.status !== 410) {
        throw new Error(`Calendar request failed (${response.status})`);
      }
      return save({ status: "removed", event_id: "", event_link: "", last_error: "", synced_at });
    } catch (error) {
      return save({ status: "failed", ...kept, last_error: message(error), synced_at });
    }
  }

  const body = deadlineEventBody(project);
  try {
    const token = await tokenFor(sr);
    const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    let eventId = kept.event_id;
    let response = null;
    if (eventId) {
      response = await fetch(`${EVENTS}/${encodeURIComponent(eventId)}`, { method: "PATCH", headers, body: JSON.stringify(body) });
      // Deleted in Google since the last sync: create it again rather than stay wrong.
      if (response.status === 404 || response.status === 410) {
        eventId = "";
        response = null;
      }
    }
    if (!response) response = await fetch(EVENTS, { method: "POST", headers, body: JSON.stringify(body) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload?.error?.message || `Calendar request failed (${response.status})`);
    return save({ status: "synced", event_id: payload.id, event_link: payload.htmlLink ?? "", last_error: "", synced_at });
  } catch (error) {
    return save({ status: "failed", ...kept, last_error: message(error), synced_at });
  }
}