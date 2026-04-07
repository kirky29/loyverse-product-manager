import { buildDefaultItem } from "@/components/catalog/buildDefaultItem";
import type { ItemVariant, LoyverseItem, VariantStore } from "@/lib/loyverse/types";

/** Single-field description for the form (API may use description or item_description). */
export function normalizeItemFromApi(item: LoyverseItem): LoyverseItem {
  const description =
    item.description ?? item.item_description ?? "";
  return {
    ...item,
    description,
  };
}

export function createDraftForNewProduct(storeIds: string[]): LoyverseItem {
  const base = buildDefaultItem(storeIds);
  const variants = (base.variants ?? []) as ItemVariant[];
  return {
    id: "",
    handle: base.handle ?? "",
    item_name: base.item_name ?? "New product",
    description: "",
    track_stock: base.track_stock ?? true,
    sold_by_weight: base.sold_by_weight ?? false,
    item_available_for_sale: base.item_available_for_sale ?? true,
    variants,
    created_at: "",
    updated_at: "",
  };
}

/** If a variant has no store rows yet, add one row per shop (same price as default). */
export function alignVariantStoresWithShopList(
  item: LoyverseItem,
  storeIds: string[],
): LoyverseItem {
  if (storeIds.length === 0) return item;
  const variants = item.variants.map((v) => {
    if (v.stores.length > 0) return v;
    const price = v.default_price ?? 0;
    const stores: VariantStore[] = storeIds.map((store_id) => ({
      store_id,
      price,
      available_for_sale: true,
    }));
    return { ...v, stores };
  });
  return { ...item, variants };
}

/** Drop per-store stock from item payload — stock is updated via /inventory. */
export function stripInStockFromItemPayload(item: LoyverseItem): LoyverseItem {
  const variants = item.variants.map((v) => ({
    ...v,
    stores: v.stores.map(({ in_stock: _i, ...rest }) => rest),
  }));
  return { ...item, variants };
}

/** Build Loyverse /inventory body from current item + per-cell stock map. */
export function buildInventoryLevelsPayload(
  item: LoyverseItem,
  stockByKey: Record<string, number>,
): Array<{ variant_id: string; store_id: string; in_stock: number }> {
  const out: Array<{
    variant_id: string;
    store_id: string;
    in_stock: number;
  }> = [];
  for (const v of item.variants) {
    if (!v.variant_id) continue;
    for (const s of v.stores) {
      const k = `${v.variant_id}_${s.store_id}`;
      out.push({
        variant_id: v.variant_id,
        store_id: s.store_id,
        in_stock: stockByKey[k] ?? 0,
      });
    }
  }
  return out;
}
