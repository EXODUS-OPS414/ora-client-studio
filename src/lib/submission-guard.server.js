import { secrets } from "base44:runtime";
import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { checkSubmissionLimit, clientAddress, HASH_SECRET_NAME, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit.server";

/**
 * Throws a 429 the form can show when this visitor has submitted too often.
 *
 * Every guarded response carries `X-ORA-Throttle` so the limiter can be checked from outside
 * without logs: `counted`, `limited`, or `not-counted:<no_ip|error|timeout>`, then `; hmac` or
 * `; fallback-hash` for whether the hash secret is set. It never contains the address or the key.
 */
export async function guardSubmission(serviceRole, form) {
  let ip = null;
  try {
    ip = clientAddress(getRequest().headers);
  } catch {
    ip = null;
  }
  let secret;
  try {
    secret = secrets.get(HASH_SECRET_NAME);
  } catch {
    secret = undefined;
  }
  const result = await checkSubmissionLimit(serviceRole, { ip, form, secret });
  const outcome = !result.allowed ? "limited" : result.reason === "counted" ? "counted" : `not-counted:${result.reason}`;
  setResponseHeader("X-ORA-Throttle", `${outcome}; ${secret ? "hmac" : "fallback-hash"}`);
  if (!result.allowed) {
    setResponseStatus(429);
    setResponseHeader("Retry-After", String(result.retryAfterSeconds));
    throw Object.assign(new Error(RATE_LIMIT_MESSAGE), { status: 429 });
  }
}
