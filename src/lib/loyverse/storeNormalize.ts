import type { LoyverseStore } from "@/lib/loyverse/types";

/**
 * Loyverse store JSON may use `name`, `store_name`, or other aliases depending
 * on API version. Normalize to `{ id, name?, ... }`.
 */
export function normalizeLoyverseStore(raw: unknown): LoyverseStore {
  if (raw === null || typeof raw !== "object") {
    return { id: "" };
  }
  const o = raw as Record<string, unknown>;

  const idRaw = o.id ?? o.store_id ?? o.StoreId;
  const id = idRaw != null ? String(idRaw) : "";

  const nameKeys = [
    "name",
    "store_name",
    "storeName",
    "title",
    "label",
    "Name",
    "StoreName",
  ] as const;
  let name: string | undefined;
  for (const k of nameKeys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) {
      name = v.trim();
      break;
    }
  }

  return {
    id,
    name,
    created_at:
      typeof o.created_at === "string"
        ? o.created_at
        : typeof o.createdAt === "string"
          ? o.createdAt
          : undefined,
    updated_at:
      typeof o.updated_at === "string"
        ? o.updated_at
        : typeof o.updatedAt === "string"
          ? o.updatedAt
          : undefined,
  };
}

/** Map raw API pages to normalized stores (drops entries without id). */
export function normalizeLoyverseStores(rawList: unknown[]): LoyverseStore[] {
  const out: LoyverseStore[] = [];
  for (const raw of rawList) {
    const s = normalizeLoyverseStore(raw);
    if (s.id) out.push(s);
  }
  return out;
}
