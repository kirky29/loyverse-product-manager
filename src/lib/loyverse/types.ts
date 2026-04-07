/** Shapes aligned with Loyverse API v1.0 — extended with optional fields from real payloads. */

export interface LoyverseCategory {
  id: string;
  name: string;
  color?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

/** Variant option dimension (e.g. "Pack Size" → ["20","30"]). */
export interface LoyverseItemOption {
  name?: string;
  values?: string[];
}

export interface ItemVariant {
  variant_id: string;
  item_id: string;
  sku: string;
  barcode?: string;
  cost: number;
  /** Omit when `default_pricing_type` is VARIABLE — use per-store `stores[].price` only. */
  default_price?: number;
  /** Loyverse: VARIABLE = per-store prices only; FIXED = use `default_price`. */
  default_pricing_type?: string;
  stores: VariantStore[];
  /** Values for each option row, same order as item.options */
  option_values?: string[];
  /** Human label if API provides it */
  variant_label?: string;
}

export interface VariantStore {
  store_id: string;
  price: number;
  available_for_sale: boolean;
  optimal_stock?: number;
  low_stock?: number;
  /** Sometimes present on API variant store rows */
  in_stock?: number;
}

export interface LoyverseItem {
  id: string;
  handle: string;
  item_name: string;
  reference_id?: string;
  category_id?: string;
  /** Present on some API responses — public HTTPS URL for the product photo */
  image_url?: string;
  /** HTML or plain text depending on Loyverse account */
  description?: string;
  /** Alternate field names seen in API variants */
  item_description?: string;
  /** Up to three option dimensions for variants */
  options?: LoyverseItemOption[];
  track_stock: boolean;
  sold_by_weight: boolean;
  /** Inventory / flags */
  composite_item?: boolean;
  /** When false, item hidden from sale */
  item_available_for_sale?: boolean;
  available_for_sale?: boolean;
  /** POS tile: color vs image, etc. */
  pos_representation?: string;
  representation_type?: string;
  pos_color?: string;
  pos_shape?: string;
  color?: string;
  shape?: string;
  variants: ItemVariant[];
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

/**
 * Full document stored in Firestore (API item + sync metadata).
 * Use this when you need access to arbitrary API fields not yet in LoyverseItem.
 */
export type LoyverseItemDocument = LoyverseItem &
  Record<string, unknown> & { _syncedAt?: unknown };

export interface InventoryLevel {
  variant_id: string;
  store_id: string;
  in_stock: number;
  updated_at: string;
}

export interface LoyverseErrorBody {
  errors?: Array<{ code?: string; details?: string }>;
}

export interface LoyverseStore {
  id: string;
  name?: string;
  created_at?: string;
  updated_at?: string;
}
