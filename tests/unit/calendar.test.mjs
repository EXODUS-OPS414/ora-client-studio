// Deadline calendar: which date a project's milestone uses, the all-day event it produces, and the
// one-event-per-project behaviour of the sync (create, move, remove, and a recorded failure).
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { deadlineOf, deadlineEventBody, syncProjectDeadline } from "../../src/lib/calendar-deadline.server.js";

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
  const calls = [];
  let seq = 0;
  return {
    rows,
    calls,
    connectors: { getConnection: async () => (token ? { accessToken: token } : {}) },
    entities: {
      ProjectCalendarEvent: {
        filter: async (query) => ({ items: rows.filter((row) => row.project_id === query.project_id) }),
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
      },
    },
  };
}

function stubFetch(handler) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), method: options.method ?? "GET", body: options.body ? JSON.parse(options.body) : null });
    return handler(String(url), options);
  };
  return { calls, restore: () => (globalThis.fetch = original) };
}

const ok = (payload) => ({ ok: true, status: 200, json: async () => payload });

describe("deadlineOf", () => {
  test("the promise wins, then the studio's expected date, then the client's request", () => {
    assert.deepEqual(deadlineOf(project({ confirmed_delivery: "2027-02-10", expected_ship_date: "2027-02-05", target_date: "2027-01-30" })), {
      day: "2027-02-10",
      kind: "promised",
    });
    assert.deepEqual(deadlineOf(project({ expected_ship_date: "2027-02-05", target_date: "2027-01-30" })), { day: "2027-02-05", kind: "expected" });
    assert.deepEqual(deadlineOf(project({ target_date: "2027-01-30" })), { day: "2027-01-30", kind: "requested" });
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

  test("carries the project so the event can be found again, and no attendee is invited", () => {
    const body = deadlineEventBody(project({ expected_ship_date: "2027-03-01" }));
    assert.equal(body.extendedProperties.private.ora_project_id, "p1");
    assert.equal(body.extendedProperties.private.ora_deadline, "2027-03-01");
    assert.equal(body.attendees, undefined);
    assert.equal(deadlineEventBody(project()), null);
  });
});

describe("syncProjectDeadline", () => {
  test("creates one event, then moves it instead of creating a second", async () => {
    const sr = fakeSr();
    const net = stubFetch(() => ok({ id: "ev1", htmlLink: "https://calendar.example/ev1" }));
    try {
      const first = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }));
      assert.equal(first.status, "synced");
      assert.equal(first.event_id, "ev1");
      assert.equal(sr.rows.length, 1);

      const moved = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-17" }));
      assert.equal(moved.status, "synced");
      assert.equal(sr.rows.length, 1, "still one record for the project");
      assert.equal(net.calls.filter((call) => call.method === "POST").length, 1, "created once");
      assert.equal(net.calls.filter((call) => call.method === "PATCH").length, 1, "moved in place");
      assert.match(net.calls.at(-1).url, /ev1$/);
      assert.deepEqual(net.calls.at(-1).body.start, { date: "2027-02-17" });
    } finally {
      net.restore();
    }
  });

  test("an event deleted in Google is created again", async () => {
    const sr = fakeSr();
    const net = stubFetch((url, options) => (options.method === "PATCH" ? { ok: false, status: 404, json: async () => ({}) } : ok({ id: "ev2" })));
    try {
      await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }));
      const again = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-12" }));
      assert.equal(again.status, "synced");
      assert.equal(again.event_id, "ev2");
      assert.equal(net.calls.filter((call) => call.method === "POST").length, 2);
    } finally {
      net.restore();
    }
  });

  test("a cleared deadline takes the event off the calendar", async () => {
    const sr = fakeSr();
    const net = stubFetch(() => ok({ id: "ev1" }));
    try {
      await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }));
      const cleared = await syncProjectDeadline(sr, project());
      assert.equal(cleared.status, "removed");
      assert.equal(cleared.event_id, "");
      assert.equal(net.calls.filter((call) => call.method === "DELETE").length, 1);
    } finally {
      net.restore();
    }
  });

  test("a provider failure is recorded and never thrown", async () => {
    const sr = fakeSr();
    const net = stubFetch(() => ({ ok: false, status: 403, json: async () => ({ error: { message: "Insufficient permission" } }) }));
    try {
      const record = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }));
      assert.equal(record.status, "failed");
      assert.match(record.last_error, /Insufficient permission/);
      assert.equal(record.deadline_day, "2027-02-10", "the deadline is still known");
    } finally {
      net.restore();
    }
  });

  test("no connection is reported, not thrown", async () => {
    const sr = fakeSr({ token: "" });
    const net = stubFetch(() => ok({ id: "unused" }));
    try {
      const record = await syncProjectDeadline(sr, project({ confirmed_delivery: "2027-02-10" }));
      assert.equal(record.status, "failed");
      assert.match(record.last_error, /not connected/);
      assert.equal(net.calls.length, 0);
    } finally {
      net.restore();
    }
  });
});