// The garment catalogue: blanks the studio has already vetted, with the price ladder it quotes
// from. Pure and shared, so the studio screens and the quote builder always agree on a price.

export const CATALOG_CATEGORIES = {
  tee: "Tee",
  polo: "Polo",
  button_up: "Button-up",
  sweatshirt: "Sweatshirt",
  hoodie: "Hoodie",
  outerwear: "Outerwear",
  headwear: "Headwear",
  accessory: "Accessory",
  other: "Other",
};
export const CATALOG_CATEGORY_KEYS = Object.keys(CATALOG_CATEGORIES);

export const CATALOG_STATUSES = {
  approved: { label: "Approved", hint: "Vetted — quotable" },
  sampling: { label: "Sampling", hint: "Sourced — waiting on a sample" },
  retired: { label: "Retired", hint: "No longer quoted" },
};
export const CATALOG_STATUS_KEYS = Object.keys(CATALOG_STATUSES);

export const DECORATION_METHODS = {
  embroidery: "Embroidery",
  screen_printing: "Screen printing",
  dtf_printing: "DTF printing",
};
export const DECORATION_KEYS = Object.keys(DECORATION_METHODS);

const round = (value) => Math.round((Number(value) || 0) * 100) / 100;

/** The ladder, lowest quantity first. Tiers without a real minimum are dropped. */
export const sortTiers = (tiers = []) =>
  [...tiers].filter((tier) => Number(tier?.min_qty) > 0).sort((a, b) => Number(a.min_qty) - Number(b.min_qty));

/** The tier a quantity falls in: the highest minimum it reaches, else the smallest tier. */
export function tierFor(tiers, quantity) {
  const ladder = sortTiers(tiers);
  if (!ladder.length) return null;
  const qty = Number(quantity) || 0;
  return [...ladder].reverse().find((tier) => qty >= Number(tier.min_qty)) ?? ladder[0];
}

/** What the studio charges per piece: the tier's own price, or its cost marked up to the margin. */
export function priceForTier(tier, marginPercent) {
  if (!tier) return null;
  const set = Number(tier.unit_price);
  if (Number.isFinite(set) && set > 0) return round(set);
  const cost = Number(tier.unit_cost) || 0;
  if (!cost) return null;
  const margin = Math.min(95, Math.max(0, Number(marginPercent) || 0));
  return round(cost / (1 - margin / 100));
}

export const unitPriceFor = (garment, quantity) => priceForTier(tierFor(garment?.tiers, quantity), garment?.margin_percent);

export function unitCostFor(garment, quantity) {
  const tier = tierFor(garment?.tiers, quantity);
  return tier ? round(tier.unit_cost) : null;
}

/** The margin a tier actually carries once its price is known. */
export function marginForTier(tier, marginPercent) {
  const price = priceForTier(tier, marginPercent);
  const cost = Number(tier?.unit_cost) || 0;
  if (!price || !cost) return null;
  return Math.round(((price - cost) / price) * 100);
}

/** "24+ $18.40" — the ladder as one line of text. */
export function ladderLabel(garment) {
  return sortTiers(garment?.tiers)
    .map((tier) => {
      const price = priceForTier(tier, garment?.margin_percent);
      return `${Number(tier.min_qty)}+ ${price === null ? "—" : `$${price.toFixed(2)}`}`;
    })
    .join(" · ");
}