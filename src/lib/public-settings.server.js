import { resolveSeasonalNote, SEASONAL_NOTE, GUIDELINE_DEFAULTS } from "@/features/intake/content";
import { resolveGuidelines } from "@/features/intake/qualification";

/*
 * StudioSetting holds private values (the studio notification address, the default owner's
 * email) and is readable by studio admins only (see base44/entities/StudioSetting.jsonc).
 * Public pages get settings only through here: an explicit allowlist, read on the server.
 * Add a field to PUBLIC_SETTINGS only if it is safe for any visitor to see.
 */
export const PUBLIC_SETTINGS = {
  intake_open: true,
  intake_closed_message: "",
  studio_phone: "",
};

// Public pages wait for this read, so a slow backend may delay them by at most this long.
export const PUBLIC_SETTINGS_TIMEOUT_MS = 1000;

/** Every value a visitor may receive. Nothing else in the record is ever copied out. */
export function toPublicSettings(row) {
  return {
    intake_open: typeof row?.intake_open === "boolean" ? row.intake_open : PUBLIC_SETTINGS.intake_open,
    intake_closed_message:
      typeof row?.intake_closed_message === "string" ? row.intake_closed_message : PUBLIC_SETTINGS.intake_closed_message,
    studio_phone: typeof row?.studio_phone === "string" ? row.studio_phone : PUBLIC_SETTINGS.studio_phone,
    seasonal: resolveSeasonalNote(row),
    // Production guidelines only — never the studio's margin, pricing or internal notes.
    guidelines: resolveGuidelines(row),
  };
}

export const DEFAULT_PUBLIC_SETTINGS = {
  ...PUBLIC_SETTINGS,
  seasonal: { ...SEASONAL_NOTE },
  guidelines: { ...GUIDELINE_DEFAULTS },
};

/**
 * Reads StudioSetting with the service-role client (visitors can no longer read it) and returns
 * only the allowlisted values. Never throws: on a Base44 error, or no answer within `timeoutMs`,
 * it returns the defaults — the intake stays open and the approved greeting shows.
 */
export async function loadPublicSettings(serviceRole, { timeoutMs = PUBLIC_SETTINGS_TIMEOUT_MS } = {}) {
  let timer;
  try {
    const rows = await Promise.race([
      serviceRole.entities.StudioSetting.list(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("StudioSetting read timed out")), timeoutMs);
      }),
    ]);
    return toPublicSettings(Array.isArray(rows) ? rows[0] : rows?.items?.[0]);
  } catch (error) {
    console.warn("[public_settings] using defaults:", error?.message ?? error);
    return { ...DEFAULT_PUBLIC_SETTINGS, seasonal: { ...DEFAULT_PUBLIC_SETTINGS.seasonal } };
  } finally {
    clearTimeout(timer);
  }
}