import { createServerFn } from "@tanstack/react-start";
import { resolveSeasonalNote, SEASONAL_NOTE } from "@/features/intake/content";

// The landing page waits for this before it renders, so a slow Base44 response must not hold the hero back.
const TIMEOUT_MS = 1500;

/**
 * The seasonal greeting for the landing page, read on the server so the first paint is already
 * right: a disabled greeting never flashes. Public by design; it returns only the four seasonal
 * fields, never the rest of StudioSetting. Reads as the visitor (StudioSetting is publicly readable),
 * so no service role is needed. On error or timeout it returns the defaults in content.js.
 */
export const getSeasonalNote = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  let timer;
  try {
    const rows = await Promise.race([
      context.getBase44().entities.StudioSetting.list(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("StudioSetting read timed out")), TIMEOUT_MS);
      }),
    ]);
    return resolveSeasonalNote(rows?.[0]);
  } catch {
    return SEASONAL_NOTE;
  } finally {
    clearTimeout(timer);
  }
});
