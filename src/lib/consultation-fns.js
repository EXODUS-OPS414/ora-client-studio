// Consultation booking server functions: the studio's availability view and invite links, plus the
// public, token-scoped booking page. The public functions never take a project id — the token is
// the only way in, and it reaches exactly one project.
//
// Booking is a REQUEST, not a confirmation. The database offers no atomic reservation, so a race
// between two links cannot be settled by writing first: the client asks for a time, the studio
// confirms it, and only that confirmation writes the calendar event. Until then nothing is promised.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { setResponseStatus } from "@tanstack/react-start/server";
import { requireUser } from "@/lib/auth-middleware";
import { slotIsOffered } from "@/lib/consultation-availability";
import {
  availableSlots,
  consultationSettings,
  createInvite,
  deleteCalendarEvent,
  findInvite,
  overlappingConsultation,
  releaseHoldsFor,
  reserveSlot,
  revokeInvite,
  touchInvite,
  writeCalendarEvent,
} from "@/lib/consultation-booking.server";
import { trustedOrigin } from "@/lib/studio-core.server";

const CLOSED_STATUSES = ["completed", "cancelled"];
const tokenField = z.string().trim().min(32).max(64);
const startField = z.string().trim().min(10).max(40);
const timezoneField = z.string().trim().max(64).optional();

const deny = (message = "Studio access required") => {
  setResponseStatus(403);
  throw Object.assign(new Error(message), { status: 403 });
};
const isAdmin = (user) => user?.role === "admin";
const lower = (value) => String(value ?? "").trim().toLowerCase();

async function recordEvent(sr, { project, consultation, type, summary, clientSummary, actorName, actorRole = "client" }) {
  await sr.entities.ProjectEvent.create({
    project_id: project.id,
    project_code: project.project_code,
    type,
    summary,
    client_summary: clientSummary,
    visible_to_client: true,
    actor_role: actorRole,
    actor_name: actorName || project.client_name || "Client",
    subject_type: "Consultation",
    subject_id: consultation.id,
    occurred_at: new Date().toISOString(),
  });
}

// Everything the public page needs, and nothing else: no email, no name, no prices, no other
// project. A token that is not this database's active invite resolves to no project at all.
async function bookingContext(sr, token) {
  const { invite, state } = await findInvite(sr, token);
  if (state !== "active") return { state };
  const project = await sr.entities.Project.get(invite.project_id).catch(() => null);
  if (!project) return { state: "missing" };
  if (project.archived_at || CLOSED_STATUSES.includes(project.status)) return { state: "closed" };
  const settings = await consultationSettings(sr);
  const page = await sr.entities.Consultation.filter(
    { project_id: project.id, status: { $in: ["required", "proposed", "scheduled"] } },
    { limit: 5 },
  );
  const open = page.items ?? [];
  const scheduled = open.find((item) => item.status === "scheduled" && item.scheduled_start) ?? null;
  // A requested time the client asked for through a link, still awaiting the studio's decision.
  const requested =
    open.find((item) => item.status === "proposed" && item.scheduled_start && item.booked_via === "booking_link") ?? null;
  return {
    state: "active",
    invite,
    project,
    settings,
    consultation: open.find((item) => item.status !== "scheduled") ?? null,
    scheduled,
    requested: scheduled ? null : requested,
  };
}

/* ------------------------------------------------------------------ */
/* Studio                                                              */
/* ------------------------------------------------------------------ */

export const getConsultationAvailability = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ project_id: z.string().min(3).max(60).optional() }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny();
    const sr = context.getBase44().asServiceRole;
    const settings = await consultationSettings(sr);
    const availability = settings.enabled
      ? await availableSlots(sr, { settings, limit: 24 })
      : { slots: [], available: false, source: "off", warning: "" };
    const invites = data.project_id
      ? ((await sr.entities.ConsultationInvite.filter({ project_id: data.project_id }, { sort: "-created_date", limit: 10 })).items ?? [])
      : [];
    return {
      enabled: settings.enabled,
      settings,
      slots: availability.slots,
      available: availability.available,
      source: availability.source,
      warning: availability.warning,
      invites: invites.map((invite) => ({
        id: invite.id,
        status: invite.status,
        expires_at: invite.expires_at,
        booking_count: invite.booking_count ?? 0,
        last_used_at: invite.last_used_at ?? "",
        token: invite.token,
      })),
    };
  });

export const createBookingLink = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ project_id: z.string().min(3).max(60), origin: z.string().max(200).optional() }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny();
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.project_id);
    const invite = await createInvite(sr, { project, actor: context.user.email || "" });
    const origin = trustedOrigin(data.origin) || "";
    return {
      invite: { id: invite.id, status: invite.status, expires_at: invite.expires_at, token: invite.token },
      path: `/book/${invite.token}`,
      url: origin ? `${origin}/book/${invite.token}` : "",
    };
  });

export const revokeBookingLink = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(3).max(60) }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny();
    const sr = context.getBase44().asServiceRole;
    const invite = await sr.entities.ConsultationInvite.get(data.id);
    const updated = await revokeInvite(sr, invite);
    return { invite: { id: updated.id, status: updated.status } };
  });

// The studio's retry after a calendar failure. It patches the existing event when one exists, so a
// retry never leaves a second event behind.
export const retryConsultationCalendar = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ consultation_id: z.string().min(3).max(60) }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny();
    const sr = context.getBase44().asServiceRole;
    const consultation = await sr.entities.Consultation.get(data.consultation_id);
    const project = await sr.entities.Project.get(consultation.project_id);
    if (consultation.status === "cancelled") {
      const cancelled = await deleteCalendarEvent(sr, consultation);
      return { calendar: { calendar_status: cancelled.calendar_status ?? "cancelled", calendar_error: cancelled.calendar_error ?? "" } };
    }
    const written = await writeCalendarEvent(sr, consultation, project);
    return { calendar: { calendar_status: written.calendar_status, calendar_error: written.calendar_error, calendar_link: written.calendar_link ?? "", meet_link: written.meet_link ?? "" } };
  });

// The studio's decision on a requested time. This is the only path that creates the appointment and
// the calendar invitation, so a request that lost a race is simply never confirmed: the studio sees
// the clash and declines it instead of two appointments existing for one instant.
export const confirmConsultationRequest = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ consultation_id: z.string().min(3).max(60) }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny();
    const sr = context.getBase44().asServiceRole;
    const consultation = await sr.entities.Consultation.get(data.consultation_id);
    if (consultation.status === "scheduled") return { ok: true, already: true };
    if (!["required", "proposed"].includes(consultation.status) || !consultation.scheduled_start) {
      setResponseStatus(409);
      throw Object.assign(new Error("That consultation has no requested time to confirm."), { status: 409 });
    }
    const project = await sr.entities.Project.get(consultation.project_id);
    const settings = await consultationSettings(sr);

    // One active appointment per consultation, and no overlap with any other project's appointment.
    const active = await sr.entities.Consultation.filter({ project_id: project.id, status: "scheduled" }, { limit: 2 });
    if ((active.items ?? []).some((item) => item.id !== consultation.id)) {
      return {
        ok: false,
        code: "already_scheduled",
        message: "This project already has a scheduled consultation. Cancel it before confirming another.",
      };
    }
    const clash = await overlappingConsultation(sr, {
      start: consultation.scheduled_start,
      end: consultation.scheduled_end,
      bufferMs: settings.buffer * 60000,
      excludeId: consultation.id,
    });
    if (clash) {
      return {
        ok: false,
        code: "overlap",
        message: `That time is too close to the consultation for ${clash.project_code || "another project"}.`,
      };
    }

    const scheduled = await sr.entities.Consultation.update(consultation.id, {
      status: "scheduled",
      duration_minutes: consultation.duration_minutes || settings.duration,
      calendar_status: "pending",
      calendar_error: "",
    });
    const written = await writeCalendarEvent(sr, scheduled, project);
    await releaseHoldsFor(sr, scheduled.id);
    await recordEvent(sr, {
      project,
      consultation: written,
      type: "consultation_booked",
      summary: `Consultation confirmed by ${context.user.full_name || context.user.email} for ${consultation.scheduled_start}`,
      clientSummary: "Your consultation is confirmed. A calendar invitation is on its way.",
      actorName: context.user.full_name || context.user.email,
      actorRole: "studio",
    });
    return {
      ok: true,
      scheduled_start: consultation.scheduled_start,
      scheduled_end: consultation.scheduled_end,
      calendar_status: written.calendar_status || "",
      calendar_error: written.calendar_error || "",
    };
  });

/* ------------------------------------------------------------------ */
/* Public booking page                                                 */
/* ------------------------------------------------------------------ */

export const getBookingPage = createServerFn({ method: "GET" })
  .validator(z.object({ token: tokenField }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const ctx = await bookingContext(sr, data.token);
    if (ctx.state !== "active") return { state: ctx.state };
    const base = {
      state: ctx.settings.enabled ? "ready" : "booking_disabled",
      project_code: ctx.project.project_code,
      project_title: ctx.project.title,
      duration: ctx.settings.duration,
      studio_timezone: ctx.settings.timezone,
      scheduled: ctx.scheduled
        ? {
            start: ctx.scheduled.scheduled_start,
            end: ctx.scheduled.scheduled_end,
            calendar_status: ctx.scheduled.calendar_status || "",
            meet_link: ctx.scheduled.meet_link || "",
          }
        : null,
      requested: ctx.requested
        ? { start: ctx.requested.scheduled_start, end: ctx.requested.scheduled_end }
        : null,
    };
    if (!ctx.settings.enabled || ctx.scheduled) {
      return { ...base, slots: [], available: false, source: "none", warning: "" };
    }
    const availability = await availableSlots(sr, {
      settings: ctx.settings,
      excludeConsultationId: ctx.consultation?.id,
      limit: 40,
    });
    return {
      ...base,
      slots: availability.slots,
      available: availability.available,
      source: availability.source,
      warning: availability.warning,
    };
  });

// Asking for a time. It records the request and keeps the instant held, but promises nothing: no
// calendar event, no invitation, no confirmation wording.
export const bookConsultation = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenField, start: startField, timezone: timezoneField }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const ctx = await bookingContext(sr, data.token);
    if (ctx.state !== "active") return { ok: false, code: ctx.state };
    if (!ctx.settings.enabled) return { ok: false, code: "booking_disabled" };
    if (ctx.scheduled) return { ok: false, code: "already_booked", scheduled_start: ctx.scheduled.scheduled_start };

    const startMs = Date.parse(data.start);
    if (!Number.isFinite(startMs)) return { ok: false, code: "invalid_slot" };
    const startIso = new Date(startMs).toISOString();
    const endIso = new Date(startMs + ctx.settings.duration * 60000).toISOString();

    // Rechecked at this instant, not trusted from the page the client loaded.
    const availability = await availableSlots(sr, {
      settings: ctx.settings,
      excludeConsultationId: ctx.consultation?.id,
      limit: 500,
    });
    // Without a readable calendar the answer is unknown, so no request is taken at all.
    if (!availability.available) return { ok: false, code: "unavailable" };
    if (!slotIsOffered(availability.slots, startIso)) return { ok: false, code: "slot_taken" };

    const patch = {
      status: "proposed",
      scheduled_start: startIso,
      scheduled_end: endIso,
      duration_minutes: ctx.settings.duration,
      timezone: ctx.settings.timezone,
      attendee_email: lower(ctx.project.client_email),
      booked_via: "booking_link",
      invite_id: ctx.invite.id,
      calendar_status: "",
      calendar_error: "",
    };
    const consultation = ctx.consultation
      ? await sr.entities.Consultation.update(ctx.consultation.id, patch)
      : await sr.entities.Consultation.create({
          project_id: ctx.project.id,
          project_code: ctx.project.project_code,
          requested_by: "client",
          reason: "Requested from the studio's consultation link",
          ...patch,
        });

    const reserved = await reserveSlot(sr, {
      consultationId: consultation.id,
      projectId: ctx.project.id,
      start: startIso,
      end: endIso,
    });
    if (!reserved.ok) {
      // Nothing was kept: the consultation returns to the state it had before the attempt.
      if (ctx.consultation) {
        await sr.entities.Consultation.update(consultation.id, {
          status: ctx.consultation.status,
          scheduled_start: "",
          scheduled_end: "",
        });
      } else {
        await sr.entities.Consultation.update(consultation.id, {
          status: "cancelled",
          cancelled_reason: "Time was taken before the request completed",
        });
      }
      return { ok: false, code: "slot_taken" };
    }

    await touchInvite(sr, ctx.invite);
    await recordEvent(sr, {
      project: ctx.project,
      consultation,
      type: "consultation_requested",
      summary: `Consultation requested from the booking link for ${startIso} — awaiting studio confirmation`,
      clientSummary: "Your requested time is with the studio. We will confirm it shortly.",
    });
    return { ok: true, pending: true, requested_start: startIso, requested_end: endIso };
  });

// Moving a time. A confirmed appointment moves its existing calendar event (nothing is created); a
// request that is still waiting simply moves, and stays waiting.
export const rescheduleConsultation = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenField, start: startField, timezone: timezoneField }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const ctx = await bookingContext(sr, data.token);
    if (ctx.state !== "active") return { ok: false, code: ctx.state };
    const target = ctx.scheduled ?? ctx.requested;
    if (!target) return { ok: false, code: "not_booked" };
    const change = await touchInvite(sr, ctx.invite);
    if (!change.ok) return { ok: false, code: "link_exhausted" };

    const startMs = Date.parse(data.start);
    if (!Number.isFinite(startMs)) return { ok: false, code: "invalid_slot" };
    const startIso = new Date(startMs).toISOString();
    const endIso = new Date(startMs + ctx.settings.duration * 60000).toISOString();

    const availability = await availableSlots(sr, {
      settings: ctx.settings,
      excludeConsultationId: target.id,
      limit: 500,
    });
    if (!availability.available) return { ok: false, code: "unavailable" };
    if (!slotIsOffered(availability.slots, startIso)) return { ok: false, code: "slot_taken" };

    const reserved = await reserveSlot(sr, {
      consultationId: target.id,
      projectId: ctx.project.id,
      start: startIso,
      end: endIso,
    });
    if (!reserved.ok) return { ok: false, code: "slot_taken" };

    const moved = await sr.entities.Consultation.update(target.id, {
      scheduled_start: startIso,
      scheduled_end: endIso,
      reschedule_count: Number(target.reschedule_count ?? 0) + 1,
      last_rescheduled_at: new Date().toISOString(),
      ...(ctx.scheduled ? { calendar_status: "pending", calendar_error: "" } : {}),
    });
    await releaseHoldsFor(sr, moved.id, { keepStart: startIso });

    if (!ctx.scheduled) {
      await recordEvent(sr, {
        project: ctx.project,
        consultation: moved,
        type: "consultation_requested",
        summary: `Requested time changed from the booking link to ${startIso} — still awaiting studio confirmation`,
        clientSummary: "Your requested time was updated. It is still with the studio for confirmation.",
      });
      return { ok: true, pending: true, requested_start: startIso, requested_end: endIso };
    }

    // The same calendar event moves; nothing is created, so no duplicate invitation exists.
    const written = await writeCalendarEvent(sr, moved, ctx.project);
    await recordEvent(sr, {
      project: ctx.project,
      consultation: written,
      type: "consultation_rescheduled",
      summary: `Consultation moved from the booking link to ${startIso}`,
      clientSummary: "Your consultation was moved. The updated invitation replaces the earlier one.",
    });
    return {
      ok: true,
      scheduled_start: startIso,
      scheduled_end: endIso,
      calendar_status: written.calendar_status || "",
      meet_link: written.meet_link || "",
    };
  });

// Withdrawing: a waiting request is simply withdrawn; a confirmed appointment also loses its event.
export const cancelBookedConsultation = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenField }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const ctx = await bookingContext(sr, data.token);
    if (ctx.state !== "active") return { ok: false, code: ctx.state };
    const target = ctx.scheduled ?? ctx.requested;
    if (!target) return { ok: false, code: "not_booked" };

    const cancelled = await sr.entities.Consultation.update(target.id, {
      status: "cancelled",
      cancelled_reason: ctx.scheduled
        ? "Cancelled by the client from the booking link"
        : "Request withdrawn by the client from the booking link",
    });
    const afterCalendar = ctx.scheduled ? await deleteCalendarEvent(sr, cancelled) : cancelled;
    await releaseHoldsFor(sr, cancelled.id);
    await recordEvent(sr, {
      project: ctx.project,
      consultation: afterCalendar,
      type: "consultation_cancelled",
      summary: ctx.scheduled ? "Consultation cancelled by the client from the booking link" : "Consultation request withdrawn from the booking link",
      clientSummary: ctx.scheduled ? "Your consultation is cancelled." : "Your requested time was withdrawn.",
    });
    return { ok: true, calendar_status: afterCalendar.calendar_status || "", calendar_error: afterCalendar.calendar_error || "" };
  });

// When availability cannot be confirmed, the page offers this instead of times: a note that reaches
// the studio's own queue, attached to this project.
export const requestBookingHelp = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenField, note: z.string().max(600).optional() }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { invite, state } = await findInvite(sr, data.token);
    if (state !== "active") return { ok: false, code: state };
    const project = await sr.entities.Project.get(invite.project_id).catch(() => null);
    if (!project) return { ok: false, code: "missing" };
    const note = String(data.note ?? "").trim().slice(0, 600);
    await sr.entities.StudioMessage.create({
      name: project.client_name || "Client",
      email: lower(project.client_email) || "no-email-provided",
      message: `Consultation time requested through the booking link${note ? `: ${note}` : ". Availability could not be confirmed on the page."}`,
      project_code: project.project_code,
      project_id: project.id,
      source: "website",
      status: "new",
    });
    return { ok: true };
  });