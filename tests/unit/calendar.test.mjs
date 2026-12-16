// Deadline calendar: which date a project's milestone uses and how it is labelled, the free all-day
// event it produces, and the one-event-per-project behaviour of the sync (create, move, fall back,
// remove, concurrency, and a recorded failure).
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { deadlineChain, deadlineOf } from "../../src/lib/deadline.js";
import {
  deadlineEventBody,
  eventIdFor,
  projectCalendarRecord,
  syncProjectDeadline,
} from "../../src/lib/calendar-deadline.server.js";

const EVENTS_ROOT = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

const project = (over = {}) => ({
  id: "p1",
  project_code: "ORA-2026-0001",
  title: "Team jackets",
  client_name: "Ada",
  organization_name: "Northline",
  quantity_exact: 24,
  confirmed_delivery: "",
  expected_ship_date: "",
  target_date: "",
  ...over,
});

function fakeSr({ token = "tok" } = {}) {
  const rows = [];
  let seq = 0;
  return {
    rows,
    connectors: { getConnection: async () => (token ? { accessToken: token } : {}) },
    entities: {
      ProjectCalendarEvent: {
        filter: async (query) => ({ items: rows.filter((row) => row.project_id === query.project_id).slice().reverse() }),
        list: async () => ({ items: rows.slice() }),
        create: async (data) => {
          const row = { id: `c${++seq}`, ...data };
          rows.push(row);
          return row;
        },
        update: async (id, data) => {
          const row = rows.find((item) => item.id === id);
          Object.assign(row, data);
          return row;
        },
        delete: async (id) => {
          const index = rows.findIndex((item) => item.id === id);
          if (index >= 0) rows.splice(index, 1);
        },
      },
    },
  };
}

const ok = (payload) => ({ ok: true, status: 200, json: async () => payload });

// Stands in for Google Calendar: one event per id, a repeated insert refused with 409, and a patch
// of an event that is not there refused with 404 — the two behaviours the sync depends on.
function googleStub({ failStatus = 0 } = {}) {
  const events = new Map();
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const method = options.method ?? "GET";
    const body = options.body ? JSON.parse(options.body) : null;
    const target = String(url).startsWith(`${EVENTS_ROOT}/`) ? decodeURIComponent(String(url).slice(EVENTS_ROOT.length + 1)) : "";
    calls.push({ method, id: target, body });
    if (failStatus) return { ok: false, status: failStatus, json: async () => ({ error: { message: "Insufficient permission" } }) };
    if (method === "POST") {
      if (events.has(body.id)) return { ok: false, status: 409, json: async () => ({ error: { message: "The requested identifier already exists." } }) };
      events.set(body.id, body);
      return ok({ id: body.id, htmlLink: `https://calendar.example/${body.id}` });
    }
    if (method === "PATCH") {
      if (!events.has(target)) return { ok: false, status: 404, json: async () => ({ error: { message: "Not Found" } }) };
      events.set(target, body);
      return ok({ id: target, htmlLink: `https://calendar.example/${target}` });
    }
    if (method === "DELETE") {
      events.delete(target);
      return { ok: true, status: 204, json: async () => ({}) };
    }
    return ok({});
  };
  return { events, calls, restore: () => (globalThis.fetch = original) };
}

describe("deadlineOf", () => {
  test("the promise wins, then the studio's expected date, then the client's request", () => {
    assert.equal(deadlineOf(project({ confirmed_delivery: "2027-02-10", expected_ship_date: "2027-02-05", target_date: "2027-01-30" })).kind, "promised");
    assert.equal(deadlineOf(project({ expected_ship_date: "2027-02-05", target_date: "2027-01-30" })).kind, "expected");
    assert.equal(deadlineOf(project({ target_date: "2027-01-30" })).kind, "requested");
  });

  test("each date is labelled by what it actually is", () => {
    assert.deepEqual(deadlineOf(project({ confirmed_delivery: "2027-02-10" })), {
      day: "2027-02-10",
      kind: "promised",
      label: "Promised delivery",
      note: "Confirmed with the client",
    });
    assert.equal(deadlineOf(project({ expected_ship_date: "2027-02-05" })).label, "Expected ready");
    const requested = deadlineOf(project({ target_date: "2027-01-30" }));
    assert.equal(requested.label, "Requested delivery");
    assert.equal(requested.note, "Client's preference, not yet confirmed");
  });

  test("clearing the promise falls back to the next eligible date, with that date's label", () => {
    const full = project({ confirmed_delivery: "2027-02-10", expected_ship_date: "2027-02-05", target_date: "2027-01-30" });
    assert.deepEqual(deadlineChain(full).map((entry) => entry.kind), ["promised", "expected", "requested"]);
    const withoutPromise = deadlineOf({ ...full, confirmed_delivery: "" });
    assert.equal(withoutPromise.day, "2027-02-05");
    assert.equal(withoutPromise.label, "Expected ready");
    const onlyRequest = deadlineOf({ ...full, confirmed_delivery: "", expected_ship_date: "" });
    assert.equal(onlyRequest.day, "2027-01-30");
    assert.equal(onlyRequest.label, "Requested delivery");
  });

  test("a timestamp is reduced to its day, and no date at all is null", () => {
    assert.equal(deadlineOf(project({ confirmed_delivery: "2027-02-10T21:00:00.000Z" })).day, "2027-02-10");
    assert.equal(deadlineOf(project()), null);
    assert.equal(deadlineOf({}), null);
    assert.equal(deadlineOf(project({ confirmed_delivery: "not a date" })), null);
  });
});

describe("deadlineEventBody", () => {
  test("an all-day event that ends the following day", () => {
    const body = deadlineEventBody(project({ confirmed_delivery: "2027-02-10" }));
    assert.deepEqual(body.start, { date: "2027-02-10" });
    assert.deepEqual(body.end, { date: "2027-02-11" });
    assert.match(body.summary, /ORA-2026-0001/);
    assert.match(body.summary, /Promised delivery/);
    assert.match(body.description, /Ada/);
    assert.match(body.description, /24/);
  });

  test("a reminder, not an appointment: free, with nobody invited", () => {
    const body = deadlineEventBody(project({ expected_ship_date: "2027-03-01" }));
    assert.equal(body.transparency, "transparent", "a reminder never blocks the day");
    assert.equal(body.attendees, undefined, "no invitation is sent");
    assert.equal(body.start.dateTime, undefined, "all-day, not a timed slot");
    assert.equal(body.extendedProperties.private.ora_deadline_kind, "expected");
  });

  test("the requested date is described as a preference, not a promise", () => {
    const body = deadlineEventBody(project({ target_date: "2027-01-30" }));
    assert.match(body.summary, /Requested delivery/);
    assert.match(body.description, /client's preference, not yet confirmed/);
  });

  test("test data is marked on the event itself", () => {
    const body = deadlineEventBody(project({ confirmed_delivery: "2027-02-10" }), { env: "test" });
    assert.match(body.summary, /^\[TEST\] /);
    assert.equal(body.extendedProperties.private.ora_env, "test");
    assert.match(body.description, /^TEST DATA/);
    const live = deadlineEventBody(project({ confirmed_delivery: "2027-02-10" }), { env: "prod" });
    assert.doesNotMatch(live.summary, /\[TEST\]/);
    assert.equal(live.extendedProperties.private.ora_env, "prod");
  });

  test("the event id is fixed per project, in Google's id alphabet", () => {
    assert.match(eventIdFor(project()), /^ora[0-9a-v]{12}$/);
    assert.equal(eventIdFor(project()), eventIdFor(project()));
    assert.notEqual(eventIdFor(project()), eventIdFor(project({ id: "p2" })));
  });
});

describe("syncProjectDeadline", () => {
  test("creates one event, then moves it instead of creating a second", async () => {
    const sr = fakeSr();
    const google = googleStub();
    try {
      const first = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), { env: "prod" });
      assert.equal(first.status, "synced");
      assert.equal(first.env, "prod");
      assert.equal(google.events.size, 1);

      const moved = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-17" }), { env: "prod" });
      assert.equal(moved.status, "synced");
      assert.equal(sr.rows.length, 1, "still one record for the project");
      assert.equal(moved.event_id, first.event_id, "the same event moved");
      assert.equal(google.events.size, 1, "no second event");
      assert.equal(google.calls.filter((call) => call.method === "POST").length, 1);
      assert.equal(google.calls.filter((call) => call.method === "PATCH").length, 1);
      assert.deepEqual(google.events.get(first.event_id).start, { date: "2027-02-17" });
    } finally {
      google.restore();
    }
  });

  test("clearing the promise moves the same event to the next eligible date and relabels it", async () => {
    const sr = fakeSr();
    const google = googleStub();
    const full = project({ confirmed_delivery: "2027-02-10", expected_ship_date: "2027-02-05" });
    try {
      const first = await syncProjectDeadline(sr, full, { env: "prod" });
      assert.equal(first.deadline_kind, "promised");
      const cleared = await syncProjectDeadline(sr, { ...full, confirmed_delivery: "" }, { env: "prod" });
      assert.equal(cleared.status, "synced");
      assert.equal(cleared.deadline_kind, "expected");
      assert.equal(cleared.event_id, first.event_id, "the event moved, not replaced");
      assert.equal(google.events.size, 1);
      const event = google.events.get(first.event_id);
      assert.deepEqual(event.start, { date: "2027-02-05" });
      assert.match(event.summary, /Expected ready/);
      assert.doesNotMatch(event.summary, /Promised delivery/);
    } finally {
      google.restore();
    }
  });

  test("no eligible date left takes the event off the calendar", async () => {
    const sr = fakeSr();
    const google = googleStub();
    try {
      await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), { env: "prod" });
      const cleared = await syncProjectDeadline(sr, project(), { env: "prod" });
      assert.equal(cleared.status, "removed");
      assert.equal(cleared.event_id, "");
      assert.equal(google.events.size, 0);
      assert.equal(google.calls.filter((call) => call.method === "DELETE").length, 1);
    } finally {
      google.restore();
    }
  });

  test("a completed, cancelled or archived project keeps no reminder", async () => {
    const sr = fakeSr();
    const google = googleStub();
    try {
      await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), { env: "prod" });
      const closed = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10", status: "completed" }), { env: "prod", closed: true });
      assert.equal(closed.status, "removed");
      assert.equal(google.events.size, 0, "no misleading active reminder");
      assert.equal(closed.deadline_day, "2027-02-10", "the date stays on the record as history");
    } finally {
      google.restore();
    }
  });

  test("two syncs racing still leave one event and one record", async () => {
    const sr = fakeSr();
    const google = googleStub();
    const target = project({ confirmed_delivery: "2027-02-10" });
    try {
      const [a, b] = await Promise.all([
        syncProjectDeadline(sr, target, { env: "prod" }),
        syncProjectDeadline(sr, target, { env: "prod" }),
      ]);
      assert.equal(google.events.size, 1, "one event on the calendar");
      assert.equal(a.event_id, b.event_id, "both syncs point at the same event");
      await projectCalendarRecord(sr, target.id);
      assert.equal(sr.rows.length, 1, "one record per project");
    } finally {
      google.restore();
    }
  });

  test("an event deleted in Google is created again", async () => {
    const sr = fakeSr();
    const google = googleStub();
    try {
      const first = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), { env: "prod" });
      google.events.delete(first.event_id);
      const again = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-12" }), { env: "prod" });
      assert.equal(again.status, "synced");
      assert.equal(google.events.size, 1);
      assert.equal(google.calls.filter((call) => call.method === "POST").length, 2);
    } finally {
      google.restore();
    }
  });

  test("a provider failure is recorded and never thrown", async () => {
    const sr = fakeSr();
    const google = googleStub({ failStatus: 403 });
    try {
      const record = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), { env: "prod" });
      assert.equal(record.status, "failed");
      assert.match(record.last_error, /Insufficient permission/);
      assert.equal(record.deadline_day, "2027-02-10", "the deadline is still known");
    } finally {
      google.restore();
    }
  });

  test("no connection is reported, not thrown", async () => {
    const sr = fakeSr({ token: "" });
    const google = googleStub();
    try {
      const record = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), { env: "prod" });
      assert.equal(record.status, "failed");
      assert.match(record.last_error, /not connected/);
      assert.equal(google.calls.length, 0);
    } finally {
      google.restore();
    }
  });
});