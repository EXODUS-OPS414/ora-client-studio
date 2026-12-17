// Pure slot arithmetic for consultation booking: no network, no storage, so the studio's rules can
// be tested exactly. Times are instants (ISO UTC); the studio's opening hours are wall-clock times
// in its own timezone, converted here.
const DAY_MS = 86400000;

export function tzOffsetMs(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const read = (type) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(read("year"), read("month") - 1, read("day"), read("hour") % 24, read("minute"), read("second"));
  return asUtc - date.getTime();
}

// A calendar date (YYYY-MM-DD) and a wall-clock minute in `timeZone` as an instant.
export function zonedToUtc(day, minutes, timeZone) {
  const [year, month, date] = String(day).split("-").map(Number);
  const naive = Date.UTC(year, month - 1, date, Math.floor(minutes / 60), minutes % 60, 0);
  const firstGuess = naive - tzOffsetMs(new Date(naive), timeZone);
  const refined = naive - tzOffsetMs(new Date(firstGuess), timeZone);
  return new Date(refined);
}

export function localDay(instant, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(
    new Date(instant),
  );
  const read = (type) => parts.find((part) => part.type === type)?.value ?? "";
  return `${read("year")}-${read("month")}-${read("day")}`;
}

const asInterval = (item) => ({ start: new Date(item.start).getTime(), end: new Date(item.end).getTime() });

// Candidate appointments inside the studio's hours, with the notice period, the horizon, the
// buffer around anything already on the calendar, and the appointments already booked excluded.
export function buildSlots({ settings, now = Date.now(), busy = [], taken = [], limit = 40 }) {
  const durationMs = settings.duration * 60000;
  const bufferMs = settings.buffer * 60000;
  const earliest = now + settings.minNoticeHours * 3600000;
  const latest = now + settings.horizonDays * DAY_MS;
  const blocked = [...busy, ...taken]
    .map(asInterval)
    .filter((interval) => Number.isFinite(interval.start) && Number.isFinite(interval.end))
    .map((interval) => ({ start: interval.start - bufferMs, end: interval.end + bufferMs }));
  const slots = [];
  const seenDays = new Set();

  for (let offset = 0; offset <= settings.horizonDays + 1 && slots.length < limit; offset += 1) {
    const day = localDay(now + offset * DAY_MS, settings.timezone);
    if (seenDays.has(day)) continue;
    seenDays.add(day);
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    if (!settings.weekdays.includes(weekday)) continue;
    for (let minute = settings.dayStart; minute + settings.duration <= settings.dayEnd && slots.length < limit; minute += settings.duration + settings.buffer) {
      const start = zonedToUtc(day, minute, settings.timezone).getTime();
      const end = start + durationMs;
      if (start < earliest || start > latest) continue;
      if (blocked.some((interval) => start < interval.end && end > interval.start)) continue;
      slots.push({ start: new Date(start).toISOString(), end: new Date(end).toISOString(), day });
    }
  }
  return slots;
}

// Whether a requested instant is one the studio still offers, rechecked at the moment of booking.
export function slotIsOffered(slots, start) {
  const wanted = new Date(start).getTime();
  return slots.some((slot) => new Date(slot.start).getTime() === wanted);
}

export function inviteState(invite, now = Date.now()) {
  if (!invite) return "missing";
  if (invite.status === "revoked") return "revoked";
  const expiry = invite.expires_at ? new Date(invite.expires_at).getTime() : 0;
  if (expiry && expiry <= now) return "expired";
  if (invite.status === "used") return "used";
  return invite.status === "active" || !invite.status ? "active" : String(invite.status);
}

// The first hold written for an instant wins. Written after the record exists, so two simultaneous
// requests each see the other and exactly one keeps the slot.
export function holdWinner(holds = []) {
  const live = holds.filter((hold) => hold && hold.status === "held");
  if (!live.length) return null;
  return [...live].sort((a, b) => {
    const byDate = String(a.created_date ?? "").localeCompare(String(b.created_date ?? ""));
    return byDate !== 0 ? byDate : String(a.id).localeCompare(String(b.id));
  })[0];
}