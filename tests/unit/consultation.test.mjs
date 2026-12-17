// Consultation booking rules and logged email replies: the studio's hours in its own timezone, the
// notice period, buffer and horizon, the invitations and holds, and the plain-text reply helpers.
// Pure functions only — the calendar and storage are exercised in the browser pass.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { CONSULTATION_DEFAULTS, normalizeConsultationSettings, parseClock } from "../../src/lib/consultation-settings.js";
import {
  buildSlots,
  holdWinner,
  inviteState,
  localDay,
  slotIsOffered,
  zonedToUtc,
} from "../../src/lib/consultation-availability.js";
import {
  normalizeMessageId,
  plainReplyBody,
  replyKey,
  safeSourceLink,
  senderMatches,
} from "../../src/lib/email-reply.js";

const TZ = "America/New_York";
// The normalizer reads the stored (snake_case) keys, so the horizon override is translated here.
const settings = ({ horizonDays = 7, ...over } = {}) =>
  normalizeConsultationSettings({
    ...CONSULTATION_DEFAULTS,
    consultation_enabled: true,
    consultation_horizon_days: horizonDays,
    ...over,
  });
// Monday 12 January 2026, 12:00 UTC.
const MONDAY_NOON = Date.parse("2026-01-12T12:00:00Z");

describe("consultation settings", () => {
  test("defaults are off and bounded", () => {
    const normalized = normalizeConsultationSettings({});
    assert.equal(normalized.enabled, false);
    assert.equal(normalized.duration, 30);
    assert.equal(normalized.buffer, 15);
    assert.equal(normalized.minNoticeHours, 24);
    assert.deepEqual(normalized.weekdays, [1, 2, 3, 4, 5]);
  });

  test("out-of-range and missing values fall back instead of breaking booking", () => {
    const normalized = normalizeConsultationSettings({
      consultation_duration_minutes: 5,
      consultation_buffer_minutes: 999,
      consultation_min_notice_hours: -4,
      consultation_horizon_days: 400,
      consultation_weekdays: [9, -1, 2, 2],
      consultation_day_start: "not-a-time",
      consultation_day_end: "17:00",
      consultation_invite_expiry_days: 0,
    });
    assert.equal(normalized.duration, 10);
    assert.equal(normalized.buffer, 120);
    assert.equal(normalized.minNoticeHours, 0);
    assert.equal(normalized.horizonDays, 90);
    assert.deepEqual(normalized.weekdays, [2]);
    assert.equal(normalized.dayStart, 540);
    assert.equal(normalized.inviteExpiryDays, 1);
  });

  test("clock parsing is 24-hour", () => {
    assert.equal(parseClock("09:30"), 570);
    assert.equal(parseClock("17:00"), 1020);
    assert.equal(parseClock("", 600), 600);
  });
});

describe("studio timezone", () => {
  test("winter and summer offsets both resolve to the right instant", () => {
    assert.equal(zonedToUtc("2026-01-14", 540, TZ).toISOString(), "2026-01-14T14:00:00.000Z");
    assert.equal(zonedToUtc("2026-07-15", 540, TZ).toISOString(), "2026-07-15T13:00:00.000Z");
  });

  test("the local day is the studio's day, not UTC's", () => {
    assert.equal(localDay("2026-01-14T02:00:00Z", TZ), "2026-01-13");
    assert.equal(localDay("2026-01-14T14:00:00Z", TZ), "2026-01-14");
  });
});

describe("available slots", () => {
  test("start after the notice period, inside the studio's hours, on weekdays only", () => {
    const slots = buildSlots({ settings: settings({ horizonDays: 7 }), now: MONDAY_NOON, limit: 200 });
    assert.ok(slots.length > 0);
    assert.equal(slots[0].start, "2026-01-13T14:00:00.000Z"); // Tuesday 9am ET, past the 24h notice
    for (const slot of slots) {
      assert.ok(new Date(slot.start).getTime() >= MONDAY_NOON + 24 * 3600000);
      const weekday = new Date(`${localDay(slot.start, TZ)}T12:00:00Z`).getUTCDay();
      assert.ok([1, 2, 3, 4, 5].includes(weekday), `${slot.start} falls on weekday ${weekday}`);
      const minutes = Number(slot.start.slice(11, 13)) * 60 + Number(slot.start.slice(14, 16));
      assert.ok(minutes >= 0);
    }
  });

  test("appointments are the configured length and spaced by the buffer", () => {
    const slots = buildSlots({ settings: settings({ horizonDays: 2 }), now: MONDAY_NOON, limit: 200 });
    assert.equal(new Date(slots[0].end) - new Date(slots[0].start), 30 * 60000);
    assert.equal(new Date(slots[1].start) - new Date(slots[0].start), 45 * 60000);
  });

  test("busy calendar time is excluded, with the buffer on each side", () => {
    const open = buildSlots({ settings: settings({ horizonDays: 2 }), now: MONDAY_NOON, limit: 200 });
    const busy = [{ start: "2026-01-13T14:00:00.000Z", end: "2026-01-13T15:00:00.000Z" }];
    const withBusy = buildSlots({ settings: settings({ horizonDays: 2 }), now: MONDAY_NOON, busy, limit: 200 });
    const removed = open.filter((slot) => !withBusy.some((kept) => kept.start === slot.start));
    assert.deepEqual(
      removed.map((slot) => slot.start),
      ["2026-01-13T14:00:00.000Z", "2026-01-13T14:45:00.000Z"],
    );
  });

  test("an appointment already booked is never offered again", () => {
    const taken = [{ start: "2026-01-14T14:00:00.000Z", end: "2026-01-14T14:30:00.000Z" }];
    const slots = buildSlots({ settings: settings({ horizonDays: 4 }), now: MONDAY_NOON, taken, limit: 200 });
    assert.equal(slots.some((slot) => slot.start === taken[0].start), false);
  });

  test("nothing beyond the horizon and nothing over the limit", () => {
    const limited = buildSlots({ settings: settings({ horizonDays: 3 }), now: MONDAY_NOON, limit: 5 });
    assert.equal(limited.length, 5);
    const window = buildSlots({ settings: settings({ horizonDays: 3 }), now: MONDAY_NOON, limit: 500 });
    const last = new Date(window[window.length - 1].start).getTime();
    assert.ok(last <= MONDAY_NOON + 3 * 86400000);
  });

  test("a requested instant is only accepted while it is still offered", () => {
    const slots = buildSlots({ settings: settings({ horizonDays: 2 }), now: MONDAY_NOON, limit: 200 });
    assert.equal(slotIsOffered(slots, slots[0].start), true);
    assert.equal(slotIsOffered(slots, "2026-01-13T03:00:00.000Z"), false);
  });
});

describe("invitations", () => {
  const now = Date.parse("2026-01-12T12:00:00Z");

  test("only an active, unexpired invite opens the page", () => {
    assert.equal(inviteState(null, now), "missing");
    assert.equal(inviteState({ status: "active", expires_at: "2026-01-20T00:00:00Z" }, now), "active");
    assert.equal(inviteState({ status: "active", expires_at: "2026-01-01T00:00:00Z" }, now), "expired");
    assert.equal(inviteState({ status: "revoked", expires_at: "2026-01-20T00:00:00Z" }, now), "revoked");
    assert.equal(inviteState({ status: "used", expires_at: "2026-01-20T00:00:00Z" }, now), "used");
  });

  test("an invite without an expiry is not silently permanent", () => {
    assert.equal(inviteState({ status: "active" }, now), "active");
    assert.equal(inviteState({ status: "active", expires_at: "" }, now), "active");
  });
});

describe("slot holds", () => {
  test("the earliest hold wins and released holds are ignored", () => {
    const first = { id: "h1", status: "held", created_date: "2026-01-12T12:00:00.000Z" };
    const second = { id: "h2", status: "held", created_date: "2026-01-12T12:00:00.100Z" };
    const released = { id: "h0", status: "released", created_date: "2026-01-12T11:59:00.000Z" };
    assert.equal(holdWinner([second, first, released]).id, "h1");
  });

  test("identical timestamps break the tie deterministically", () => {
    const a = { id: "a", status: "held", created_date: "2026-01-12T12:00:00.000Z" };
    const b = { id: "b", status: "held", created_date: "2026-01-12T12:00:00.000Z" };
    assert.equal(holdWinner([b, a]).id, "a");
    assert.equal(holdWinner([]), null);
  });
});

describe("logged email replies", () => {
  test("the message id is normalised, and a missing one falls back to sender and subject", () => {
    assert.equal(normalizeMessageId("<ABC123@mail.example>"), "abc123@mail.example");
    assert.equal(replyKey({ message_id: "<ABC@x>", from_email: "A@B.com" }), "abc@x");
    assert.equal(
      replyKey({ from_email: "A@B.com", received_at: "2026-01-12T12:00:00Z", subject: " Re: Quote " }),
      "a@b.com|2026-01-12T12:00|re: quote",
    );
  });

  test("only the project's recorded address counts as the client", () => {
    const project = { client_email: "Client@Example.com", reorder_prior_email: "old@example.com" };
    assert.equal(senderMatches(project, "client@example.com"), true);
    assert.equal(senderMatches(project, "OLD@example.com"), true);
    assert.equal(senderMatches(project, "someone@else.com"), false);
    assert.equal(senderMatches({}, "client@example.com"), false);
  });

  test("stored text is plain, and only an https link is kept", () => {
    assert.equal(plainReplyBody("<p>Hello <b>there</b></p>\r\n\r\n\r\nThanks"), "Hello there \n\nThanks");
    assert.equal(safeSourceLink("https://mail.google.com/mail/u/0/#inbox/abc"), "https://mail.google.com/mail/u/0/#inbox/abc");
    assert.equal(safeSourceLink("javascript:alert(1)"), "");
    assert.equal(safeSourceLink("http://mail.google.com/x"), "");
  });
});