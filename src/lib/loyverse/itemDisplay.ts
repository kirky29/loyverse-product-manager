/** Helpers to read Loyverse item payloads with alternate field names. */

export function getItemDescription(item: Record<string, unknown>): string | null {
  const d =
    item.description ??
    item.item_description ??
    item.long_description ??
    item.notes;
  if (typeof d === "string" && d.trim()) return d;
  return null;
}

export function getItemAvailableForSale(item: Record<string, unknown>): boolean | null {
  if (typeof item.item_available_for_sale === "boolean") {
    return item.item_available_for_sale;
  }
  if (typeof item.available_for_sale === "boolean") {
    return item.available_for_sale;
  }
  return null;
}

export function getCompositeItem(item: Record<string, unknown>): boolean | null {
  if (typeof item.composite_item === "boolean") return item.composite_item;
  return null;
}

export function getPosSummary(item: Record<string, unknown>): string | null {
  const parts: string[] = [];
  const t =
    (item.representation_type as string) ??
    (item.pos_representation as string) ??
    (item.pos_representation_type as string);
  if (t) parts.push(`Type: ${t}`);
  const c = (item.pos_color as string) ?? (item.color as string);
  if (c) parts.push(`Color: ${c}`);
  const s = (item.pos_shape as string) ?? (item.shape as string);
  if (s) parts.push(`Shape: ${s}`);
  return parts.length ? parts.join(" · ") : null;
}

/** Keys rendered in structured sections — remainder shown under “Additional fields”. */
export const STRUCTURED_ITEM_KEYS = new Set([
  "id",
  "handle",
  "item_name",
  "reference_id",
  "category_id",
  "image_url",
  "description",
  "item_description",
  "long_description",
  "notes",
  "options",
  "track_stock",
  "sold_by_weight",
  "composite_item",
  "item_available_for_sale",
  "available_for_sale",
  "pos_representation",
  "representation_type",
  "pos_representation_type",
  "pos_color",
  "pos_shape",
  "color",
  "shape",
  "variants",
  "created_at",
  "updated_at",
  "deleted_at",
  "_syncedAt",
]);

export function formatUnknownValue(value: unknown, depth = 0): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (depth > 3) return "[…]";
  try {
    return JSON.stringify(value, null, 0);
  } catch {
    return String(value);
  }
}

export function getAdditionalTopLevelFields(
  item: Record<string, unknown>,
): Array<{ key: string; value: string }> {
  const out: Array<{ key: string; value: string }> = [];
  for (const [key, value] of Object.entries(item)) {
    if (STRUCTURED_ITEM_KEYS.has(key)) continue;
    out.push({ key, value: formatUnknownValue(value, 0) });
  }
  out.sort((a, b) => a.key.localeCompare(b.key));
  return out;
}
