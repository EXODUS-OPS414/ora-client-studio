import { secrets } from "base44:runtime";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import {
  checkSubmissionLimit,
  clientAddress,
  CONTACT_LIMITS,
  GLOBAL_LIMITS,
  HASH_SECRET_NAME,
  normalizeContact,
  RATE_LIMIT_MESSAGE,
} from "@/lib/rate-limit.server";

/**
 * Throws a 429 the form can show when this submission would pass a limit: per visitor address,
 * per reply-to contact, or for all public submissions together (see rate-limit.server.js).
 *
 * Every guarded response carries `X-ORA-Throttle` so the limiter can be checked from outside
 * without logs: `counted`, `limited`, or `not-counted:<no_ip|error|timeout>`, then `; hmac` or
 * `; fallback-hash` for whether the hash secret is set, then the buckets that counted it
 * (`; buckets=ip,contact,global`) or refused it (`; limited-by=contact`). It never contains an
 * address, a contact or a key. TanStack Start rebuilds the response when a server function
 * throws, keeping the 429 status but dropping these headers, so a refusal arrives as HTTP 429
 * with RATE_LIMIT_MESSAGE and no X-ORA-Throttle or Retry-After.
 *
 * A request sent with `X-ORA-Diagnose: ip` also gets `X-ORA-Seen-Address`: the forwarding headers
 * of that same request as this server received them. It only tells callers about themselves (and
 * the proxies in front of the app); it is how the host's client-address handling is verified.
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
  if (headers?.get?.("x-ora-diagnose") === "ip") setResponseHeader("X-ORA-Seen-Address", seenAddress(headers));

  const result = await checkSubmissionLimit(serviceRole, {
    ip,
    contact: normalizeContact(contact),
    form,
    secret,
    contactLimits: CONTACT_LIMITS,
    globalLimits: GLOBAL_LIMITS,
  });
  const outcome = !result.allowed ? "limited" : result.reason === "counted" ? "counted" : `not-counted:${result.reason}`;
  const detail = !result.allowed ? `limited-by=${result.limitedBy.join(",")}` : `buckets=${(result.counted ?? []).join(",") || "none"}`;
  setResponseHeader("X-ORA-Throttle", `${outcome}; ${secret ? "hmac" : "fallback-hash"}; ${detail}`);
  if (!result.allowed) {
    setResponseStatus(429);
    setResponseHeader("Retry-After", String(result.retryAfterSeconds));
    throw Object.assign(new Error(RATE_LIMIT_MESSAGE), { status: 429 });
  }
}

function seenAddress(headers) {
  const value = (name) => (headers.get(name) || "-").replace(/[^\w.:,\s-]/g, "").slice(0, 120);
  return [
    `cf-connecting-ip=${value("cf-connecting-ip")}`,
    `x-forwarded-for=${value("x-forwarded-for")}`,
    `x-real-ip=${value("x-real-ip")}`,
    `true-client-ip=${value("true-client-ip")}`,
  ].join("; ");
}
