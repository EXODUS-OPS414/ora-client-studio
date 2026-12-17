// Consultation booking configuration. These values are draft defaults: nothing here invites a
// customer on its own, and the studio confirms its real availability in Studio settings before a
// booking link is created.
export const CONSULTATION_DEFAULTS = {
  consultation_enabled: false,
  consultation_duration_minutes: 30,
  consultation_buffer_minutes: 15,
  consultation_min_notice_hours: 24,
  consultation_horizon_days: 21,
  consultation_weekdays: [1, 2, 3, 4, 5],
  consultation_day_start: "09:00",
  consultation_day_end: "17:00",
  consultation_timezone: "America/New_York",
  consultation_invite_expiry_days: 14,
};

export const WEEKDAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function parseClock(value, fallbackMinutes = 540) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value ?? "").trim());
  if (!match) return fallbackMinutes;
  const hours = Math.min(23, Math.max(0, Number(match[1])));
  const minutes = Math.min(59, Math.max(0, Number(match[2])));
  return hours * 60 + minutes;
}

const clampInt = (value, min, max, fallback) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
};

// One shape for the server and the settings screen, so a half-filled record never breaks booking.
export function normalizeConsultationSettings(settings = {}) {
  const weekdays = Array.isArray(settings.consultation_weekdays)
    ? [...new Set(settings.consultation_weekdays.map(Number).filter((day) => day >= 0 && day <= 6))].sort()
    : [];
  const dayStart = parseClock(settings.consultation_day_start, 540);
  const dayEnd = parseClock(settings.consultation_day_end, 1020);
  return {
    enabled: settings.consultation_enabled === true,
    duration: clampInt(settings.consultation_duration_minutes, 10, 240, 30),
    buffer: clampInt(settings.consultation_buffer_minutes, 0, 120, 15),
    minNoticeHours: clampInt(settings.consultation_min_notice_hours, 0, 336, 24),
    horizonDays: clampInt(settings.consultation_horizon_days, 1, 90, 21),
    weekdays: weekdays.length ? weekdays : CONSULTATION_DEFAULTS.consultation_weekdays,
    dayStart: Math.min(dayStart, dayEnd - 30),
    dayEnd: Math.max(dayEnd, dayStart + 30),
    timezone:
      typeof settings.consultation_timezone === "string" && settings.consultation_timezone
        ? settings.consultation_timezone
        : CONSULTATION_DEFAULTS.consultation_timezone,
    inviteExpiryDays: clampInt(settings.consultation_invite_expiry_days, 1, 60, 14),
  };
}