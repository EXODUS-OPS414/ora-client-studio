/*
 * Server-side limit on public form submissions (/ intake, /begin inquiry, /order), per visitor IP.
 *
 * Hosted Base44 Workers get no Cloudflare KV or rate-limit bindings, so attempts are recorded in
 * the admin-only SubmissionThrottle entity, written with the service role. Only a one-way hash of
 * the IP is stored. The IP comes from "cf-connecting-ip", which Cloudflare sets and a visitor
 * cannot forge (x-forwarded-for can be, so it is ignored).
 *
 * The limiter fails open: if the IP is missing or Base44 errors, the submission goes through and a
 * warning is logged — a broken limiter must never cost the studio a genuine lead.
 */
export const SUBMISSION_LIMITS = [
  { windowMs: 15 * 60 * 1000, max: 5 }, // 5 in any 15 minutes
  { windowMs: 24 * 60 * 60 * 1000, max: 20 }, // 20 in any 24 hours
];

export const RATE_LIMIT_MESSAGE =
  "We've received several requests from your connection in a short time. Please wait a few minutes and try again.";

const HASH_PEPPER = "ora-submission-throttle-v1";

export function clientAddress(headers) {
  const ip = headers?.get?.("cf-connecting-ip")?.trim();
  return ip || null;
}

export async function hashAddress(ip) {
  const bytes = new TextEncoder().encode(`${HASH_PEPPER}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

const longest = Math.max(...SUBMISSION_LIMITS.map((l) => l.windowMs));
const maxRecent = Math.max(...SUBMISSION_LIMITS.map((l) => l.max));

/**
 * Records this attempt, or returns { allowed: false, retryAfterSeconds } when a limit is reached.
 * Never throws.
 */
export async function checkSubmissionLimit(serviceRole, { ip, form, now = Date.now(), limits = SUBMISSION_LIMITS }) {
  if (!ip) {
    console.warn("[rate_limit] no cf-connecting-ip header; submission not limited");
    return { allowed: true, reason: "no_ip" };
  }
  try {
    const key = await hashAddress(ip);
    const recent = await serviceRole.entities.SubmissionThrottle.filter(
      { key },
      { sort: "-attempt_at", limit: maxRecent + 1 },
    );
    const times = (recent ?? [])
      .map((row) => Date.parse(row.attempt_at))
      .filter((t) => Number.isFinite(t) && now - t < longest);

    for (const { windowMs, max } of limits) {
      const inWindow = times.filter((t) => now - t < windowMs).sort((a, b) => a - b);
      if (inWindow.length >= max) {
        const retryAfterSeconds = Math.max(1, Math.ceil((inWindow[inWindow.length - max] + windowMs - now) / 1000));
        return { allowed: false, retryAfterSeconds };
      }
    }

    await serviceRole.entities.SubmissionThrottle.create({ key, form, attempt_at: new Date(now).toISOString() });
    return { allowed: true };
  } catch (error) {
    console.warn("[rate_limit] check failed; submission not limited:", error?.message ?? error);
    return { allowed: true, reason: "error" };
  }
}
