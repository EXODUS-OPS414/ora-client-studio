import { secrets } from "base44:runtime";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import {
  checkSubmissionLimit,
  clientAddress,
  CONTACT_LIMITS,
  GLOBAL_LIMITS,
  HASH_SECRET_NAME,
  normalizeContact,
  rateLimitMessage,
} from "@/lib/rate-limit.server";

/**
 * Checks a public submission against the limits in rate-limit.server.js. Throws a 429 the form
 * shows as its error (with the actual wait) when the visitor's address or the reply-to contact is
 * over its limit. Otherwise returns { emailsHeld }: true when all public submissions together are
 * past the hourly ceiling, so the caller saves the submission but sends no email.
 *
 * Accepted responses carry `X-ORA-Throttle` so the limiter can be checked from outside without
 * logs: `counted` or `not-counted:<no_ip|error|timeout>`, then `; hmac` or `; fallback-hash` for
 * whether the hash secret is set, then the buckets that counted it (`; buckets=ip,contact,global`)
 * and `; emails-held` past the ceiling. It never contains an address, a contact or a key.
 *
 * A refusal arrives as HTTP 429 with only the message: TanStack Start rebuilds an error response
 * from the status alone, dropping custom headers such as Retry-After, and a thrown Response would
 * reach the form as a success instead of an error. Refusals are logged with their reason.
 */
export async function guardSubmission(serviceRole, form, { contact = "" } = {}) {
  let headers = null;
  try {
    headers = getRequest().headers;
  } catch {
    headers = null;
  }
  const ip = clientAddress(headers);
  let secret;
  try {
    secret = secrets.get(HASH_SECRET_NAME);
  } catch {
    secret = undefined;
  }

  const result = await checkSubmissionLimit(serviceRole, {
    ip,
    contact: normalizeContact(contact),
    form,
    secret,
    contactLimits: CONTACT_LIMITS,
    globalLimits: GLOBAL_LIMITS,
  });
  if (!result.allowed) {
    console.warn(`[rate_limit] refused ${form} (limited-by=${result.limitedBy.join(",")}); retry in ${result.retryAfterSeconds} s`);
    setResponseStatus(429);
    throw Object.assign(new Error(rateLimitMessage(result.retryAfterSeconds)), { status: 429 });
  }
  if (result.emailsHeld) console.warn(`[rate_limit] hourly ceiling passed; ${form} saved, emails held`);

  const outcome = result.reason === "counted" ? "counted" : `not-counted:${result.reason}`;
  const detail = `buckets=${(result.counted ?? []).join(",") || "none"}${result.emailsHeld ? "; emails-held" : ""}`;
  setResponseHeader("X-ORA-Throttle", `${outcome}; ${secret ? "hmac" : "fallback-hash"}; ${detail}`);
  return { emailsHeld: Boolean(result.emailsHeld) };
}
