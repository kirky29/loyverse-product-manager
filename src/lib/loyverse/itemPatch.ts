import type { ItemVariant, LoyverseItem, VariantStore } from "@/lib/loyverse/types";

export function patchVariantAt(
  item: LoyverseItem,
  index: number,
  patch: Partial<ItemVariant>,
): LoyverseItem {
  const variants = [...item.variants];
  if (!variants[index]) return item;
  variants[index] = { ...variants[index], ...patch };
  return { ...item, variants };
}

export function patchVariantStoreAt(
  item: LoyverseItem,
  variantIndex: number,
  storeIndex: number,
  patch: Partial<VariantStore>,
): LoyverseItem {
  const variants = [...item.variants];
  const v = { ...variants[variantIndex] };
  const stores = [...v.stores];
  if (!stores[storeIndex]) return item;
  stores[storeIndex] = { ...stores[storeIndex], ...patch };
  v.stores = stores;
  variants[variantIndex] = v;
  return { ...item, variants };
}
