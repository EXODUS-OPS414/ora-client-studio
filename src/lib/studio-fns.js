import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { setResponseStatus } from "@tanstack/react-start/server";
import { requireUser } from "@/lib/auth-middleware";
import { inquiryCohort, inquiryReport, intakeTiming, followUpList, campaignResults } from "@/lib/inquiry-report";
import { ensureAssignment } from "@/lib/workflow.server";
import { calendarEnv, syncProjectDeadline } from "@/lib/calendar-deadline.server";
import { deadlineOf } from "@/lib/deadline";
import { PRODUCTION_STAGES, stageTotals } from "@/lib/productionStages";

const STAGE_VALUES = PRODUCTION_STAGES.map((stage) => stage.value);
const CLOSED_STATUSES = ["completed", "cancelled"];
const optionalText = (max) => z.string().max(max).optional().or(z.literal(""));

const deny = (message = "Studio access required") => {
  setResponseStatus(403);
  throw Object.assign(new Error(message), { status: 403 });
};

const isAdmin = (user) => user?.role === "admin";
const lower = (value) => String(value || "").trim().toLowerCase();

async function assignedProjectIds(sr, email) {
  if (!email) return [];
  const rows = await sr.entities.ProjectAssignment.filter({ email }, { limit: 300 });
  return (rows.items ?? []).map((row) => row.project_id);
}

// Admin sees everything; a production team member sees only assigned projects.
async function accessibleProjects(sr, user) {
  const page = await sr.entities.Project.list({ sort: "-created_date", limit: 300 });
  const projects = Array.isArray(page) ? page : page.items ?? [];
  if (isAdmin(user)) return projects;
  const ids = new Set(await assignedProjectIds(sr, lower(user.email)));
  return projects.filter((project) => ids.has(project.id));
}

function canAccess(user, project, ids) {
  if (isAdmin(user)) return true;
  return ids.has(project.id);
}

async function signedFile(sr, file) {
  let url = "";
  try {
    const signed = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: file.file_uri, expires_in: 900 });
    url = signed?.signed_url ?? "";
  } catch {
    url = "";
  }
  return {
    id: file.id,
    project_id: file.project_id,
    project_code: file.project_code,
    file_name: file.file_name,
    file_type: file.file_type,
    kind: file.kind,
    uploaded_by_name: file.uploaded_by_name,
    review_status: file.review_status || "pending",
    reviewed_by: file.reviewed_by || "",
    reviewed_at: file.reviewed_at || "",
    url,
  };
}

const projectSummary = (project) => ({
  id: project.id,
  project_code: project.project_code,
  title: project.title,
  client_name: project.client_name,
  organization_name: project.organization_name,
  status: project.status,
  target_date: project.target_date,
  // The date the studio is working to, with what kind of date it is, so a list can label it.
  deadline: deadlineOf(project),
  quantity_range: project.quantity_range,
  garment_categories: project.garment_categories ?? [],
  next_action: project.next_action,
  next_action_due: project.next_action_due,
});

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export const getStudioDashboard = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const user = context.user;
    const all = await accessibleProjects(sr, user);
    const active = all.filter((project) => !project.archived_at && !CLOSED_STATUSES.includes(project.status));
    const ids = active.map((project) => project.id);

    const cohort = isAdmin(user) ? inquiryCohort(all) : [];
    const [quotePage, itemPage, filePage, assignmentPage] = await Promise.all([
      cohort.length
        ? sr.entities.Quote.filter({ project_id: { $in: cohort.map((p) => p.id) } }, { limit: 800 }).catch(() => null)
        : Promise.resolve([]),
      ids.length
        ? sr.entities.ProductionItem.filter({ project_id: { $in: ids } }, { limit: 800 })
        : Promise.resolve({ items: [] }),
      ids.length
        ? sr.entities.ProjectFile.filter({ project_id: { $in: ids }, review_status: { $ne: "reviewed" } }, { limit: 40 })
        : Promise.resolve({ items: [] }),
      ids.length
        ? sr.entities.ProjectAssignment.filter({ project_id: { $in: ids } }, { limit: 400 })
        : Promise.resolve({ items: [] }),
    ]);

    const itemsByProject = new Map();
    for (const item of itemPage.items ?? []) {
      if (!itemsByProject.has(item.project_id)) itemsByProject.set(item.project_id, []);
      itemsByProject.get(item.project_id).push(item);
    }

    const assigneesByProject = new Map();
    for (const row of assignmentPage.items ?? []) {
      if (!assigneesByProject.has(row.project_id)) assigneesByProject.set(row.project_id, []);
      assigneesByProject.get(row.project_id).push(row.name || row.email);
    }

    const projects = active.map((project) => ({
      ...projectSummary(project),
      counts: stageTotals(itemsByProject.get(project.id) ?? []),
      assignees: assigneesByProject.get(project.id) ?? [],
    }));

    const pendingFiles = await Promise.all((filePage.items ?? []).map((file) => signedFile(sr, file)));
    const studioCounts = stageTotals(itemPage.items ?? []);
    const quotes = Array.isArray(quotePage) ? quotePage : quotePage?.items;
    const complete = quotes && quotes.length < 800 && !quotePage.has_more && !(quotePage.total > quotes.length);

    return {
      projects,
      followUps: isAdmin(user) ? followUpList(active) : [],
      linkReview: isAdmin(user) ? all
        .filter((p) => p.client_link_status === "confirmed" && p.client_confirmed_via === "signed_in_email")
        .map((p) => p.project_code).filter(Boolean) : [],
      inquiryReport: isAdmin(user) ? { ...inquiryReport(cohort, complete ? quotes : null), timing: intakeTiming(cohort), campaigns: campaignResults(cohort, complete ? quotes : null) } : null,
      files: pendingFiles,
      studioCounts,
      kpis: [
        { label: "Active projects", value: active.length, hint: "In studio or in production" },
        { label: "Artwork to review", value: pendingFiles.length, hint: "Client files waiting on you" },
        {
          label: "In studio",
          value: (studioCounts.in_studio || 0) + (studioCounts.artwork_prep || 0),
          hint: "Units not yet on press",
        },
        {
          label: "In production",
          value: (studioCounts.in_production || 0) + (studioCounts.quality_check || 0),
          hint: `${studioCounts.completed || 0} completed to date`,
        },
      ],
    };
  });

/* ------------------------------------------------------------------ */
/* Single project                                                      */
/* ------------------------------------------------------------------ */

export const getStudioProduction = createServerFn({ method: "GET" })
  .validator(z.object({ code: z.string().min(3).max(40) }))
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const user = context.user;
    const matches = await sr.entities.Project.filter({ project_code: data.code });
    const project = (Array.isArray(matches) ? matches : matches.items ?? [])[0];
    if (!project) return null;

    const ids = new Set(await assignedProjectIds(sr, lower(user.email)));
    if (!canAccess(user, project, ids)) deny("You are not assigned to this project");

    const [itemPage, filePage, assignmentPage] = await Promise.all([
      sr.entities.ProductionItem.filter({ project_id: project.id }, { sort: "sort_order", limit: 200 }),
      sr.entities.ProjectFile.filter({ project_id: project.id }, { sort: "-created_date", limit: 40 }),
      sr.entities.ProjectAssignment.filter({ project_id: project.id }, { limit: 40 }),
    ]);

    const items = itemPage.items ?? [];

    return {
      project: projectSummary(project),
      items,
      counts: stageTotals(items),
      files: await Promise.all((filePage.items ?? []).map((file) => signedFile(sr, file))),
      assignees: (assignmentPage.items ?? []).map((row) => ({
        id: row.id,
        email: row.email,
        name: row.name || row.email,
      })),
      isAdmin: isAdmin(user),
    };
  });

/* ------------------------------------------------------------------ */
/* Production items                                                    */
/* ------------------------------------------------------------------ */

export const addProductionItem = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      project_id: z.string().min(3).max(60),
      label: z.string().min(1).max(160),
      quantity: z.number().int().min(0).max(100000),
      stage: z.enum(STAGE_VALUES).optional(),
      notes: optionalText(500),
    }),
  )
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.project_id);
    const ids = new Set(await assignedProjectIds(sr, lower(context.user.email)));
    if (!canAccess(context.user, project, ids)) deny("You are not assigned to this project");

    const item = await sr.entities.ProductionItem.create({
      project_id: project.id,
      project_code: project.project_code,
      label: data.label,
      garment_category: (project.garment_categories ?? [])[0] || "",
      quantity: data.quantity,
      stage: data.stage || "in_studio",
      notes: data.notes || "",
      sort_order: Date.now(),
    });
    return { item };
  });

export const updateProductionItem = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().min(3).max(60),
      stage: z.enum(STAGE_VALUES).optional(),
      quantity: z.number().int().min(0).max(100000).optional(),
      notes: optionalText(500),
    }),
  )
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const existing = await sr.entities.ProductionItem.get(data.id);
    const project = await sr.entities.Project.get(existing.project_id);
    const ids = new Set(await assignedProjectIds(sr, lower(context.user.email)));
    if (!canAccess(context.user, project, ids)) deny("You are not assigned to this project");

    const patch = {};
    if (data.stage !== undefined) patch.stage = data.stage;
    if (data.quantity !== undefined) patch.quantity = data.quantity;
    if (data.notes !== undefined) patch.notes = data.notes;

    const item = await sr.entities.ProductionItem.update(data.id, patch);
    return { item };
  });

export const deleteProductionItem = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(3).max(60) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const existing = await sr.entities.ProductionItem.get(data.id);
    const project = await sr.entities.Project.get(existing.project_id);
    const ids = new Set(await assignedProjectIds(sr, lower(context.user.email)));
    if (!canAccess(context.user, project, ids)) deny("You are not assigned to this project");

    await sr.entities.ProductionItem.delete(data.id);
    return { deleted: true };
  });

/**
 * Moves a project's pieces into a stage, for the dashboard board. Only production items move: the
 * project's workflow status, approvals and payments are untouched, so a drag can never stand in for
 * a guarded studio action.
 */
export const moveProjectStage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ project_id: z.string().min(3).max(60), stage: z.enum(STAGE_VALUES) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.project_id);
    const ids = new Set(await assignedProjectIds(sr, lower(context.user.email)));
    if (!canAccess(context.user, project, ids)) deny("You are not assigned to this project");
    if (CLOSED_STATUSES.includes(project.status)) {
      setResponseStatus(409);
      throw Object.assign(new Error("This project is closed. Reopen it before moving its pieces."), { status: 409 });
    }

    const page = await sr.entities.ProductionItem.filter({ project_id: project.id }, { limit: 200 });
    const items = (page.items ?? []).filter((item) => item.stage !== data.stage);
    if (!items.length) {
      return { moved: 0, message: "This project has no production pieces to move yet. Add them on the project page." };
    }
    await sr.entities.ProductionItem.bulkUpdate(items.map((item) => ({ id: item.id, stage: data.stage })));
    return { moved: items.length };
  });

/* ------------------------------------------------------------------ */
/* Assignments and artwork review                                      */
/* ------------------------------------------------------------------ */

export const assignProductionMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      project_id: z.string().min(3).max(60),
      email: z.string().min(3).max(160),
      name: optionalText(120),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny("Only studio administrators can assign projects");
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.project_id);
    const email = lower(data.email);

    return ensureAssignment(sr, project, { email, name: data.name || "", by: context.user.email || "" });
  });

export const unassignProductionMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(3).max(60) }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny("Only studio administrators can assign projects");
    const sr = context.getBase44().asServiceRole;
    await sr.entities.ProjectAssignment.delete(data.id);
    return { deleted: true };
  });

export const reviewProjectFile = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(3).max(60), reviewed: z.boolean().optional() }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const file = await sr.entities.ProjectFile.get(data.id);
    const project = await sr.entities.Project.get(file.project_id);
    const ids = new Set(await assignedProjectIds(sr, lower(context.user.email)));
    if (!canAccess(context.user, project, ids)) deny("You are not assigned to this project");

    const reviewed = data.reviewed !== false;
    const updated = await sr.entities.ProjectFile.update(data.id, {
      review_status: reviewed ? "reviewed" : "pending",
      reviewed_by: reviewed ? context.user.email || "" : "",
      reviewed_at: reviewed ? new Date().toISOString() : "",
    });
    return { file: { id: updated.id, review_status: updated.review_status } };
  });

/* ------------------------------------------------------------------ */
/* Studio whiteboard                                                   */
/* ------------------------------------------------------------------ */

async function boardNotes(sr, { sharedOnly, projectId }) {
  const page = await sr.entities.StudioBoardNote.list({ sort: "-created_date", limit: projectId ? 200 : 60 });
  // A board belongs to one client's project. Without a project there is no shared wall any more:
  // the studio's own general notes stay internal to the studio.
  const notes = (page.items ?? []).filter((note) => {
    // A comment is read on the project's board; the canvas holds the pieces themselves.
    if (projectId) return note.project_id === projectId && !note.parent_id;
    return sharedOnly
      ? note.shared === true && !!note.shared_confirmed_at && !note.project_id && !note.project_code && note.visibility !== "internal" && !note.parent_id
      : !note.project_id;
  });
  return Promise.all(
    notes.map(async (note) => {
      let imageUrl = "";
      if (note.image_uri) {
        try {
          const signed = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: note.image_uri, expires_in: 900 });
          imageUrl = signed?.signed_url ?? "";
        } catch {
          imageUrl = "";
        }
      }
      return {
        id: note.id,
        kind: note.kind,
        title: note.title,
        body: note.body || "",
        project_code: sharedOnly ? "" : note.project_code || "",
        shared: note.shared === true,
        // Shared under the old default (before confirmation existed): hidden from clients until re-shared.
        needs_share_confirmation: note.shared === true && !note.shared_confirmed_at,
        author_name: note.author_name || "",
        created_date: note.created_date,
        pos_x: note.pos_x ?? null,
        pos_y: note.pos_y ?? null,
        width: note.width ?? null,
        z: note.z ?? null,
        aspect: note.aspect ?? null,
        // Who put it there, whether this client may see it, and whether the studio has kept it.
        visibility: note.visibility || (note.shared === true ? "client" : "internal"),
        author_role: note.author_role || "studio",
        author_email: note.author_email || "",
        review_status: note.review_status || "approved",
        imageUrl,
      };
    }),
  );
}

// Client-facing board: shared notes only, no staff-only material.
export const getSharedBoard = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    return { notes: await boardNotes(sr, { sharedOnly: true }) };
  });

// One board per client project. Without a project, only the studio's own general notes come back.
export const getStudioBoard = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ project_id: optionalText(60) }).optional())
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny("Studio access required");
    const sr = context.getBase44().asServiceRole;
    return { notes: await boardNotes(sr, { sharedOnly: false, projectId: data?.project_id || "" }) };
  });

// The boards the studio can open, with how many client additions are waiting to be kept.
export const getBoardProjects = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (!isAdmin(context.user)) deny("Studio access required");
    const sr = context.getBase44().asServiceRole;
    const page = await sr.entities.Project.list({ sort: "-created_date", limit: 200 });
    const projects = (page.items ?? []).filter((project) => !project.archived_at && project.status !== "cancelled");
    const waiting = await sr.entities.StudioBoardNote.aggregate({ query: { review_status: "pending" }, groupBy: "project_id" });
    const counts = new Map((waiting?.rows ?? []).map((row) => [row.project_id, row.count]));
    return {
      boards: projects.map((project) => ({
        id: project.id,
        project_code: project.project_code,
        title: project.title || "Untitled project",
        client_name: project.client_name || "",
        status: project.status,
        pending: counts.get(project.id) ?? 0,
      })),
    };
  });

export const addBoardNote = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      kind: z.enum(["concept", "sketch", "mockup", "note", "idea"]),
      title: z.string().min(2).max(120),
      body: optionalText(2000),
      image_uri: optionalText(500),
      // The client board this belongs to, and whether that client may see it.
      project_id: optionalText(60),
      project_code: optionalText(40),
      visibility: z.enum(["internal", "client"]).optional(),
      shared: z.boolean().optional(),
      // Required to share: the screen echoes who will see it.
      confirm_audience: z.literal("all_clients").optional(),
      // Where it was pinned on the wall, and how wide it was made.
      pos_x: z.number().min(0).max(20000).optional(),
      pos_y: z.number().min(0).max(20000).optional(),
      width: z.number().min(120).max(900).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny("Studio access required");
    if (data.shared === true && data.confirm_audience !== "all_clients") {
      return { ok: false, code: "confirm_recipient", message: "Confirm that every signed-in client will see this note." };
    }
    const sr = context.getBase44().asServiceRole;
    const note = await sr.entities.StudioBoardNote.create({
      kind: data.kind,
      title: data.title,
      body: data.body || "",
      image_uri: data.image_uri || "",
      pos_x: data.pos_x ?? null,
      pos_y: data.pos_y ?? null,
      width: data.width ?? null,
      z: Date.now(),
      project_id: data.project_id || "",
      project_code: data.project_code || "",
      visibility: data.visibility || "internal",
      author_role: "studio",
      review_status: "approved",
      shared: data.shared === true,
      shared_confirmed_at: data.shared === true ? new Date().toISOString() : "",
      shared_confirmed_by: data.shared === true ? context.user.email || "" : "",
      author_name: context.user.full_name || context.user.email || "Studio",
    });
    return { note: { id: note.id } };
  });

// Several photos pinned in one go: each becomes its own print on the wall, already placed.
export const addBoardPhotos = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      photos: z
        .array(
          z.object({
            image_uri: z.string().min(3).max(500),
            title: z.string().max(120).optional(),
            aspect: z.number().min(0.2).max(6).optional(),
            pos_x: z.number().min(0).max(20000),
            pos_y: z.number().min(0).max(20000),
            width: z.number().min(120).max(900).optional(),
          }),
        )
        .min(1)
        .max(24),
      project_id: optionalText(60),
      project_code: optionalText(40),
      visibility: z.enum(["internal", "client"]).optional(),
      shared: z.boolean().optional(),
      confirm_audience: z.literal("all_clients").optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny("Studio access required");
    if (data.shared === true && data.confirm_audience !== "all_clients") {
      return { ok: false, code: "confirm_recipient", message: "Confirm that every signed-in client will see these photos." };
    }
    const sr = context.getBase44().asServiceRole;
    const shared = data.shared === true;
    const author = context.user.full_name || context.user.email || "Studio";
    const created = await sr.entities.StudioBoardNote.bulkCreate(
      data.photos.map((photo, index) => ({
        kind: "sketch",
        title: photo.title || "Sketch",
        body: "",
        image_uri: photo.image_uri,
        aspect: photo.aspect ?? null,
        pos_x: photo.pos_x,
        pos_y: photo.pos_y,
        width: photo.width ?? null,
        z: Date.now() + index,
        project_id: data.project_id || "",
        project_code: data.project_code || "",
        visibility: data.visibility || "internal",
        author_role: "studio",
        review_status: "approved",
        shared,
        shared_confirmed_at: shared ? new Date().toISOString() : "",
        shared_confirmed_by: shared ? context.user.email || "" : "",
        author_name: author,
      })),
    );
    return { ok: true, count: Array.isArray(created) ? created.length : data.photos.length };
  });

// Where things sit on the wall. Moving and resizing only ever touches position and size.
export const updateBoardLayout = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      items: z
        .array(
          z.object({
            id: z.string().min(3).max(60),
            pos_x: z.number().min(0).max(20000),
            pos_y: z.number().min(0).max(20000),
            width: z.number().min(120).max(900),
            // Which piece sits on top: raised when it is picked up, so stacking survives a reload.
            z: z.number().min(0).max(1e15).optional(),
          }),
        )
        .min(1)
        .max(60),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny("Studio access required");
    const sr = context.getBase44().asServiceRole;
    await sr.entities.StudioBoardNote.bulkUpdate(
      data.items.map((item) => ({
        id: item.id,
        pos_x: Math.round(item.pos_x),
        pos_y: Math.round(item.pos_y),
        width: Math.round(item.width),
        ...(item.z === undefined ? {} : { z: item.z }),
      })),
    );
    return { ok: true };
  });

export const updateBoardNote = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().min(3).max(60),
      shared: z.boolean().optional(),
      title: optionalText(120),
      body: optionalText(2000),
      kind: z.enum(["concept", "sketch", "mockup", "note", "idea"]).optional(),
      // Show or hide one item on this client's board, and keep what the client placed.
      visibility: z.enum(["internal", "client"]).optional(),
      review_status: z.enum(["pending", "approved"]).optional(),
      confirm_audience: z.literal("all_clients").optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny("Studio access required");
    if (data.shared === true && data.confirm_audience !== "all_clients") {
      return { ok: false, code: "confirm_recipient", message: "Confirm that every signed-in client will see this note." };
    }
    const sr = context.getBase44().asServiceRole;
    const patch = {};
    if (data.shared !== undefined) {
      patch.shared = data.shared;
      patch.shared_confirmed_at = data.shared ? new Date().toISOString() : "";
      patch.shared_confirmed_by = data.shared ? context.user.email || "" : "";
    }
    if (data.title) patch.title = data.title;
    if (data.body !== undefined) patch.body = data.body;
    if (data.kind) patch.kind = data.kind;
    if (data.visibility) patch.visibility = data.visibility;
    if (data.review_status) patch.review_status = data.review_status;
    const note = await sr.entities.StudioBoardNote.update(data.id, patch);
    return { note: { id: note.id, shared: note.shared, visibility: note.visibility, review_status: note.review_status } };
  });

export const deleteBoardNote = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(3).max(60) }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny("Studio access required");
    const sr = context.getBase44().asServiceRole;
    await sr.entities.StudioBoardNote.delete(data.id);
    return { deleted: true };
  });

/* ------------------------------------------------------------------ */
/* Deadlines on the studio's Google Calendar                           */
/* ------------------------------------------------------------------ */

// Syncs one project's deadline on demand (the button on the project page, and the way back from
// a failed sync). The automatic sync happens inside the command runner.
export const syncProjectCalendar = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(3).max(60) }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) deny("Studio access required");
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.id);
    const calendar = await syncProjectDeadline(sr, project);
    return { calendar };
  });

// Puts every live project with a deadline on the calendar — the first run, and the repair run
// after a connection problem. A completed, cancelled or archived project keeps no reminder: its
// event is taken off the calendar rather than left looking like an active deadline.
export const syncAllDeadlines = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (!isAdmin(context.user)) deny("Studio access required");
    const sr = context.getBase44().asServiceRole;
    const env = calendarEnv();
    const page = await sr.entities.Project.list({ sort: "confirmed_delivery", limit: 500 });
    const projects = Array.isArray(page) ? page : page.items ?? [];
    const isClosed = (project) => CLOSED_STATUSES.includes(project.status) || !!project.archived_at;

    const recordPage = await sr.entities.ProjectCalendarEvent.list({ limit: 500 });
    const records = recordPage.items ?? [];
    const onCalendar = new Set(records.filter((record) => record.event_id).map((record) => record.project_id));

    const results = [];
    for (const project of projects) {
      const closed = isClosed(project);
      const needsWork = closed ? onCalendar.has(project.id) : !!deadlineOf(project) || onCalendar.has(project.id);
      if (!needsWork) continue;
      results.push(await syncProjectDeadline(sr, project, { env, closed }));
    }
    // A record whose project is gone from this database is a leftover from a test run, not a
    // deadline: take it off, but only for records written from this database.
    const known = new Set(projects.map((project) => project.id));
    for (const record of records) {
      if (!record.event_id || known.has(record.project_id) || (record.env || "prod") !== env) continue;
      results.push(
        await syncProjectDeadline(sr, { id: record.project_id, project_code: record.project_code }, { env, closed: true }),
      );
    }

    return {
      total: results.filter((record) => record?.status === "synced").length,
      removed: results.filter((record) => record?.status === "removed").length,
      failed: results.filter((record) => record?.status === "failed").length,
      errors: results
        .filter((record) => record?.status === "failed")
        .map((record) => `${record.project_code}: ${record.last_error}`)
        .slice(0, 5),
    };
  });