import type { LoyverseCategory, LoyverseItem } from "@/lib/loyverse/types";

/** Remove Firestore-only fields before sending to Loyverse. */
export function stripFirestoreMetadata(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(stripFirestoreMetadata);
  }
  if (typeof obj === "object") {
    const o = { ...(obj as Record<string, unknown>) };
    delete o._syncedAt;
    for (const k of Object.keys(o)) {
      o[k] = stripFirestoreMetadata(o[k]) as unknown;
    }
    return o;
  }
  return obj;
}

/**
 * Remove empty string ids so Loyverse can assign new ids on create.
 */
export function stripEmptyIdsForCreate(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(stripEmptyIdsForCreate);
  }
  if (typeof obj === "object") {
    const o = { ...(obj as Record<string, unknown>) };
    for (const k of Object.keys(o)) {
      if (o[k] === "") {
        delete o[k];
      } else {
        o[k] = stripEmptyIdsForCreate(o[k]) as unknown;
      }
    }
    return o;
  }
  return obj;
}

export function unwrapItemResponse(data: unknown): LoyverseItem {
  if (data === null || data === undefined) {
    throw new Error("Empty response from Loyverse");
  }
  if (typeof data !== "object") {
    throw new Error("Invalid response from Loyverse");
  }
  const o = data as Record<string, unknown>;
  if (o.item && typeof o.item === "object") {
    return o.item as LoyverseItem;
  }
  if (Array.isArray(o.items) && o.items[0] && typeof o.items[0] === "object") {
    return o.items[0] as LoyverseItem;
  }
  if (typeof o.id === "string" && o.id.length > 0) {
    return data as LoyverseItem;
  }
  throw new Error("No item object in Loyverse response");
}

export function unwrapCategoryResponse(data: unknown): LoyverseCategory {
  if (data === null || data === undefined) {
    throw new Error("Empty response from Loyverse");
  }
  if (typeof data !== "object") {
    throw new Error("Invalid response from Loyverse");
  }
  const o = data as Record<string, unknown>;
  if (o.category && typeof o.category === "object") {
    return o.category as LoyverseCategory;
  }
  if (
    Array.isArray(o.categories) &&
    o.categories[0] &&
    typeof o.categories[0] === "object"
  ) {
    return o.categories[0] as LoyverseCategory;
  }
  if (typeof o.id === "string" && o.id.length > 0 && typeof o.name === "string") {
    return data as LoyverseCategory;
  }
  throw new Error("No category in Loyverse response");
}

const READ_ONLY_LOYVERSE_KEYS = new Set([
  "created_at",
  "updated_at",
  "deleted_at",
]);

/**
 * Loyverse rejects `default_price` when `default_pricing_type` is VARIABLE
 * (pricing is only on `stores[].price`).
 */
export function sanitizeLoyversePricingForWrite(body: unknown): unknown {
  if (body === null || body === undefined) return body;
  if (typeof body !== "object") return body;
  const o = { ...(body as Record<string, unknown>) };
  if (!Array.isArray(o.variants)) return body;
  o.variants = o.variants.map((v) => {
    if (typeof v !== "object" || v === null) return v;
    const variant = { ...(v as Record<string, unknown>) };
    const pt = variant.default_pricing_type;
    if (typeof pt === "string" && pt.toUpperCase() === "VARIABLE") {
      delete variant.default_price;
    }
    return variant;
  });
  return o;
}

/**
 * New variants should omit `variant_id` (not empty string) so Loyverse assigns ids.
 */
export function stripEmptyVariantIdsForWrite(body: unknown): unknown {
  if (body === null || typeof body !== "object") return body;
  const o = { ...(body as Record<string, unknown>) };
  if (!Array.isArray(o.variants)) return body;
  o.variants = o.variants.map((v) => {
    if (typeof v !== "object" || v === null) return v;
    const vr = { ...(v as Record<string, unknown>) };
    if (vr.variant_id === "") delete vr.variant_id;
    if (vr.item_id === "") delete vr.item_id;
    return vr;
  });
  return o;
}

/** Remove timestamp fields Loyverse assigns — safe to omit on write. */
export function stripReadOnlyLoyverseFields(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(stripReadOnlyLoyverseFields);
  }
  if (typeof obj === "object") {
    const o = { ...(obj as Record<string, unknown>) };
    for (const k of READ_ONLY_LOYVERSE_KEYS) {
      delete o[k];
    }
    for (const key of Object.keys(o)) {
      o[key] = stripReadOnlyLoyverseFields(o[key]) as unknown;
    }
    return o;
  }
  return obj;
}
