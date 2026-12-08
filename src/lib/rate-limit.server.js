/*
 * Server-side limit on public form submissions (/ intake, /begin inquiry, /order), per visitor IP.
 *
 * Hosted Base44 Workers get no Cloudflare KV or rate-limit bindings, so attempts are recorded in
 * the admin-only SubmissionThrottle entity, written with the service role. The IP comes from
 * "cf-connecting-ip", which Cloudflare sets and a visitor cannot forge (x-forwarded-for can be, so
 * it is ignored).
 *
 * Privacy: only a keyed hash of the IP is stored, HMAC-SHA-256 with the app secret
 * SUBMISSION_HASH_SECRET. Without the secret, nobody can turn a stored key back into an address by
 * trying every IPv4 address. Until the secret is set, a fixed public pepper is used, which only
 * hides the address from a casual reader of the table.
 *
 * Concurrency: each attempt is recorded first and then ranked among the recorded attempts (oldest
 * first), so simultaneous submissions cannot all slip through on the same count. A refused attempt
 * removes its own record, so waiting the stated time is always enough.
 *
 * The limiter fails open: no IP, a Base44 error or a slow Base44 (over LIMIT_TIMEOUT_MS) lets the
 * submission through with a warning. A broken limiter must never cost the studio a genuine lead.
 */
export const SUBMISSION_LIMITS = [
  { windowMs: 15 * 60 * 1000, max: 5 }, // 5 in any 15 minutes
  { windowMs: 24 * 60 * 60 * 1000, max: 20 }, // 20 in any 24 hours
];

export const RATE_LIMIT_MESSAGE =
  "We've received several requests from your connection in a short time. Please wait a few minutes and try again.";

export const HASH_SECRET_NAME = "SUBMISSION_HASH_SECRET";
export const LIMIT_TIMEOUT_MS = 2500;
const FALLBACK_PEPPER = "ora-submission-throttle-v1";
// Enough recent attempts to rank this one even in a burst well past the daily limit.
const RECENT_FETCH = 60;

export function clientAddress(headers) {
  const ip = headers?.get?.("cf-connecting-ip")?.trim();
  return ip || null;
}

const hex = (buffer) => Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");

/** The stored key for an IP: HMAC-SHA-256 with the secret, or the fallback hash without one. */
export async function hashAddress(ip, secret) {
  const encoder = new TextEncoder();
  if (secret) {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
      "sign",
    ]);
    return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(ip)));
  }
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(`${FALLBACK_PEPPER}:${ip}`)));
}

const timeOf = (row) => Date.parse(row?.created_date ?? row?.attempt_at);

// Oldest first; records created in the same millisecond are ordered by id, the same way everywhere.
const byArrival = (a, b) => timeOf(a) - timeOf(b) || String(a.id).localeCompare(String(b.id));

async function rankAttempt(serviceRole, { ip, form, secret, now, limits }) {
  const table = serviceRole.entities.SubmissionThrottle;
  const key = await hashAddress(ip, secret);
  const mine = await table.create({ key, form, attempt_at: new Date(now).toISOString() });
  if (!mine?.id) throw new Error("attempt was not recorded");
  const recent = (await table.filter({ key }, { sort: "-attempt_at", limit: RECENT_FETCH })) ?? [];
  const me = recent.find((row) => row.id === mine.id) ?? mine;
  const myTime = Number.isFinite(timeOf(me)) ? timeOf(me) : now;

  // Attempts recorded before this one, oldest first.
  const earlier = recent
    .filter((row) => row.id !== me.id && Number.isFinite(timeOf(row)) && byArrival(row, me) < 0)
    .sort(byArrival);

  for (const { windowMs, max } of limits) {
    const inWindow = earlier.filter((row) => myTime - timeOf(row) < windowMs);
    if (inWindow.length >= max) {
      await table.delete(mine.id).catch(() => {});
      const frees = timeOf(inWindow[inWindow.length - max]) + windowMs;
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((frees - myTime) / 1000)) };
    }
  }
  return { allowed: true, reason: "counted" };
}

/**
 * Records this attempt, or returns { allowed: false, retryAfterSeconds } when a limit is reached.
 * Never throws. `reason` says why an allowed attempt was not counted: no_ip, error or timeout.
 */
export async function checkSubmissionLimit(
  serviceRole,
  { ip, form, secret, now = Date.now(), limits = SUBMISSION_LIMITS, timeoutMs = LIMIT_TIMEOUT_MS },
) {
  if (!ip) {
    console.warn("[rate_limit] no cf-connecting-ip header; submission not limited");
    return { allowed: true, reason: "no_ip" };
  }
  if (!secret) console.warn(`[rate_limit] ${HASH_SECRET_NAME} is not set; using the fallback hash`);
  let timer;
  try {
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve({ allowed: true, reason: "timeout" }), timeoutMs);
    });
    const result = await Promise.race([rankAttempt(serviceRole, { ip, form, secret, now, limits }), timeout]);
    if (result.reason === "timeout") console.warn(`[rate_limit] Base44 took over ${timeoutMs} ms; submission not limited`);
    return result;
  } catch (error) {
    console.warn("[rate_limit] check failed; submission not limited:", error?.message ?? error);
    return { allowed: true, reason: "error" };
  } finally {
    clearTimeout(timer);
  }
}
