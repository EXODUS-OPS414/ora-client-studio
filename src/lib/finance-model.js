// Money, as data. Pure and isomorphic: the server enforces these rules and stores a cached
// summary on the project; the studio and the client portal read the same functions, so a balance
// shown anywhere is computed one way.
//
// The ledger (ProjectPayment) holds three kinds of entry, all with positive amounts:
//   payment  money received from the client
//   refund   money returned to the client (never more than was received)
//   credit   an amount the studio forgives or applies (goodwill, overpayment kept as credit)
// A voided entry counts for nothing but stays in the history.

export const PAYMENT_TERMS = {
  deposit: { label: "Deposit, balance before release", short: "Deposit" },
  full_upfront: { label: "Full payment upfront", short: "Paid upfront" },
  net15: { label: "Net 15 (approved credit terms)", short: "Net 15", days: 15 },
  net30: { label: "Net 30 (approved credit terms)", short: "Net 30", days: 30 },
};
export const PAYMENT_TERM_KEYS = Object.keys(PAYMENT_TERMS);
export const NET_TERMS = ["net15", "net30"];
export const isNetTerms = (terms) => NET_TERMS.includes(terms);

export const PAYMENT_METHODS = {
  square: "Square",
  card: "Card",
  cash: "Cash",
  check: "Check",
  bank_transfer: "Bank transfer",
  other: "Other",
};
export const PAYMENT_METHOD_KEYS = Object.keys(PAYMENT_METHODS);

export const COST_CATEGORIES = {
  garments: "Garments / blanks",
  decoration: "Decoration (embroidery, printing)",
  digitization: "Digitization / setup",
  shipping: "Shipping",
  fulfillment: "Packing & fulfillment",
  other: "Other",
};
export const COST_CATEGORY_KEYS = Object.keys(COST_CATEGORIES);

export const DEFAULT_DEPOSIT_PERCENT = 50;
export const DEFAULT_TARGET_MARGIN = 35;
const CENT = 0.005;

export const money = (value) => Math.round((Number(value) || 0) * 100) / 100;

export function policyFrom(settings = {}) {
  const deposit = Number(settings.default_deposit_percent);
  const margin = Number(settings.target_gross_margin);
  return {
    default_deposit_percent: Number.isFinite(deposit) && settings.default_deposit_percent !== null && settings.default_deposit_percent !== "" ? Math.min(100, Math.max(0, deposit)) : DEFAULT_DEPOSIT_PERCENT,
    target_gross_margin: Number.isFinite(margin) && settings.target_gross_margin !== null && settings.target_gross_margin !== "" ? Math.min(95, Math.max(0, margin)) : DEFAULT_TARGET_MARGIN,
    net_terms_enabled: settings.net_terms_enabled !== false,
  };
}

/* ------------------------------------------------------------------ */
/* Quote lines and totals                                              */
/* ------------------------------------------------------------------ */

// A line is either priced per unit (quantity × unit price) or a fixed total (a package price:
// "11 embroidered quarter-zips — $350.00"). A fixed line shows its total exactly; its unit price
// is only informative and never multiplied back, so there is no rounding gap to discount away.
export function lineAmount(line) {
  const quantity = Number(line.quantity) || 0;
  if (line.pricing === "fixed") return money(line.line_total);
  return money(quantity * money(line.unit_price));
}

export function normalizeLine(line) {
  const quantity = Number(line.quantity) || 0;
  if (line.pricing === "fixed") {
    const total = money(line.line_total);
    return {
      description: String(line.description ?? ""),
      quantity,
      pricing: "fixed",
      line_total: total,
      unit_price: quantity > 0 ? money(total / quantity) : 0, // informative only
      amount: total,
    };
  }
  const unit = money(line.unit_price);
  return { description: String(line.description ?? ""), quantity, pricing: "unit", unit_price: unit, amount: money(quantity * unit) };
}

// deposit: by terms. deposit terms use deposit_mode percent|amount; full_upfront asks for 100%;
// net terms ask for nothing up front.
export function quoteTotals(quote, settings = {}) {
  const policy = policyFrom(settings);
  const lines = (quote.line_items ?? []).map(normalizeLine);
  const subtotal = money(lines.reduce((sum, line) => sum + line.amount, 0));
  const discount = money(quote.discount);
  const shipping = money(quote.shipping);
  const tax = money(quote.tax);
  const total = money(subtotal - discount + shipping + tax);
  const terms = PAYMENT_TERM_KEYS.includes(quote.payment_terms) ? quote.payment_terms : "deposit";
  let depositPercent;
  let depositAmount;
  if (terms === "full_upfront") {
    depositPercent = 100;
    depositAmount = total;
  } else if (isNetTerms(terms)) {
    depositPercent = 0;
    depositAmount = 0;
  } else if (quote.deposit_mode === "amount") {
    depositAmount = Math.min(total, money(quote.deposit_amount));
    depositPercent = total > 0 ? Math.round((depositAmount / total) * 10000) / 100 : 0;
  } else {
    const raw = quote.deposit_percent;
    depositPercent = raw === undefined || raw === null || raw === "" ? policy.default_deposit_percent : Math.min(100, Math.max(0, Number(raw) || 0));
    depositAmount = money((total * depositPercent) / 100);
  }
  return {
    line_items: lines,
    subtotal,
    discount,
    shipping,
    tax,
    total,
    payment_terms: terms,
    deposit_mode: terms === "deposit" && quote.deposit_mode === "amount" ? "amount" : "percent",
    deposit_percent: depositPercent,
    deposit_amount: depositAmount,
  };
}

// True when the quote departs from the studio's standard policy (and so needs a reason).
export function termsException(quote, settings = {}) {
  const policy = policyFrom(settings);
  const totals = quoteTotals(quote, settings);
  if (isNetTerms(totals.payment_terms)) return "net_terms";
  if (totals.payment_terms === "full_upfront") return "";
  if (Math.abs(totals.deposit_percent - policy.default_deposit_percent) > 0.01 && totals.total > 0) return "deposit_differs";
  return "";
}

/* ------------------------------------------------------------------ */
/* Ledger and balances                                                 */
/* ------------------------------------------------------------------ */

const active = (entries) => (entries ?? []).filter((e) => e.status !== "voided");

export function ledgerTotals(entries) {
  const live = active(entries);
  const sum = (kind) => money(live.filter((e) => e.kind === kind).reduce((s, e) => s + money(e.amount), 0));
  return { paid: sum("payment"), refunded: sum("refund"), credited: sum("credit") };
}

// The financial position of a project. quote: the accepted quote (or null); terms come from the
// project when set there (an approved change after acceptance), else from the accepted quote.
export function financeSummary(project, { acceptedQuote = null, sentQuote = null, payments = [], now } = {}, settings = {}) {
  const terms = PAYMENT_TERM_KEYS.includes(project?.payment_terms) ? project.payment_terms : acceptedQuote?.payment_terms || "deposit";
  const approvedTotal = acceptedQuote ? money(acceptedQuote.total) : 0;
  const quotedTotal = sentQuote ? money(sentQuote.total) : approvedTotal;
  const { paid, refunded, credited } = ledgerTotals(payments);
  const netPaid = money(paid - refunded);
  const settled = money(netPaid + credited);
  const cancelled = project?.status === "cancelled";
  const balance = cancelled ? 0 : money(approvedTotal - settled);
  let depositRequired = 0;
  if (acceptedQuote) {
    const quoteTerms = acceptedQuote.payment_terms || "deposit";
    const standard = money((approvedTotal * policyFrom(settings).default_deposit_percent) / 100);
    if (terms === "full_upfront") depositRequired = approvedTotal;
    else if (isNetTerms(terms)) depositRequired = 0;
    else if (terms === quoteTerms && acceptedQuote.deposit_amount !== undefined && acceptedQuote.deposit_amount !== null) depositRequired = money(acceptedQuote.deposit_amount);
    else depositRequired = standard;
  }
  const depositMet = settled + CENT >= depositRequired;
  const paidInFull = acceptedQuote ? settled + CENT >= approvedTotal : false;
  const onTerms = isNetTerms(terms);
  let status = "not_due";
  if (cancelled && refunded > 0) status = "refunded";
  else if (!acceptedQuote) status = "not_due";
  else if (settled > approvedTotal + CENT) status = "overpaid";
  else if (paidInFull) status = "paid_in_full";
  else if (onTerms) status = "on_terms";
  else if (!depositMet) status = "deposit_due";
  else status = "deposit_paid";
  const days = PAYMENT_TERMS[terms]?.days;
  const invoiceDue = onTerms && project?.delivered_at ? new Date(new Date(project.delivered_at).getTime() + days * 86400000).toISOString().slice(0, 10) : "";
  const overdue = !!invoiceDue && !paidInFull && invoiceDue < new Date(now ?? Date.now()).toISOString().slice(0, 10);
  return {
    terms,
    terms_label: PAYMENT_TERMS[terms]?.label ?? terms,
    quoted_total: quotedTotal,
    approved_total: approvedTotal,
    paid,
    refunded,
    credited,
    net_paid: netPaid,
    balance_due: Math.max(0, balance),
    overpaid_by: balance < -CENT ? money(-balance) : 0,
    deposit_required: depositRequired,
    deposit_outstanding: Math.max(0, money(depositRequired - settled)),
    deposit_met: !!acceptedQuote && depositMet,
    paid_in_full: paidInFull,
    on_terms: onTerms,
    status,
    invoice_due_date: invoiceDue,
    overdue,
    // Production may start once the deposit (or full payment) is in, or on approved credit terms.
    production_allowed: !!acceptedQuote && (depositMet || onTerms),
    // Shipping, pickup and completion: the balance must be settled, unless credit terms were approved.
    release_allowed: !!acceptedQuote && (paidInFull || onTerms),
  };
}

// What the project record caches, so lists and queues need no ledger reads.
export const financeCache = (summary) => ({
  approved_total: summary.approved_total,
  paid_total: summary.net_paid,
  refunded_total: summary.refunded,
  credit_total: summary.credited,
  balance_due: summary.balance_due,
  deposit_required: summary.deposit_required,
  payment_status: summary.status,
  invoice_due_date: summary.invoice_due_date,
});

export function releaseGap(summary) {
  if (summary.release_allowed) return "";
  if (!summary.approved_total) return "no accepted quote";
  return `balance of ${formatMoney(summary.balance_due)} must be paid before the order is released (or approve credit terms)`;
}

/* ------------------------------------------------------------------ */
/* Profitability (internal only)                                       */
/* ------------------------------------------------------------------ */

// revenue: what the studio earns on the project, excluding tax it collects. A cancelled project
// earns what it kept. costs: supplier orders (their cost) plus other recorded costs.
export function profitability({ project, acceptedQuote, payments = [], costs = [], supplierOrders = [] }, settings = {}) {
  const policy = policyFrom(settings);
  const { paid, refunded, credited } = ledgerTotals(payments);
  const tax = money(acceptedQuote?.tax);
  const revenue = project?.status === "cancelled"
    ? money(Math.max(0, paid - refunded - Math.min(tax, Math.max(0, paid - refunded))))
    : money((acceptedQuote ? money(acceptedQuote.total) : 0) - tax - credited);
  const byCategory = Object.fromEntries(COST_CATEGORY_KEYS.map((key) => [key, 0]));
  for (const cost of (costs ?? []).filter((c) => c.status !== "removed")) {
    const key = COST_CATEGORY_KEYS.includes(cost.category) ? cost.category : "other";
    byCategory[key] = money(byCategory[key] + money(cost.amount));
  }
  for (const order of (supplierOrders ?? []).filter((o) => o.status !== "cancelled" && Number(o.cost) > 0)) {
    const key = { garments: "garments", decoration: "decoration", digitization: "digitization", packaging: "fulfillment" }[order.role] ?? "other";
    byCategory[key] = money(byCategory[key] + money(order.cost));
  }
  const totalCost = money(Object.values(byCategory).reduce((s, v) => s + v, 0));
  // With no cost recorded the profit is unknown, not 100%: report it as incomplete (null).
  const costsRecorded = totalCost > 0;
  const grossProfit = costsRecorded ? money(revenue - totalCost) : null;
  const margin = costsRecorded && revenue > 0 ? Math.round((grossProfit / revenue) * 1000) / 10 : null;
  const below = margin !== null && totalCost > 0 && margin + 0.05 < policy.target_gross_margin;
  return {
    revenue,
    costs: byCategory,
    total_cost: totalCost,
    costs_recorded: costsRecorded,
    gross_profit: grossProfit,
    gross_margin: margin,
    target_margin: policy.target_gross_margin,
    below_target: below,
    exception_reason: project?.margin_exception_reason || "",
  };
}

// The quote builder's projection from estimated costs.
export function projectedMargin(total, tax, estimated = {}, settings = {}) {
  const policy = policyFrom(settings);
  const revenue = money((Number(total) || 0) - (Number(tax) || 0));
  const cost = money(COST_CATEGORY_KEYS.reduce((s, key) => s + money(estimated?.[key]), 0));
  const margin = revenue > 0 && cost > 0 ? Math.round(((revenue - cost) / revenue) * 1000) / 10 : null;
  return { revenue, cost, profit: money(revenue - cost), margin, target: policy.target_gross_margin, below_target: margin !== null && margin + 0.05 < policy.target_gross_margin };
}

/* ------------------------------------------------------------------ */
/* Client-safe view                                                    */
/* ------------------------------------------------------------------ */

const RELEASE_WORDING = { shipping: "before your order ships", pickup: "before pickup" };

export function clientFinance(summary, project) {
  const release = RELEASE_WORDING[project?.fulfilment_method] ?? "before your order ships or is picked up";
  let headline = "";
  if (!summary.approved_total) headline = "";
  else if (summary.status === "paid_in_full" || summary.status === "overpaid") headline = "Paid in full. Thank you.";
  else if (summary.status === "on_terms")
    headline = summary.invoice_due_date
      ? `Balance of ${formatMoney(summary.balance_due)} due by ${summary.invoice_due_date} (${PAYMENT_TERMS[summary.terms].short}).`
      : `Balance of ${formatMoney(summary.balance_due)} on ${PAYMENT_TERMS[summary.terms].short} terms, due ${PAYMENT_TERMS[summary.terms].days} days after delivery.`;
  else if (summary.status === "deposit_due")
    headline = summary.terms === "full_upfront"
      ? `Payment of ${formatMoney(summary.deposit_outstanding)} is due before production starts.`
      : `Deposit of ${formatMoney(summary.deposit_outstanding)} is due before production starts.`;
  else if (summary.status === "deposit_paid") headline = `Deposit received. Balance of ${formatMoney(summary.balance_due)} is due ${release}.`;
  else if (summary.status === "refunded") headline = `Refunded ${formatMoney(summary.refunded)}.`;
  return {
    terms_label: summary.terms_label,
    approved_total: summary.approved_total,
    paid: summary.net_paid,
    refunded: summary.refunded,
    credited: summary.credited,
    balance_due: summary.balance_due,
    deposit_required: summary.deposit_required,
    deposit_outstanding: summary.deposit_outstanding,
    status: summary.status,
    invoice_due_date: summary.invoice_due_date,
    headline,
    due_now: summary.status === "deposit_due" ? summary.deposit_outstanding : summary.status === "deposit_paid" && project?.status && ["quality_inspection", "delivery"].includes(project.status) ? summary.balance_due : 0,
  };
}

export function formatMoney(value, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(Number(value) || 0);
  } catch {
    return `${currency} ${(Number(value) || 0).toFixed(2)}`;
  }
}
