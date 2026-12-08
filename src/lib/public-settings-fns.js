import { createServerFn } from "@tanstack/react-start";
import { loadPublicSettings } from "@/lib/public-settings.server";

/**
 * The studio settings a visitor may see: whether the intake is open, its closed message, and the
 * seasonal greeting. Public by design. It reads with the service role because StudioSetting is
 * admin-only, and returns only the allowlist in public-settings.server.js — never the studio or
 * owner email addresses.
 */
export const getPublicSettings = createServerFn({ method: "GET" }).handler(({ context }) =>
  loadPublicSettings(context.getBase44().asServiceRole),
);
