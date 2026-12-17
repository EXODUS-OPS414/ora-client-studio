import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { requireAdmin } from "@/lib/studio-core.server";
import { CATALOG_CATEGORY_KEYS, CATALOG_STATUS_KEYS, DECORATION_KEYS, sortTiers } from "@/lib/catalog";

const optionalText = (max) => z.string().max(max).optional().or(z.literal(""));

const tierSchema = z.object({
  min_qty: z.number().int().min(1).max(100000),
  unit_cost: z.number().min(0).max(100000),
  unit_price: z.number().min(0).max(100000).optional(),
});

const garmentInput = z.object({
  id: optionalText(60),
  name: z.string().trim().min(2).max(120),
  category: z.enum(CATALOG_CATEGORY_KEYS),
  description: optionalText(300),
  supplier: optionalText(120),
  status: z.enum(CATALOG_STATUS_KEYS),
  colors: z.array(z.string().trim().min(1).max(40)).max(24).optional(),
  sizes: z.array(z.string().trim().min(1).max(20)).max(30).optional(),
  tiers: z.array(tierSchema).min(1).max(12),
  margin_percent: z.number().min(0).max(95),
  decoration: z.array(z.enum(DECORATION_KEYS)).max(DECORATION_KEYS.length).optional(),
  lead_time_days: z.number().int().min(0).max(365).optional(),
  notes: optionalText(1000),
  sample_notes: optionalText(1000),
});

const asList = (page) => (Array.isArray(page) ? page : page?.items ?? []);

export const listCatalog = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    return asList(await sr.entities.GarmentCatalog.list("-created_date", 300));
  });

export const saveGarment = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(garmentInput)
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const fields = {
      name: data.name,
      category: data.category,
      description: data.description || "",
      supplier: data.supplier || "",
      status: data.status,
      colors: data.colors ?? [],
      sizes: data.sizes ?? [],
      tiers: sortTiers(data.tiers),
      margin_percent: data.margin_percent,
      decoration: data.decoration ?? [],
      lead_time_days: data.lead_time_days ?? null,
      notes: data.notes || "",
      sample_notes: data.sample_notes || "",
    };
    if (data.id) {
      const garment = await sr.entities.GarmentCatalog.update(data.id, fields);
      return { garment };
    }
    const garment = await sr.entities.GarmentCatalog.create(fields);
    return { garment };
  });

// Approving is the studio vouching for a garment after a sample: it records who and when, and it
// is the only way a sourced garment becomes quotable.
export const setGarmentStatus = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().min(3).max(60),
      status: z.enum(CATALOG_STATUS_KEYS),
      sample_notes: optionalText(1000),
    }),
  )
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const patch = { status: data.status };
    if (data.sample_notes !== undefined) patch.sample_notes = data.sample_notes;
    if (data.status === "approved") {
      patch.sample_approved_at = new Date().toISOString();
      patch.sample_approved_by = context.user.email;
    }
    const garment = await sr.entities.GarmentCatalog.update(data.id, patch);
    return { garment };
  });