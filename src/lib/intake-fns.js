import { createServerFn } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";
import { intakeSubmissionSchema } from "@/features/intake/schema";
import { resolveOrigin } from "@/lib/studio-core.server";
import { processLandingIntake } from "@/lib/intake.server";
import { guardSubmission } from "@/lib/submission-guard.server";
import { optionalUser } from "@/lib/auth-middleware";

/**
 * The / landing intake. Public by design (anyone may start a project), so it only ever
 * creates records — it never returns stored data beyond the new project's reference.
 */
export const submitLandingIntake = createServerFn({ method: "POST" })
  .middleware([optionalUser])
  .validator(intakeSubmissionSchema)
  .handler(async ({ data, context }) => {
    try {
      const sr = context.getBase44().asServiceRole;
      const { emailsHeld } = await guardSubmission(sr, "landing", { contact: data.contact });
      return await processLandingIntake(sr, data, {
        origin: resolveOrigin(data.origin),
        holdEmails: emailsHeld,
        user: context.user,
      });
    } catch (error) {
      if (error?.status) setResponseStatus(error.status);
      throw error;
    }
  });
