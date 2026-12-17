// Deadline calendar: which date a project's milestone uses and how it is labelled, the free all-day
// event it produces, and the sync against Google — create, move, clear, restore, the fallback chain,
// closed-project cleanup, 409 recovery with an ownership check, deleted events, two racing syncs,
// and Test/Production isolation.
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
const PROD = { env: "prod" };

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
        filter: async (query) => ({
          items: rows
            .filter((row) => row.project_id === query.project_id && row.env === query.env)
            .reverse()
            .map((row) => ({ ...row })),
        }),
        list: async () => ({ items: rows.map((row) => ({ ...row })) }),
        create: async (data) => {
          const row = { id: `c${++seq}`, ...data };
          rows.push(row);
          return { ...row };
        },
        update: async (id, data) => {
          const row = rows.find((item) => item.id === id);
          Object.assign(row, data);
          return { ...row };
        },
        delete: async (id) => {
          const index = rows.findIndex((item) => item.id === id);
          if (index >= 0) rows.splice(index, 1);
        },
      },
    },
  };
}

const json = (payload, status = 200) => ({ ok: status < 400, status, json: async () => payload });

/**
 * Stands in for Google Calendar, including the parts the sync depends on: a chosen id can only be
 * inserted once (409 after that), a deleted event keeps its id as a cancelled leftover that a patch
 * cannot revive, and a patch of an event that is not there is 404.
 */
function googleStub({ failStatus = 0 } = {}) {
  const events = new Map();
  const cancelled = new Map();
  const calls = [];
  let generated = 0;
  const original = globalThis.fetch;

  globalThis.fetch = async (url, options = {}) => {
    const method = options.method ?? "GET";
    const body = options.body ? JSON.parse(options.body) : null;
    const target = String(url).startsWith(`${EVENTS_ROOT}/`)
      ? decodeURIComponent(String(url).slice(EVENTS_ROOT.length + 1))
      : "";
    calls.push({ method, id: target, body });
    if (failStatus) return json({ error: { message: "Insufficient permission" } }, failStatus);

    if (method === "POST") {
      if (body.id && (events.has(body.id) || cancelled.has(body.id))) {
        return json({ error: { message: "The requested identifier already exists." } }, 409);
      }
      const id = body.id ?? `generated${++generated}`;
      events.set(id, { ...body, id, status: "confirmed", htmlLink: `https://calendar.example/${id}` });
      return json(events.get(id));
    }
    if (method === "GET") {
      if (events.has(target)) return json(events.get(target));
      if (cancelled.has(target)) return json({ ...cancelled.get(target), status: "cancelled" });
      return json({ error: { message: "Not Found" } }, 404);
    }
    if (method === "PATCH") {
      if (!events.has(target)) return json({ error: { message: "Not Found" } }, 404);
      const merged = { ...events.get(target), ...body, id: target, status: "confirmed" };
      events.set(target, merged);
      return json(merged);
    }
    if (method === "DELETE") {
      const gone = events.get(target);
      if (gone) {
        events.delete(target);
        cancelled.set(target, gone);
      }
      return { ok: true, status: 204, json: async () => ({}) };
    }
    return json({});
  };

  return {
    events,
    cancelled,
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

const withStub = async (options, run) => {
  const google = googleStub(options);
  try {
    await run(google);
  } finally {
    google.restore();
  }
};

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

  test("the fallback chain is promise, then estimate, then request", () => {
    const full = project({ confirmed_delivery: "2027-02-10", expected_ship_date: "2027-02-05", target_date: "2027-01-30" });
    assert.deepEqual(deadlineChain(full).map((entry) => entry.kind), ["promised", "expected", "requested"]);
    assert.equal(deadlineOf({ ...full, confirmed_delivery: "" }).label, "Expected ready");
    assert.equal(deadlineOf({ ...full, confirmed_delivery: "", expected_ship_date: "" }).label, "Requested delivery");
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
    assert.equal(body.extendedProperties.private.ora_project_id, "p1");
    assert.equal(body.extendedProperties.private.ora_env, "prod");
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

  test("the event id is fixed per project, database and generation", () => {
    assert.match(eventIdFor(project()), /^ora[0-9a-v]{12}$/);
    assert.equal(eventIdFor(project()), eventIdFor(project()));
    assert.notEqual(eventIdFor(project()), eventIdFor(project({ id: "p2" })));
    assert.notEqual(eventIdFor(project()), eventIdFor(project(), "test"), "Test and Production never share an id");
    assert.notEqual(eventIdFor(project()), eventIdFor(project(), "prod", 1), "a replacement uses a new id");
  });
});

describe("syncProjectDeadline", () => {
  test("creates one free all-day event, then moves it instead of creating a second", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const first = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), PROD);
      assert.equal(first.status, "synced");
      assert.equal(first.env, "prod");
      assert.equal(first.deadline_kind, "promised");
      assert.equal(google.events.size, 1);

      const event = google.events.get(first.event_id);
      assert.deepEqual(event.start, { date: "2027-02-10" });
      assert.equal(event.transparency, "transparent");
      assert.equal(event.attendees, undefined);

      const moved = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-17" }), PROD);
      assert.equal(moved.status, "synced");
      assert.equal(moved.event_id, first.event_id, "the same event moved");
      assert.equal(sr.rows.length, 1, "still one record for the project");
      assert.equal(google.events.size, 1, "no second event");
      assert.equal(google.calls.filter((call) => call.method === "POST").length, 1);
      assert.equal(google.calls.filter((call) => call.method === "PATCH").length, 1);
      assert.deepEqual(google.events.get(first.event_id).start, { date: "2027-02-17" });
    });
  });

  test("clearing the promise moves the same event to the estimate and relabels it", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const full = project({ confirmed_delivery: "2027-02-10", expected_ship_date: "2027-02-05" });
      const first = await syncProjectDeadline(sr, full, PROD);
      const cleared = await syncProjectDeadline(sr, { ...full, confirmed_delivery: "" }, PROD);
      assert.equal(cleared.status, "synced");
      assert.equal(cleared.deadline_kind, "expected");
      assert.equal(cleared.event_id, first.event_id, "the event moved, not replaced");
      assert.equal(google.events.size, 1);
      const event = google.events.get(first.event_id);
      assert.deepEqual(event.start, { date: "2027-02-05" });
      assert.match(event.summary, /Expected ready/);
      assert.doesNotMatch(event.summary, /Promised delivery/);
    });
  });

  test("the whole chain falls back promise → estimate → request, then leaves the calendar", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const full = project({ confirmed_delivery: "2027-02-10", expected_ship_date: "2027-02-05", target_date: "2027-01-30" });
      const first = await syncProjectDeadline(sr, full, PROD);
      assert.match(google.events.get(first.event_id).summary, /Promised delivery/);
      const expected = await syncProjectDeadline(sr, { ...full, confirmed_delivery: "" }, PROD);
      assert.equal(expected.deadline_kind, "expected");
      assert.match(google.events.get(first.event_id).summary, /Expected ready/);
      const requested = await syncProjectDeadline(sr, { ...full, confirmed_delivery: "", expected_ship_date: "" }, PROD);
      assert.equal(requested.deadline_kind, "requested");
      assert.match(google.events.get(first.event_id).summary, /Requested delivery/);
      assert.deepEqual(google.events.get(first.event_id).start, { date: "2027-01-30" });

      const gone = await syncProjectDeadline(sr, project(), PROD);
      assert.equal(gone.status, "removed");
      assert.equal(gone.event_id, "");
      assert.equal(google.events.size, 0);
      assert.equal(google.calls.filter((call) => call.method === "DELETE").length, 1);
    });
  });

  test("a deadline cleared and restored lands on a fresh event, never the deleted id", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const first = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), PROD);
      const cleared = await syncProjectDeadline(sr, project(), PROD);
      assert.equal(cleared.status, "removed");
      const restored = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-03-01" }), PROD);
      assert.equal(restored.status, "synced");
      assert.notEqual(restored.event_id, first.event_id, "Google keeps the deleted id, so a new one is used");
      assert.equal(google.events.size, 1, "exactly one live event");
      assert.ok(google.events.has(restored.event_id));
      assert.deepEqual(google.events.get(restored.event_id).start, { date: "2027-03-01" });
      assert.equal(restored.generation, 1);
    });
  });

  test("completed, cancelled and archived projects keep no reminder", async () => {
    for (const status of ["completed", "cancelled", "archived"]) {
      const sr = fakeSr();
      await withStub({}, async (google) => {
        await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), PROD);
        const closed = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10", status }), {
          env: "prod",
          closed: true,
        });
        assert.equal(closed.status, "removed", `${status} leaves no reminder`);
        assert.equal(google.events.size, 0, `${status} has no active event`);
        assert.equal(closed.deadline_day, "2027-02-10", "the date stays on the record as history");
      });
    }
  });

  test("a 409 for our own event converges on it instead of creating a second", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const id = eventIdFor(project(), "prod", 0);
      google.events.set(id, {
        ...deadlineEventBody(project({ confirmed_delivery: "2027-02-10" })),
        id,
        status: "confirmed",
        htmlLink: `https://calendar.example/${id}`,
      });
      const result = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-12" }), PROD);
      assert.equal(result.status, "synced");
      assert.equal(result.event_id, id, "the existing event was taken over");
      assert.equal(google.events.size, 1);
      assert.deepEqual(google.events.get(id).start, { date: "2027-02-12" }, "and moved to the new date");
    });
  });

  test("a 409 for an event that is not this project's is never taken over", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const id = eventIdFor(project(), "prod", 0);
      const foreign = {
        id,
        status: "confirmed",
        summary: "Someone else's appointment",
        start: { date: "2027-01-05" },
        extendedProperties: { private: { ora_project_id: "p2", ora_env: "prod" } },
      };
      google.events.set(id, foreign);

      const result = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), PROD);
      assert.equal(result.status, "synced");
      assert.notEqual(result.event_id, id, "a different event was created");
      assert.deepEqual(google.events.get(id), foreign, "the foreign event is untouched");
      assert.equal(google.calls.filter((call) => call.method === "PATCH" && call.id === id).length, 0, "never patched");
      assert.equal(google.events.size, 2);
    });
  });

  test("a 409 for the same project in the other database is never taken over", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const testId = eventIdFor(project(), "test", 0);
      google.events.set(testId, {
        ...deadlineEventBody(project({ confirmed_delivery: "2027-02-10" }), { env: "test" }),
        id: testId,
        status: "confirmed",
      });
      // A Test record cannot block Production, and the Production sync must not touch it.
      const result = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), PROD);
      assert.equal(result.status, "synced");
      assert.equal(result.event_id, eventIdFor(project(), "prod", 0));
      assert.match(google.events.get(testId).summary, /^\[TEST\] /, "the test event is untouched");
    });
  });

  test("an event deleted in Google is replaced", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const first = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), PROD);
      // Deleted from the calendar: Google keeps the id as a cancelled leftover.
      const gone = google.events.get(first.event_id);
      google.events.delete(first.event_id);
      google.cancelled.set(first.event_id, gone);

      const again = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-12" }), PROD);
      assert.equal(again.status, "synced");
      assert.notEqual(again.event_id, first.event_id);
      assert.equal(google.events.size, 1, "the deadline is on the calendar again");
      assert.deepEqual(google.events.get(again.event_id).start, { date: "2027-02-12" });
      assert.equal(again.generation, 1);
    });
  });

  test("two syncs recovering the same deleted event converge on one event and one record", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const first = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), PROD);
      const gone = google.events.get(first.event_id);
      google.events.delete(first.event_id);
      google.cancelled.set(first.event_id, gone);

      const target = project({ confirmed_delivery: "2027-02-12" });
      const [a, b] = await Promise.all([syncProjectDeadline(sr, target, PROD), syncProjectDeadline(sr, target, PROD)]);

      assert.equal(a.status, "synced");
      assert.equal(b.status, "synced");
      assert.equal(google.events.size, 1, "one active replacement");
      assert.equal(a.event_id, b.event_id, "both syncs converged on the same event");
      assert.ok(google.events.has(a.event_id));
      assert.equal(google.cancelled.has(a.event_id), false, "the replacement is a live event, not a leftover");

      const record = await projectCalendarRecord(sr, target.id, "prod");
      assert.equal(sr.rows.length, 1, "one authoritative record");
      assert.equal(record.event_id, a.event_id);
      assert.equal(record.status, "synced");
    });
  });

  test("two syncs racing from scratch still leave one event and one record", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const target = project({ confirmed_delivery: "2027-02-10" });
      const [a, b] = await Promise.all([syncProjectDeadline(sr, target, PROD), syncProjectDeadline(sr, target, PROD)]);
      assert.equal(google.events.size, 1);
      assert.equal(a.event_id, b.event_id);
      const record = await projectCalendarRecord(sr, target.id, "prod");
      assert.equal(sr.rows.length, 1);
      assert.equal(record.event_id, a.event_id);
    });
  });

  test("Test and Production events stay distinct even when the project id overlaps", async () => {
    const sr = fakeSr();
    await withStub({}, async (google) => {
      const target = project({ confirmed_delivery: "2027-02-10" });
      const test = await syncProjectDeadline(sr, target, { env: "test" });
      const prod = await syncProjectDeadline(sr, target, PROD);

      assert.notEqual(test.event_id, prod.event_id, "one event per database");
      assert.equal(google.events.size, 2);
      assert.match(google.events.get(test.event_id).summary, /^\[TEST\] /);
      assert.doesNotMatch(google.events.get(prod.event_id).summary, /\[TEST\]/);

      const testRecord = await projectCalendarRecord(sr, target.id, "test");
      const prodRecord = await projectCalendarRecord(sr, target.id, "prod");
      assert.equal(testRecord.env, "test");
      assert.equal(testRecord.event_id, test.event_id);
      assert.equal(prodRecord.env, "prod");
      assert.equal(prodRecord.event_id, prod.event_id);
    });
  });

  test("a provider failure is recorded and never thrown", async () => {
    const sr = fakeSr();
    await withStub({ failStatus: 403 }, async () => {
      const record = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), PROD);
      assert.equal(record.status, "failed");
      assert.match(record.last_error, /Insufficient permission/);
      assert.equal(record.deadline_day, "2027-02-10", "the deadline is still known");
    });
  });

  test("no connection is reported, not thrown", async () => {
    const sr = fakeSr({ token: "" });
    await withStub({}, async (google) => {
      const record = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }), PROD);
      assert.equal(record.status, "failed");
      assert.match(record.last_error, /not connected/);
      assert.equal(google.calls.length, 0);
    });
  });
});