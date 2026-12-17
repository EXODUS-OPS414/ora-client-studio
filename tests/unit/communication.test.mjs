// The studio's communication actions: the three separate actions, the preview that must match the
// delivered email, the consolidated timeline, phone follow-up, and save-versus-delivery status.
import assert from "node:assert/strict";
import test from "node:test";
import { runCommand, retryDelivery } from "../../src/lib/workflow.server.js";
import { composeActionRequest, composeClientUpdate } from "../../src/lib/client-message.server.js";
import { renderEmail } from "../../src/lib/notification-email.server.js";
import {
  buildCommunicationTimeline,
  filterTimeline,
  pendingActionIds,
  timelineFilterCount,
} from "../../src/lib/communication-timeline.js";
import { cmd, fakeBase44, seedProject, studio } from "./support.mjs";

const run = (sr, project, command, input, commandId = cmd()) =>
  runCommand(sr, { actor: studio, command, project, input, command_id: commandId });

const eventsOf = (sr, project) => sr.entities.ProjectEvent.filter({ project_id: project.id });
const deliveriesOf = (sr, project) => sr.entities.NotificationDelivery.filter({ project_id: project.id });

test("a client update is customer-visible, emailed once, and recorded as a delivery", async () => {
  const { sr, emails } = fakeBase44();
  const project = await seedProject(sr);
  const result = await run(sr, project, "post_update", { message: "The fabric has arrived.", visible_to_client: true, send_email: true });
  assert.equal(result.ok, true);
  assert.equal(emails.length, 1);
  assert.match(emails[0].subject, new RegExp(project.project_code));
  assert.match(emails[0].body, /The fabric has arrived/);

  const [event] = await eventsOf(sr, project);
  assert.equal(event.type, "studio_update");
  assert.equal(event.visible_to_client, true);
  const [delivery] = await deliveriesOf(sr, project);
  assert.equal(delivery.status, "sent");
  assert.equal(delivery.event_id, event.id);
});

test("repeated clicks on one update send one email", async () => {
  const { sr, emails } = fakeBase44();
  const project = await seedProject(sr);
  const id = cmd();
  await run(sr, project, "post_update", { message: "One message only.", visible_to_client: true, send_email: true }, id);
  const again = await run(sr, await sr.entities.Project.get(project.id), "post_update", { message: "One message only.", visible_to_client: true, send_email: true }, id);
  assert.equal(again.replayed, true);
  assert.equal(emails.length, 1);
  assert.equal((await eventsOf(sr, project)).length, 1);
});

test("an internal note is private and never notifies the client", async () => {
  const { sr, emails } = fakeBase44();
  const project = await seedProject(sr);
  await run(sr, project, "internal_note", { message: "Supplier says the blanks ship late." });
  assert.equal(emails.length, 0);
  const [event] = await eventsOf(sr, project);
  assert.equal(event.type, "internal_note");
  assert.equal(event.visible_to_client, false);
  assert.equal(event.client_summary, "");
  assert.equal((await deliveriesOf(sr, project)).length, 0);
});

test("a client action request is recorded as outstanding with its deadline and emailed", async () => {
  const { sr, emails } = fakeBase44();
  const project = await seedProject(sr);
  await run(sr, project, "request_client_action", { request: "Confirm the size run", due_date: "2026-12-20" });

  const [action] = await sr.entities.ClientActionRequest.filter({ project_id: project.id });
  assert.equal(action.status, "outstanding");
  assert.equal(action.due_date, "2026-12-20");
  assert.equal(action.request, "Confirm the size run");
  assert.equal(emails.length, 1);
  assert.match(emails[0].body, /Confirm the size run/);
  assert.match(emails[0].body, /2026-12-20/);

  const [event] = await eventsOf(sr, project);
  assert.equal(event.type, "client_action_requested");
  assert.equal(event.visible_to_client, true);
});

test("resolving a request keeps the record and its resolution, and cannot be resolved twice", async () => {
  const { sr } = fakeBase44();
  const project = await seedProject(sr);
  await run(sr, project, "request_client_action", { request: "Approve the artwork" });
  const [action] = await sr.entities.ClientActionRequest.filter({ project_id: project.id });

  await run(sr, await sr.entities.Project.get(project.id), "resolve_client_action", { action_id: action.id, resolution: "Approved by email on 15 Dec" });
  const resolved = await sr.entities.ClientActionRequest.get(action.id);
  assert.equal(resolved.status, "resolved");
  assert.equal(resolved.resolution_note, "Approved by email on 15 Dec");
  assert.ok(resolved.resolved_at);

  const again = await run(sr, await sr.entities.Project.get(project.id), "resolve_client_action", { action_id: action.id, resolution: "again" });
  assert.equal(again.ok, false);
  assert.equal(again.code, "invalid_subject");
});

test("cancelling a request keeps the reason", async () => {
  const { sr } = fakeBase44();
  const project = await seedProject(sr);
  await run(sr, project, "request_client_action", { request: "Send the logo file" });
  const [action] = await sr.entities.ClientActionRequest.filter({ project_id: project.id });
  await run(sr, await sr.entities.Project.get(project.id), "cancel_client_action", { action_id: action.id, reason: "Client supplied a new brief instead" });
  const cancelled = await sr.entities.ClientActionRequest.get(action.id);
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.cancel_reason, "Client supplied a new brief instead");
});

test("a project with no email records the request without a doomed notification", async () => {
  const { sr, emails } = fakeBase44();
  const project = await seedProject(sr, { client_email: "" });
  const result = await run(sr, project, "request_client_action", { request: "Post the samples back" });
  assert.equal(result.ok, true);
  assert.equal(emails.length, 0);
  assert.equal((await deliveriesOf(sr, project)).length, 0);
  const [action] = await sr.entities.ClientActionRequest.filter({ project_id: project.id });
  assert.equal(action.status, "outstanding");
});

test("a phone follow-up is recorded privately and sends nothing", async () => {
  const { sr, emails } = fakeBase44();
  const project = await seedProject(sr, { client_email: "" });
  await run(sr, project, "log_phone_follow_up", {
    occurred_at: "2026-12-15T14:30:00Z",
    outcome: "Spoke to Jordan: sizes confirmed by text",
    notes: "Prefers calls after 4pm",
    next_follow_up_at: "2026-12-18",
  });
  assert.equal(emails.length, 0);
  const [call] = await sr.entities.PhoneFollowUp.filter({ project_id: project.id });
  assert.equal(call.outcome, "Spoke to Jordan: sizes confirmed by text");
  assert.equal(call.next_follow_up_at, "2026-12-18");
  assert.equal(call.notes, "Prefers calls after 4pm");
  const [event] = await eventsOf(sr, project);
  assert.equal(event.type, "phone_follow_up");
  assert.equal(event.visible_to_client, false);
});

test("a saved update with a failed email keeps the save and reports the failure", async () => {
  const { sr, emails, setEmailFails } = fakeBase44({ emailFails: true });
  const project = await seedProject(sr);
  const result = await run(sr, project, "post_update", { message: "Saved even if the email fails.", visible_to_client: true, send_email: true });
  assert.equal(result.ok, true);
  assert.equal(emails.length, 0);
  const [delivery] = await deliveriesOf(sr, project);
  assert.equal(delivery.status, "failed");
  assert.match(delivery.last_error, /provider down/);
  assert.equal((await eventsOf(sr, project)).length, 1);

  // A retry resends the stored message and never repeats the business action.
  setEmailFails(false);
  const retried = await retryDelivery(sr, { id: delivery.id, attempts: delivery.attempts });
  assert.equal(retried.ok, true);
  assert.equal(emails.length, 1);
  assert.equal((await eventsOf(sr, project)).length, 1);
});

test("the preview and the delivered email come from the same message", async () => {
  const { sr, emails } = fakeBase44();
  const project = await seedProject(sr);
  const studioEmail = "studio@example.test";

  const update = composeClientUpdate(project, { message: "Proofs are ready <to review>." }, { studioEmail });
  const previewHtml = renderEmail({ ...update, href: `https://oracollectivestudios.com/projects/${project.project_code}` });
  await run(sr, project, "post_update", { message: "Proofs are ready <to review>.", visible_to_client: true, send_email: true });

  assert.equal(emails[0].subject, update.subject);
  assert.equal(update.rows[0][1], project.project_code);
  assert.ok(emails[0].body.includes("Proofs are ready"));
  // User-entered text is escaped in both.
  assert.ok(previewHtml.includes("&lt;to review&gt;"));
  assert.ok(!previewHtml.includes("<to review>"));
  assert.ok(emails[0].body.includes("&lt;to review&gt;"));
  // The studio inbox is named as the reply route.
  assert.ok(emails[0].body.includes(studioEmail));

  const action = composeActionRequest(project, { request: "Confirm sizes", due_date: "2026-12-20" }, { studioEmail });
  assert.deepEqual(action.rows, [["Project reference", project.project_code], ["Please respond by", "2026-12-20"]]);
});

test("the timeline holds each message once, with its delivery attached", () => {
  const timeline = buildCommunicationTimeline({
    events: [
      { id: "e1", type: "studio_update", summary: "Update text", client_summary: "Update text", visible_to_client: true, actor_name: "Studio", occurred_at: "2026-12-10T10:00:00Z" },
      { id: "e2", type: "internal_note", summary: "Private chase", client_summary: "", visible_to_client: false, actor_name: "Studio", occurred_at: "2026-12-11T10:00:00Z" },
      { id: "e3", type: "status_changed", summary: "Moved to production", occurred_at: "2026-12-12T10:00:00Z" },
    ],
    messages: [{ id: "m1", message: "Any news?", name: "Client A", created_date: "2026-12-09T10:00:00Z", source: "portal", status: "new" }],
    deliveries: [
      { id: "d1", event_id: "e1", audience: "client", status: "sent", recipient: "client@example.test", subject: "An update", attempts: 1 },
      { id: "d2", event_id: "", audience: "client", status: "failed", recipient: "client@example.test", subject: "Older email", last_error: "provider down", created_date: "2026-12-08T10:00:00Z" },
    ],
  });

  const update = timeline.filter((item) => item.kind === "studio_update");
  assert.equal(update.length, 1);
  assert.equal(update[0].deliveries.length, 1);
  assert.equal(update[0].deliveries[0].id, "d1");
  assert.equal(update[0].visibility, "client");
  assert.equal(timeline.find((item) => item.kind === "internal_note").visibility, "private");
  assert.equal(timeline.find((item) => item.kind === "message").message_id, "m1");
  // Only the delivery with no matching message stands on its own.
  assert.equal(timeline.filter((item) => item.kind === "email").length, 1);
  // Production and payment events stay in the project's full history.
  assert.equal(timeline.some((item) => item.kind === "status_changed"), false);
  // Newest first.
  const times = timeline.map((item) => item.at);
  assert.deepEqual(times, [...times].sort().reverse());
});

test("the timeline filters separate internal notes, client updates and pending action requests", () => {
  const items = [
    { id: "event-e1", kind: "studio_update", subject_id: "", at: "2026-12-12T10:00:00Z" },
    { id: "event-e2", kind: "internal_note", subject_id: "", at: "2026-12-11T10:00:00Z" },
    { id: "event-e3", kind: "client_action_requested", subject_id: "a1", at: "2026-12-10T10:00:00Z" },
    { id: "event-e4", kind: "client_action_requested", subject_id: "a2", at: "2026-12-09T10:00:00Z" },
    { id: "event-e5", kind: "client_action_resolved", subject_id: "a2", at: "2026-12-08T10:00:00Z" },
    { id: "message-m1", kind: "message", subject_id: "", at: "2026-12-07T10:00:00Z" },
  ];

  // A request is pending until a resolution carries the same subject id.
  assert.deepEqual(pendingActionIds(items), new Set(["a1"]));
  assert.equal(timelineFilterCount(items, "internal"), 1);
  assert.equal(timelineFilterCount(items, "client"), 1);
  assert.equal(timelineFilterCount(items, "action"), 1);
  // No filter shows everything; two filters show their union, never less.
  assert.equal(filterTimeline(items, []).length, items.length);
  assert.deepEqual(
    filterTimeline(items, ["internal", "client"]).map((item) => item.kind),
    ["studio_update", "internal_note"],
  );
  // A request with no recorded subject id cannot be shown to be resolved, so it stays visible.
  assert.equal(filterTimeline([{ id: "event-x", kind: "client_action_requested", subject_id: "" }], ["action"]).length, 1);
});