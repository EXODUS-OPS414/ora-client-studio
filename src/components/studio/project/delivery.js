// Delivery is settled before a quote is approved, not discovered after it. Two things can go
// wrong quietly: a shipped order quoted without its delivery cost, and a method nobody chose.
// Both are the studio's call, so this only decides whether the studio has made one.

/** True when the quote accounts for delivery: charged on it, or stated to be included/separate. */
export function deliveryReady({ method, shipping, acknowledged }) {
  if (method === "pickup") return true;
  // A cost on the quote settles it whatever the method says.
  if (Number(shipping) > 0) return true;
  return acknowledged === true;
}

/**
 * What the quote builder tells the studio about delivery.
 *   { tone: "settled" | "open", text, needsAcknowledgment, acknowledgment }
 */
export function deliveryNotice({ method, shipping }) {
  const charged = Number(shipping) > 0;
  if (method === "pickup") {
    return {
      tone: "settled",
      text: "Local pickup. No delivery charge is added to this quote.",
      needsAcknowledgment: false,
      acknowledgment: "",
    };
  }
  if (method === "shipping") {
    return charged
      ? {
          tone: "settled",
          text: "This order ships, and the delivery cost above is charged to the client.",
          needsAcknowledgment: false,
          acknowledgment: "",
        }
      : {
          tone: "open",
          text: "This order ships. Enter the delivery cost in Shipping, or confirm it is already included in the prices above.",
          needsAcknowledgment: true,
          acknowledgment: "Delivery is included in the line prices above.",
        };
  }
  return charged
    ? {
        tone: "settled",
        text: "The delivery cost above is charged to the client. Record shipping or pickup in Production → Dates and delivery before the order is released.",
        needsAcknowledgment: false,
        acknowledgment: "",
      }
    : {
        tone: "open",
        text: "The delivery method isn't recorded yet. Choose shipping or pickup in Production → Dates and delivery, or confirm delivery is quoted separately.",
        needsAcknowledgment: true,
        acknowledgment: "Delivery will be quoted separately once the method is decided.",
      };
}