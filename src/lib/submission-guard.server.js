import { getRequest, setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { checkSubmissionLimit, clientAddress, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit.server";

/** Throws a 429 the form can show when this visitor has submitted too often. */
export async function guardSubmission(serviceRole, form) {
  let ip = null;
  try {
    ip = clientAddress(getRequest().headers);
  } catch {
    ip = null;
  }
  const result = await checkSubmissionLimit(serviceRole, { ip, form });
  if (!result.allowed) {
    setResponseStatus(429);
    setResponseHeader("Retry-After", String(result.retryAfterSeconds));
    throw Object.assign(new Error(RATE_LIMIT_MESSAGE), { status: 429 });
  }
}
