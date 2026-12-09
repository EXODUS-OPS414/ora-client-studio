/*
 * Server-side limits on public form submissions (/ intake, /begin inquiry, /order, the contact
 * dialog). Each attempt is counted in up to three buckets, and every bucket must have room:
 *   - ip:      the visitor's address, from "cf-connecting-ip", which Cloudflare sets and a visitor
 *              cannot forge (x-forwarded-for can be, so it is ignored);
 *   - contact: the email address or phone number the form will reply to, so nobody can use the
 *              forms to flood one person's inbox, whatever addresses they send from;
 *   - global:  every public submission together, a ceiling no single visitor reaches but a
 *              distributed flood does. It also covers a host that passes no visitor address.
 *
 * Hosted Base44 Workers get no Cloudflare KV or rate-limit bindings, so attempts are recorded in
 * the admin-only SubmissionThrottle entity, written with the service role.
 *
 * Privacy: addresses and contacts are stored only as keyed hashes, HMAC-SHA-256 with the app
 * secret SUBMISSION_HASH_SECRET, so nobody can turn a stored key back into an address by trying
 * every IPv4 address. Until the secret is set, a fixed public pepper is used, which only hides the
 * value from a casual reader of the table. The global bucket stores the literal key "global".
 *
 * Concurrency: each attempt is recorded first and then ranked among the recorded attempts (oldest
 * first), so simultaneous submissions cannot all slip through on the same count. A refused attempt
 * removes all of its records, so waiting the stated time is always enough.
 *
 * The limiter fails open: a Base44 error or a slow Base44 (over LIMIT_TIMEOUT_MS) lets the
 * submission through with a warning. A broken limiter must never cost the studio a genuine lead.
 */
export const SUBMISSION_LIMITS = [
  { windowMs: 15 * 60 * 1000, max: 5 }, // 5 in any 15 minutes
  { windowMs: 24 * 60 * 60 * 1000, max: 20 }, // 20 in any 24 hours
];

// Per contact (email address or phone number): 3 in any 15 minutes, 6 in any 24 hours.
export const CONTACT_LIMITS = [
  { windowMs: 15 * 60 * 1000, max: 3 },
  { windowMs: 24 * 60 * 60 * 1000, max: 6 },
];

// All public submissions together: 50 in any hour. Far above the studio's real traffic.
export const GLOBAL_LIMITS = [{ windowMs: 60 * 60 * 1000, max: 50 }];

export const RATE_LIMIT_MESSAGE =
  "We've received several requests from your connection in a short time. Please wait a few minutes and try again.";

export const HASH_SECRET_NAME = "SUBMISSION_HASH_SECRET";
export const LIMIT_TIMEOUT_MS = 2500;
const FALLBACK_PEPPER = "ora-submission-throttle-v1";
// Recent attempts read per bucket: enough to rank this one even in a burst well past its limits.
const fetchSize = (limits) => Math.max(...limits.map((l) => l.max)) * 3;

export function clientAddress(headers) {
  const ip = headers?.get?.("cf-connecting-ip")?.trim();
  return ip || null;
}

/** The value the contact bucket keys on: a lower-cased email, or a phone number's digits. */
export function normalizeContact(value) {
  const text = String(value ?? "").trim().toLowerCase();
  if (!text) return "";
  if (text.includes("@")) return text;
  const digits = text.replace(/\D/g, "");
  return digits.length >= 7 ? digits : "";
}

const hex = (buffer) => Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");

/** The stored key for a value: HMAC-SHA-256 with the secret, or the fallback hash without one. */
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

async function rankAttempt(table, { key, form, now, limits }) {
  const mine = await table.create({ key, form, attempt_at: new Date(now).toISOString() });
  if (!mine?.id) throw new Error("attempt was not recorded");
  // With an options object the SDK returns one page, { items, has_more, next_cursor }.
  const page = await table.filter({ key }, { sort: "-attempt_at", limit: fetchSize(limits) });
  const recent = Array.isArray(page) ? page : page?.items;
  if (!Array.isArray(recent)) throw new Error("unexpected filter result");
  const me = recent.find((row) => row.id === mine.id) ?? mine;
  const myTime = Number.isFinite(timeOf(me)) ? timeOf(me) : now;

  // Attempts recorded before this one, oldest first.
  const earlier = recent
    .filter((row) => row.id !== me.id && Number.isFinite(timeOf(row)) && byArrival(row, me) < 0)
    .sort(byArrival);

  for (const { windowMs, max } of limits) {
    const inWindow = earlier.filter((row) => myTime - timeOf(row) < windowMs);
    if (inWindow.length >= max) {
      const frees = timeOf(inWindow[inWindow.length - max]) + windowMs;
      return { allowed: false, id: mine.id, retryAfterSeconds: Math.max(1, Math.ceil((frees - myTime) / 1000)) };
    }
  }
  return { allowed: true, id: mine.id };
}

async function rankAll(serviceRole, { ip, contact, form, secret, now, limits, contactLimits, globalLimits }) {
  const table = serviceRole.entities.SubmissionThrottle;
  const buckets = [];
  if (ip) buckets.push({ name: "ip", key: await hashAddress(ip, secret), limits });
  if (contact && contactLimits) {
    buckets.push({ name: "contact", key: await hashAddress(`contact:${contact}`, secret), limits: contactLimits });
  }
  if (globalLimits) buckets.push({ name: "global", key: "global", limits: globalLimits });

  const results = await Promise.all(buckets.map((bucket) => rankAttempt(table, { ...bucket, form, now })));
  const refused = results.filter((r) => !r.allowed);
  if (refused.length) {
    // Not counted anywhere: the attempt's records in every bucket are removed.
    await Promise.all(results.map((r) => table.delete(r.id).catch(() => {})));
    return {
      allowed: false,
      retryAfterSeconds: Math.max(...refused.map((r) => r.retryAfterSeconds)),
      limitedBy: buckets.filter((_, i) => !results[i].allowed).map((b) => b.name),
    };
  }
  return { allowed: true, reason: ip ? "counted" : "no_ip", counted: buckets.map((b) => b.name) };
}

/**
 * Records this attempt, or returns { allowed: false, retryAfterSeconds, limitedBy } when a limit is
 * reached. Never throws. `reason` on an allowed attempt: counted, or why the IP bucket was not
 * used (no_ip), or why nothing was counted (error, timeout). `counted` lists the buckets used.
 * The contact and global buckets apply only when contactLimits / globalLimits are given.
 */
export async function checkSubmissionLimit(
  serviceRole,
  {
    ip,
    contact = "",
    form,
    secret,
    now = Date.now(),
    limits = SUBMISSION_LIMITS,
    contactLimits = null,
    globalLimits = null,
    timeoutMs = LIMIT_TIMEOUT_MS,
  },
) {
  if (!ip) console.warn("[rate_limit] no cf-connecting-ip header; not limited per visitor address");
  if (!ip && !(contact && contactLimits) && !globalLimits) return { allowed: true, reason: "no_ip" };
  if (!secret) console.warn(`[rate_limit] ${HASH_SECRET_NAME} is not set; using the fallback hash`);
  let timer;
  try {
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve({ allowed: true, reason: "timeout" }), timeoutMs);
    });
    const result = await Promise.race([
      rankAll(serviceRole, { ip, contact, form, secret, now, limits, contactLimits, globalLimits }),
      timeout,
    ]);
    if (result.reason === "timeout") console.warn(`[rate_limit] Base44 took over ${timeoutMs} ms; submission not limited`);
    return result;
  } catch (error) {
    console.warn("[rate_limit] check failed; submission not limited:", error?.message ?? error);
    return { allowed: true, reason: "error" };
  } finally {
    clearTimeout(timer);
  }
}
