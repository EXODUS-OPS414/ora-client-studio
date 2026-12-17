// One chronological communication timeline for a project: client updates, action requests and
// their outcomes, portal messages, internal notes, phone follow-ups and the delivery status of
// the email each one produced. A delivery is attached to the message that generated it, never
// listed a second time on its own; only a delivery with no matching message stands alone.
// Pure data in, pure data out — safe on the server and in the browser.

export const COMMUNICATION_LABEL = {
  studio_update: "Client update",
  internal_note: "Internal note",
  client_action_requested: "Action requested",
  client_action_resolved: "Action resolved",
  client_action_cancelled: "Action cancelled",
  phone_follow_up: "Phone follow-up",
  client_message: "Client message",
  client_email_confirmed: "Email confirmed",
  email_reply: "Client email reply",
  email: "Email",
};

// Only these event types belong on the communication timeline; everything else (status changes,
// payments, production) stays in the project's full history.
const COMMUNICATION_TYPES = new Set(Object.keys(COMMUNICATION_LABEL).filter((type) => type !== "email"));

export function buildCommunicationTimeline({ events = [], messages = [], deliveries = [] } = {}) {
  const byEvent = new Map();
  const unmatched = [];
  const known = new Set(events.map((event) => event.id));
  for (const delivery of deliveries) {
    if (delivery.event_id && known.has(delivery.event_id)) {
      if (!byEvent.has(delivery.event_id)) byEvent.set(delivery.event_id, []);
      byEvent.get(delivery.event_id).push(delivery);
    } else {
      unmatched.push(delivery);
    }
  }

  const items = [];
  for (const event of events) {
    if (!COMMUNICATION_TYPES.has(event.type)) continue;
    const notes = byEvent.get(event.id) ?? [];
    const clientFacing = event.visible_to_client === true;
    items.push({
      id: `event-${event.id}`,
      kind: event.type,
      label: COMMUNICATION_LABEL[event.type] ?? "Update",
      at: event.occurred_at,
      // A private note shows its internal text; a client-visible one shows what the client saw.
      body: clientFacing ? event.client_summary || event.summary : event.summary,
      visibility: clientFacing ? "client" : "private",
      actor: event.actor_name || "",
      deliveries: notes,
    });
  }

  for (const message of messages) {
    items.push({
      id: `message-${message.id}`,
      message_id: message.id,
      kind: "message",
      label: COMMUNICATION_LABEL.client_message,
      at: message.created_date,
      body: message.message,
      visibility: "client",
      actor: message.name || "",
      source: message.source === "portal" ? "Project page" : "Website",
      handled: message.status === "handled",
      deliveries: [],
    });
  }

  for (const delivery of unmatched) {
    items.push({
      id: `delivery-${delivery.id}`,
      kind: "email",
      label: COMMUNICATION_LABEL.email,
      at: delivery.last_attempt_at || delivery.sent_at || delivery.created_date || "",
      body: `${delivery.subject || delivery.kind} → ${delivery.recipient || "no recipient"}`,
      visibility: delivery.audience === "client" ? "client" : "private",
      actor: "",
      deliveries: [delivery],
    });
  }

  return items.sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? "")));
}