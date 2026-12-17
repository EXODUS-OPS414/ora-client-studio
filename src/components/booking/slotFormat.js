// Times are shown in the visitor's own timezone, with the studio's time alongside so nobody has to
// convert in their head.
export function visitorTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export const dayLabel = (iso, timeZone) =>
  new Date(iso).toLocaleDateString("en-US", { timeZone, weekday: "long", month: "short", day: "numeric" });

export const timeLabel = (iso, timeZone) =>
  new Date(iso).toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit" });

export function groupByDay(slots, timeZone) {
  const groups = [];
  for (const slot of slots) {
    const day = dayLabel(slot.start, timeZone);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.slots.push(slot);
    else groups.push({ day, slots: [slot] });
  }
  return groups;
}