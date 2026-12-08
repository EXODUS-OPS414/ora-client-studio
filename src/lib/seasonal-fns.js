import { createServerFn } from "@tanstack/react-start";
import { loadSeasonalNote } from "@/lib/seasonal.server";

/**
 * The seasonal greeting for the landing page, read on the server so the first paint is already
 * right: a disabled greeting is never sent, so it never flashes. Public by design; it returns only
 * the four seasonal fields. Reads as the visitor (StudioSetting is publicly readable), so no
 * service role is needed. Falls back to the defaults on error or after 1 s.
 */
export const getSeasonalNote = createServerFn({ method: "GET" }).handler(({ context }) =>
  loadSeasonalNote(context.getBase44()),
);
