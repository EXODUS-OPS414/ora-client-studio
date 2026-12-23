// Server-only: landing intake processing (validation of stored files, records, notifications).
// Called by the submitLandingIntake server function in intake-fns.js; tested in tests/unit/.
import {
  addBusinessHours,
  emailFirstName,
  emailProjectTitle,
  loadSettings,
  logAutomation,
  nextProjectCode,
  sendAndLog,
} from "@/lib/studio-core.server";
import {
  ACCEPTED_UPLOADS,
  MAX_FILE_BYTES,
  MIN_HUMAN_SECONDS,
  fileExtension,
  parseContact,
} from "@/features/intake/schema";
import {
  AUDIENCE_LABEL,
  DEADLINE_KINDS,
  DESIGN_COUNT_LABEL,
  DEVELOPMENT_GOAL_LABEL,
  EVALUATION_LABEL,
  FULFILMENT_LABEL,
  LOW_VOLUME_LABEL,
  PROCESS_STAGE_LABEL,
  PROJECT_TYPE_LABEL,
  QUANTITY_BAND_LABEL,
  REORDER_CHANGE_LABEL,
  SERVICE_LABEL,
  quantityLabel,
} from "@/features/intake/content";
import {
  PRINTING_METHOD_LABEL,
  needsQuantity,
  nextStepCopy,
  nextStepFor,
  printingMethodFor,
  qualify,
} from "@/features/intake/qualification";
import { isOwner, issueClaim } from "@/lib/workflow.server";

// A second submission from the same contact with the same request inside this window is treated
// as a double send (a re-tap, a second tab, a back-button resubmit), not a new project.
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

/** The quantity as the studio reads it. A page from before exact counts sends a range label instead. */
export function intakeQuantityLabel(data) {
  const label = quantityLabel(data) || (data.quantity ? String(data.quantity) : "");
  if (label) return label;
  // Design and sample work has no production count to record.
  if (!needsQuantity(data)) return "Not applicable";
  return data.sample_first ? "Sample or prototype first" : "Not sure yet";
}

/** "2026-12-20" → "December 20, 2026" for messages people read. */
const longDay = (day) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

// A new file can replace an older design even when its filename is unchanged.
// Exact retries with the same submission key are handled before this comparison.
const sameRequest = (row, data, contact) =>
  !data.files.length && !row.file_count &&
  row.client_name === data.name.trim() &&
  (row.client_phone || "") === (data.phone.trim() || (contact.kind === "phone" ? contact.value : "")) &&
  (row.reorder_prior_email || "") === (data.reorder_prior_email || "") &&
  row.client_summary === buildLandingBrief(data, contact) &&
  row.purpose === data.project_type &&
  String(row.quantity_range ?? "") === intakeQuantityLabel(data) &&
  [...(row.garment_categories ?? [])].sort().join("|") === [...(data.garments ?? [])].sort().join("|");

async function recentTwin(sr, contact, data, now) {
  const query = contact.kind === "email" ? { client_email: contact.value } : { client_phone: contact.value };
  const found = await sr.entities.Project.filter(query, { sort: "-created_date", limit: 5 });
  const list = Array.isArray(found) ? found : (found?.items ?? []);
  return list.find((row) => now - new Date(row.created_date ?? row.submitted_at ?? 0).getTime() < DUPLICATE_WINDOW_MS && sameRequest(row, data, contact));
}

/* ------------------------------------------------------------------ */
/* Upload verification                                                  */
/* ------------------------------------------------------------------ */

// Leading bytes each accepted extension must start with.
const SIGNATURES = {
  png: [[0x89, 0x50, 0x4e, 0x47]],
  jpg: [[0xff, 0xd8, 0xff]],
  jpeg: [[0xff, 0xd8, 0xff]],
  webp: [[0x52, 0x49, 0x46, 0x46]], // "RIFF" (+ "WEBP" at offset 8, checked below)
  pdf: [[0x25, 0x50, 0x44, 0x46]], // %PDF
  ai: [
    [0x25, 0x50, 0x44, 0x46],
    [0x25, 0x21, 0x50, 0x53],
  ], // PDF-based or PostScript AI
  eps: [
    [0x25, 0x21, 0x50, 0x53],
    [0xc5, 0xd0, 0xd3, 0xc6],
  ], // %!PS or DOS EPS binary header
  ps: [[0x25, 0x21, 0x50, 0x53]],
  psd: [[0x38, 0x42, 0x50, 0x53]], // 8BPS
};

const startsWith = (bytes, signature) => signature.every((byte, i) => bytes[i] === byte);

function matchesSignature(ext, bytes) {
  const options = SIGNATURES[ext];
  if (!options || bytes.length < 4) return false;
  const ok = options.some((signature) => startsWith(bytes, signature));
  if (ok && ext === "webp") return String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return ok;
}

/** Reads the first bytes of a privately stored file through a short-lived signed URL. */
async function readHead(sr, fileUri, fetchImpl) {
  const signed = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri, expires_in: 120 });
  const url = signed?.signed_url;
  if (!url) throw new Error("No signed URL");
  const response = await fetchImpl(url, { headers: { Range: "bytes=0-15" } });
  if (!response.ok) throw new Error(`Storage answered ${response.status}`);
  const length = Number(
    response.headers.get("content-range")?.split("/")[1] ?? response.headers.get("content-length") ?? 0,
  );
  const reader = response.body?.getReader();
  const head = [];
  while (reader && head.length < 16) {
    const { done, value } = await reader.read();
    if (done) break;
    head.push(...value.slice(0, 16 - head.length));
  }
  await reader?.cancel().catch(() => {});
  return { bytes: head, length };
}

/**
 * Every file is checked before it is attached to a lead:
 *  - an accepted type and extension (the same allowlist the browser enforces),
 *  - not already attached to another project (a reference can't be claimed twice),
 *  - its stored bytes start with that format's signature and it is within the size limit.
 * A file that fails is refused. If storage can't be reached for the byte check the file is
 * still attached (it sits in the studio's artwork review queue) and the gap is logged.
 */
async function verifyFiles(sr, files, fetchImpl) {
  const accepted = [];
  for (const file of files) {
    const ext = fileExtension(file.file_name);
    const allowed = ACCEPTED_UPLOADS[file.file_type ?? ""];
    if (!allowed || !allowed.includes(ext)) throw refusal(400, `${file.file_name} isn't a supported format.`);

    const existing = await sr.entities.ProjectFile.filter({ file_uri: file.file_uri });
    if ((Array.isArray(existing) ? existing : existing?.items ?? []).length) throw refusal(400, `${file.file_name} is already attached to another project.`);

    let verified = "unchecked";
    try {
      const { bytes, length } = await readHead(sr, file.file_uri, fetchImpl);
      if (!matchesSignature(ext, bytes)) throw refusal(400, `${file.file_name} doesn't match its file type.`);
      if (length > MAX_FILE_BYTES) throw refusal(400, `${file.file_name} is larger than 15MB.`);
      verified = "verified";
    } catch (error) {
      if (error?.status === 400) throw error;
      verified = `unchecked: ${String(error?.message ?? error).slice(0, 120)}`;
    }
    accepted.push({ ...file, ext, verified });
  }
  return accepted;
}

function refusal(status, message) {
  return Object.assign(new Error(message), { status });
}

/* ------------------------------------------------------------------ */
/* Public: landing intake submission                                    */
/* ------------------------------------------------------------------ */

const deadlineText = (data) =>
  data.deadline_kind === "fixed_date"
    ? `${longDay(data.requested_date)} (requested, not confirmed)${data.deadline_is_event ? " — tied to a fixed event" : ""}`
    : (DEADLINE_KINDS.find((k) => k.value === data.deadline_kind)?.label ?? "");

function buildLandingBrief(data, contact) {
  const forWhom = [AUDIENCE_LABEL[data.audience], data.organization_name].filter(Boolean).join(" — ");
  const printingMethod = printingMethodFor(data);
  // Reply by phone when that is the only way to reach them, whatever the preference field says.
  const byPhone = contact.kind === "phone" || (data.preferred_contact === "phone" && Boolean(data.phone));
  const services = (data.services ?? []).map((s) => SERVICE_LABEL[s] ?? s);
  const development = [
    DEVELOPMENT_GOAL_LABEL[data.development_goal],
    // Samples asked for and the production quantity that may follow are two different numbers.
    data.sample_quantity ? `${data.sample_quantity} sample${data.sample_quantity === 1 ? "" : "s"}` : "",
    (data.development_evaluate ?? []).map((e) => EVALUATION_LABEL[e] ?? e).join(", "),
    data.development_future_quantity
      ? `later quantity ${QUANTITY_BAND_LABEL[data.development_future_quantity] ?? data.development_future_quantity}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return [
    `Project type — ${PROJECT_TYPE_LABEL[data.project_type] ?? data.project_type}`,
    forWhom ? `For — ${forWhom}` : "",
    data.garments.length ? `Garments — ${[...data.garments, data.garment_note].filter(Boolean).join(", ")}` : "",
    `Quantity — ${intakeQuantityLabel(data)}${data.sample_first ? " (sample or prototype first)" : ""}`,
    data.low_volume_reason
      ? `Below the usual minimum because — ${LOW_VOLUME_LABEL[data.low_volume_reason] ?? data.low_volume_reason}`
      : "",
    services.length ? `ORA to handle — ${services.join(", ")}` : "",
    printingMethod ? `Printing method — ${PRINTING_METHOD_LABEL[printingMethod]}` : "",
    data.process_stage ? `Stage — ${PROCESS_STAGE_LABEL[data.process_stage] ?? data.process_stage}` : "",
    development ? `Development — ${development}` : "",
    data.reorder_reference ? `Previous project — ${data.reorder_reference}` : "",
    (data.reorder_changes ?? []).length
      ? `Changing — ${data.reorder_changes.map((c) => REORDER_CHANGE_LABEL[c] ?? c).join(" ")}`
      : "",
    data.design_count ? `Separate designs — ${DESIGN_COUNT_LABEL[data.design_count] ?? data.design_count}` : "",
    data.deadline_kind ? `Timing — ${deadlineText(data)}` : "",
    // Delivery is settled with the studio after the quote, so it only earns a line when a method
    // was actually recorded.
    data.fulfilment_method && data.fulfilment_method !== "undecided"
      ? `Delivery — ${FULFILMENT_LABEL[data.fulfilment_method] ?? "Still determining"}`
      : "",
    data.files.length ? `Files — ${data.files.map((f) => f.file_name).join(", ")}` : "",
    data.details.trim() ? `Details — ${data.details.trim()}` : "",
    `Reply by — ${byPhone ? `phone (${data.phone || contact.value})` : `email (${contact.value})`}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * The submission itself, independent of the HTTP layer so it can be tested with a
 * stand-in Base44 client. `sr` is the service-role client; `data` is already validated.
 */
export async function processLandingIntake(sr, data, { origin = "", fetchImpl = fetch, holdEmails = false, user = null, now = Date.now() } = {}) {
  if (data.honeypot) throw refusal(400, "Submission rejected");
  if (data.intake_seconds < MIN_HUMAN_SECONDS) throw refusal(400, "Submission rejected");

  const settings = await loadSettings(sr);
  if (settings.intake_open === false) {
    throw refusal(423, settings.intake_closed_message || "The studio is not accepting new projects right now.");
  }

  const existing = await sr.entities.Project.filter({ idempotency_key: data.idempotency_key });
  const prior = Array.isArray(existing) ? existing : existing?.items ?? [];
  if (prior.length) {
    return {
      project_code: prior[0].project_code,
      portal_ready: isOwner(user, prior[0]),
      reply_by_phone: prior[0].preferred_contact === "Phone",
      contact_kind: prior[0].client_email ? "email" : "phone",
      email_status: prior[0].email_status,
      response_hours: settings.response_hours,
      business_hours: settings.business_hours,
      next_step: nextStepFor(prior[0].qualification),
      duplicate: true,
    };
  }

  const contact = parseContact(data.email || data.contact);
  const twin = await recentTwin(sr, contact, data, now);
  if (twin) {
    return {
      project_code: twin.project_code,
      portal_ready: isOwner(user, twin),
      reply_by_phone: twin.preferred_contact === "Phone",
      contact_kind: contact.kind,
      email_status: twin.email_status,
      response_hours: settings.response_hours,
      business_hours: settings.business_hours,
      next_step: nextStepFor(twin.qualification),
      duplicate: true,
    };
  }

  // Qualification is computed here, on the server, from the answers — never trusted from the
  // browser. It advises the studio; it never rejects, prices or approves the project.
  const qualification = qualify(data, settings);
  const nextStep = nextStepFor(qualification.outcome);
  const nextStepMessage = nextStepCopy(qualification.outcome);
  const files = await verifyFiles(sr, data.files, fetchImpl);
  // The project joins a portal account only when ownership of the address is shown: here, by
  // submitting while signed in as that same address. Otherwise the confirmation email carries a
  // single-use claim link, and until it is used the project appears in nobody's portal.
  const signedInMatch = contact.kind === "email" && !!user?.email && String(user.email).toLowerCase() === contact.value;
  const replyByPhone = contact.kind === "phone" || (data.preferred_contact === "phone" && Boolean(data.phone));
  const name = data.name.trim();
  const organization = data.organization_name.trim();
  const qtyLabel = intakeQuantityLabel(data);
  const exact = data.quantity_undecided ? null : (data.quantity_exact ?? null);
  const typeLabel = PROJECT_TYPE_LABEL[data.project_type] ?? "Project";
  const projectCode = await nextProjectCode(sr);
  const title = `${organization || name} — ${typeLabel}`;
  const owner = settings.default_owner_email || settings.studio_email || "";
  const dueDate = addBusinessHours(settings.response_hours);
  const brief = buildLandingBrief(data, contact);

  const project = await sr.entities.Project.create({
    project_code: projectCode,
    title,
    purpose: data.project_type,
    involvement: data.involvement,
    status: "inquiry_received",
    priority: "normal",
    client_name: name,
    client_email: contact.kind === "email" ? contact.value : "",
    client_phone: data.phone.trim() || (contact.kind === "phone" ? contact.value : ""),
    preferred_contact: replyByPhone ? "Phone" : "Email",
    description: data.details.trim(),
    garment_categories: data.garments,
    garment_note: data.garment_note || "",
    quantity_range: qtyLabel,
    order_type: ["organization", "brand", "team"].includes(data.audience) ? "organization" : data.audience === "personal" ? "individual" : undefined,
    audience: data.audience || "",
    organization_name: organization,
    ...(exact ? { quantity_exact: exact } : {}),
    quantity_undecided: !!data.quantity_undecided,
    quantity_band: data.quantity_band || "",
    sample_first: !!data.sample_first,
    low_volume_reason: data.low_volume_reason || "",
    design_count: data.design_count || "",
    services: data.services ?? [],
    process_stage: data.process_stage || "",
    development_goal: data.development_goal || "",
    development_evaluate: data.development_evaluate ?? [],
    development_future_quantity: data.development_future_quantity || "",
    sample_quantity: data.sample_quantity ?? null,
    // Recorded as "to_be_determined" when printing was chosen without a method: the studio decides.
    printing_method: printingMethodFor(data),
    reorder_reference: data.reorder_reference || "",
    reorder_prior_email: data.reorder_prior_email || "",
    reorder_changes: data.reorder_changes ?? [],
    deadline_kind: data.deadline_kind || "",
    deadline_is_event: !!data.deadline_is_event,
    decoration_methods: data.decoration_methods ?? [],
    fulfilment_method: data.fulfilment_method || "undecided",
    target_date: data.requested_date || "",
    artwork_status: files.length ? "Files attached at intake" : "",
    client_summary: brief,
    internal_notes: "Source: landing intake",
    owner_email: owner,
    // Qualification advises the studio; production status stays exactly as the workflow owns it.
    qualification: qualification.outcome,
    qualification_reason: qualification.reason,
    qualification_missing: qualification.missing,
    qualification_next_action: qualification.nextAction,
    qualification_guideline: qualification.guideline,
    consultation_recommended: qualification.consultationRecommended,
    manual_review_required: qualification.manualReviewRequired,
    qualification_computed_at: new Date(now).toISOString(),
    next_action: qualification.nextAction || "Review inquiry and confirm scope",
    next_action_due: dueDate,
    submitted_at: new Date(now).toISOString(),
    intake_seconds: data.intake_seconds,
    ...(data.campaign ? { inquiry_campaign: data.campaign } : {}),
    file_count: files.length,
    email_status: "pending",
    idempotency_key: data.idempotency_key,
    client_link_status: signedInMatch ? "confirmed" : "pending",
    ...(signedInMatch ? { client_confirmed_at: new Date(now).toISOString(), client_confirmed_via: "signed_in_submission" } : {}),
  });

  if (data.garments.length) {
    await sr.entities.ProjectLineItem.bulkCreate(
      data.garments.map((garment, index) => ({
        project_id: project.id,
        project_code: projectCode,
        garment_category: garment,
        // One garment: the whole count is its count. Several: the split is settled at quoting.
        quantity: data.garments.length === 1 ? (exact ? String(exact) : qtyLabel) : "",
        notes:
          garment === "Other" && data.garment_note
            ? data.garment_note
            : data.garments.length > 1
              ? `Part of ${qtyLabel.toLowerCase()} in total`
              : "",
        sort_order: index,
      })),
    );
  }

  if (files.length) {
    await sr.entities.ProjectFile.bulkCreate(
      files.map((file) => ({
        project_id: project.id,
        project_code: projectCode,
        file_uri: file.file_uri,
        file_name: file.file_name,
        file_type: file.file_type,
        kind: ["pdf"].includes(file.ext)
          ? "document"
          : /logo|brand|mark/i.test(file.file_name)
            ? "logo"
            : "inspiration",
        uploaded_by_name: name,
        review_status: "pending",
      })),
    );
    const unchecked = files.filter((f) => f.verified !== "verified");
    if (unchecked.length) {
      await logAutomation(sr, {
        event: "intake_file_check",
        status: "failed",
        message: `Byte check skipped for ${unchecked.map((f) => `${f.file_name} (${f.verified})`).join("; ")}`,
        project,
      });
    }
  }

  await sr.entities.ProjectActivity.create({
    project_id: project.id,
    project_code: projectCode,
    type: "submission",
    title: "Project request submitted",
    body: brief,
    actor_name: name,
    visible_to_client: true,
  });

  await sr.entities.StudioTask.create({
    project_id: project.id,
    project_code: projectCode,
    title: `Review new inquiry — ${title}`,
    notes: [
      `Reply by ${replyByPhone ? `phone (${data.phone || contact.value})` : `email (${contact.value})`}.`,
      `Quantity: ${qtyLabel}.`,
      `Recommendation: ${qualification.reason}`,
      qualification.missing.length ? `Missing: ${qualification.missing.join("; ")}.` : "",
      data.requested_date ? `Requested by ${longDay(data.requested_date)}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    assignee_email: owner,
    due_date: dueDate,
    priority: "high",
    status: "open",
  });

  const garments = [...data.garments, data.garment_note].filter(Boolean).join(", ") || "To be discussed with the studio";

  // Lead notification to the studio — always, whichever contact method the client chose.
  if (settings.studio_email) {
    await sendAndLog(sr, {
      hold: holdEmails,
      to: settings.studio_email,
      template_name: "StudioInquiryAlert",
      variables: {
        project_code: projectCode,
        project_title: title,
        client_name: name,
        organization: organization || "Individual client",
        email: contact.kind === "email" ? contact.value : "Not provided — reply by phone",
        phone: project.client_phone || "Not provided",
        reply_method: replyByPhone ? "Call" : "Email",
        purpose: typeLabel,
        garments,
        quantity: qtyLabel,
        timeline: data.requested_date ? `Requested by ${longDay(data.requested_date)} (not yet confirmed)` : "No date requested",
        budget: "Not requested at intake",
        summary: brief,
        studio_url: origin ? `${origin}/studio/projects/${projectCode}` : "",
        app_name: "ORA Collective Studios",
      },
      event: "studio_inquiry_alert_email",
      project,
    });
  } else {
    await logAutomation(sr, {
      event: "studio_inquiry_alert_email",
      status: "failed",
      message: "No studio notification email configured in Studio settings",
      project,
    });
  }

  // Confirmation to the client — by email when they gave one.
  let emailStatus = "not_applicable";
  if (contact.kind === "email") {
    const projectPath = `/projects/${projectCode}`;
    let portalUrl = "";
    if (origin) {
      portalUrl = signedInMatch
        ? `${origin}${projectPath}`
        : `${origin}/projects/claim?t=${await issueClaim(sr, project, { email: contact.value, purpose: "confirm", command_id: `intake-${data.idempotency_key}`, created_by: "intake" })}&next=${encodeURIComponent(projectPath)}`;
    }
    const sent = await sendAndLog(sr, {
      hold: holdEmails,
      to: contact.value,
      template_name: "InquiryConfirmation",
      variables: {
        first_name: emailFirstName(name),
        project_code: projectCode,
        project_title: emailProjectTitle(title),
        purpose: typeLabel,
        garments,
        quantity: qtyLabel,
        timeline: data.requested_date
          ? `You asked for ${longDay(data.requested_date)}; we'll confirm the date with you`
          : "To be confirmed with the studio",
        response_window: `within ${settings.response_hours} business hours`,
        business_hours: settings.business_hours,
        portal_url: portalUrl,
        next_step: `${nextStepMessage.title} ${nextStepMessage.body}`,
        app_name: "ORA Collective Studios",
      },
      event: "inquiry_confirmation_email",
      project,
    });
    emailStatus = sent.status === "sent" ? "sent" : "failed";
    await sr.entities.Project.update(project.id, { email_status: emailStatus });
  }

  return {
    project_code: projectCode,
    contact_kind: contact.kind,
    email_status: emailStatus,
    response_hours: settings.response_hours,
    business_hours: settings.business_hours,
    next_step: nextStep,
    portal_ready: signedInMatch,
    reply_by_phone: replyByPhone,
    duplicate: false,
  };
}