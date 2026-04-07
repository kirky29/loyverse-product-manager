import type { LoyverseItem } from "@/lib/loyverse/types";

/** Minimal template for Loyverse create — extend in JSON as needed. */
export function buildDefaultItem(storeIds: string[]): Partial<LoyverseItem> {
  const stores =
    storeIds.length > 0
      ? storeIds.map((store_id) => ({
          store_id,
          price: 0,
          available_for_sale: true,
        }))
      : [];

  return {
    item_name: "New product",
    handle: "",
    track_stock: true,
    sold_by_weight: false,
    item_available_for_sale: true,
    variants: [
      {
        variant_id: "",
        item_id: "",
        sku: "NEW-1",
        barcode: "",
        cost: 0,
        /** Per-store prices only — do not send `default_price` with VARIABLE. */
        default_pricing_type: "VARIABLE",
        stores,
      },
    ],
  };
}
