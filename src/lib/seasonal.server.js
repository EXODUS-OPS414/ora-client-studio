import { resolveSeasonalNote, SEASONAL_NOTE } from "@/features/intake/content";

// The landing page waits for this read, so a slow backend may delay the first paint by at most this long.
export const SEASONAL_TIMEOUT_MS = 1000;

/**
 * Reads the seasonal greeting from StudioSetting. Never throws: if Base44 errors, or doesn't answer
 * within `timeoutMs`, the landing page gets the defaults in content.js. Returns only the four
 * seasonal fields, never the rest of the studio's settings.
 */
export async function loadSeasonalNote(client, { timeoutMs = SEASONAL_TIMEOUT_MS } = {}) {
  let timer;
  try {
    const rows = await Promise.race([
      client.entities.StudioSetting.list(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("StudioSetting read timed out")), timeoutMs);
      }),
    ]);
    return resolveSeasonalNote(rows?.[0]);
  } catch (error) {
    console.warn("[seasonal_note] using defaults:", error?.message ?? error);
    return { ...SEASONAL_NOTE };
  } finally {
    clearTimeout(timer);
  }
}
