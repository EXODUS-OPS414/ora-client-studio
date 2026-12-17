// Consultation booking server functions: the studio's availability view and invite links, plus the
// public, token-scoped booking page. The public functions never take a project id — the token is
// the only way in, and it reaches exactly one project.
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
  releaseHoldsFor,
  reserveSlot,
  revokeInvite,
  settleHold,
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

async function recordEvent(sr, { project, consultation, type, summary, clientSummary, actorName }) {
  await sr.entities.ProjectEvent.create({
    project_id: project.id,
    project_code: project.project_code,
    type,
    summary,
    client_summary: clientSummary,
    visible_to_client: true,
    actor_role: "client",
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
  return {
    state: "active",
    invite,
    project,
    settings,
    consultation: open.find((item) => item.status !== "scheduled") ?? null,
    scheduled: open.find((item) => item.status === "scheduled" && item.scheduled_start) ?? null,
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
    const availability = settings.enabled ? await availableSlots(sr, { settings, limit: 24 }) : { slots: [], source: "off", warning: "" };
    const invites = data.project_id
      ? ((await sr.entities.ConsultationInvite.filter({ project_id: data.project_id }, { sort: "-created_date", limit: 10 })).items ?? [])
      : [];
    return {
      enabled: settings.enabled,
      settings,
      slots: availability.slots,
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
    };
    if (!ctx.settings.enabled || ctx.scheduled) return { ...base, slots: [], source: "none", warning: "" };
    const availability = await availableSlots(sr, {
      settings: ctx.settings,
      excludeConsultationId: ctx.consultation?.id,
      limit: 40,
    });
    return { ...base, slots: availability.slots, source: availability.source, warning: availability.warning };
  });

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
    if (!slotIsOffered(availability.slots, startIso)) return { ok: false, code: "slot_taken", source: availability.source };

    const patch = {
      status: "scheduled",
      scheduled_start: startIso,
      scheduled_end: endIso,
      duration_minutes: ctx.settings.duration,
      timezone: ctx.settings.timezone,
      attendee_email: lower(ctx.project.client_email),
      booked_via: "booking_link",
      invite_id: ctx.invite.id,
      calendar_status: "pending",
      calendar_error: "",
    };
    const consultation = ctx.consultation
      ? await sr.entities.Consultation.update(ctx.consultation.id, patch)
      : await sr.entities.Consultation.create({
          project_id: ctx.project.id,
          project_code: ctx.project.project_code,
          requested_by: "client",
          reason: "Booked from the studio's consultation link",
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
          calendar_status: "",
        });
      } else {
        await sr.entities.Consultation.update(consultation.id, { status: "cancelled", cancelled_reason: "Slot was taken before booking completed" });
      }
      return { ok: false, code: "slot_taken", source: availability.source };
    }

    const written = await writeCalendarEvent(sr, consultation, ctx.project);
    await settleHold(sr, reserved.hold.id, "booked");
    await releaseHoldsFor(sr, consultation.id, { keepStart: startIso });
    await touchInvite(sr, ctx.invite);
    await recordEvent(sr, {
      project: ctx.project,
      consultation: written,
      type: "consultation_booked",
      summary: `Consultation booked from the booking link for ${startIso}`,
      clientSummary: "Your consultation is booked. A calendar invitation is on its way.",
    });
    return {
      ok: true,
      scheduled_start: startIso,
      scheduled_end: endIso,
      calendar_status: written.calendar_status || "",
      meet_link: written.meet_link || "",
    };
  });

export const rescheduleConsultation = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenField, start: startField, timezone: timezoneField }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const ctx = await bookingContext(sr, data.token);
    if (ctx.state !== "active") return { ok: false, code: ctx.state };
    if (!ctx.scheduled) return { ok: false, code: "not_booked" };
    const change = await touchInvite(sr, ctx.invite);
    if (!change.ok) return { ok: false, code: "link_exhausted" };

    const startMs = Date.parse(data.start);
    if (!Number.isFinite(startMs)) return { ok: false, code: "invalid_slot" };
    const startIso = new Date(startMs).toISOString();
    const endIso = new Date(startMs + ctx.settings.duration * 60000).toISOString();

    const availability = await availableSlots(sr, {
      settings: ctx.settings,
      excludeConsultationId: ctx.scheduled.id,
      limit: 500,
    });
    if (!slotIsOffered(availability.slots, startIso)) return { ok: false, code: "slot_taken", source: availability.source };

    const reserved = await reserveSlot(sr, {
      consultationId: ctx.scheduled.id,
      projectId: ctx.project.id,
      start: startIso,
      end: endIso,
    });
    if (!reserved.ok) return { ok: false, code: "slot_taken", source: availability.source };

    // The same calendar event moves; nothing is created, so no duplicate invitation exists.
    const moved = await sr.entities.Consultation.update(ctx.scheduled.id, {
      scheduled_start: startIso,
      scheduled_end: endIso,
      reschedule_count: Number(ctx.scheduled.reschedule_count ?? 0) + 1,
      last_rescheduled_at: new Date().toISOString(),
      calendar_status: "pending",
      calendar_error: "",
    });
    const written = await writeCalendarEvent(sr, moved, ctx.project);
    await settleHold(sr, reserved.hold.id, "booked");
    await releaseHoldsFor(sr, moved.id, { keepStart: startIso });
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

export const cancelBookedConsultation = createServerFn({ method: "POST" })
  .validator(z.object({ token: tokenField }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const ctx = await bookingContext(sr, data.token);
    if (ctx.state !== "active") return { ok: false, code: ctx.state };
    if (!ctx.scheduled) return { ok: false, code: "not_booked" };

    const cancelled = await sr.entities.Consultation.update(ctx.scheduled.id, {
      status: "cancelled",
      cancelled_reason: "Cancelled by the client from the booking link",
    });
    const afterCalendar = await deleteCalendarEvent(sr, cancelled);
    await releaseHoldsFor(sr, cancelled.id);
    await recordEvent(sr, {
      project: ctx.project,
      consultation: afterCalendar,
      type: "consultation_cancelled",
      summary: "Consultation cancelled by the client from the booking link",
      clientSummary: "Your consultation is cancelled.",
    });
    return { ok: true, calendar_status: afterCalendar.calendar_status || "", calendar_error: afterCalendar.calendar_error || "" };
  });