import type {
  ItemVariant,
  LoyverseItem,
  LoyverseItemOption,
  VariantStore,
} from "@/lib/loyverse/types";

/** Stable key for matching variants to option combinations (JSON avoids delimiter collisions). */
export function variantOptionKey(option_values: string[] | undefined): string {
  if (!option_values?.length) return "__empty__";
  return JSON.stringify(option_values);
}

/** Cartesian product of non-empty dimension lists (Loyverse generates all combinations). */
export function cartesianProduct(arrays: string[][]): string[][] {
  if (arrays.length === 0) return [[]];
  let acc: string[][] = [[]];
  for (const arr of arrays) {
    if (arr.length === 0) return [];
    const next: string[][] = [];
    for (const prefix of acc) {
      for (const v of arr) {
        next.push([...prefix, v]);
      }
    }
    acc = next;
  }
  return acc;
}

/**
 * Returns trimmed value lists per option row, or `null` if options are missing
 * or any dimension has no values (cannot build combinations).
 */
export function getOptionValueArraysForCartesian(
  options: LoyverseItemOption[] | undefined,
): string[][] | null {
  if (!options?.length) return null;
  const dims = options.map((o) =>
    (o.values ?? [])
      .map((v) => String(v).trim())
      .filter(Boolean),
  );
  if (dims.some((d) => d.length === 0)) return null;
  return dims;
}

export function canRegenerateVariantsFromOptions(
  options: LoyverseItemOption[] | undefined,
): boolean {
  return getOptionValueArraysForCartesian(options) !== null;
}

function cloneStoresFromTemplate(
  template: ItemVariant | undefined,
  storeIds: string[],
): VariantStore[] {
  if (template?.stores?.length) {
    return template.stores.map((s) => ({
      store_id: s.store_id,
      price: s.price,
      available_for_sale: s.available_for_sale !== false,
      optimal_stock: s.optimal_stock,
      low_stock: s.low_stock,
    }));
  }
  if (storeIds.length > 0) {
    const p =
      template?.default_price ?? template?.stores?.[0]?.price ?? 0;
    return storeIds.map((store_id) => ({
      store_id,
      price: p,
      available_for_sale: true,
    }));
  }
  return [];
}

function createVariantRowFromTemplate(
  item: LoyverseItem,
  template: ItemVariant | undefined,
  storeIds: string[],
  option_values: string[],
  index1Based: number,
): ItemVariant {
  const stores = cloneStoresFromTemplate(template, storeIds);
  const pricingType =
    template?.default_pricing_type === "VARIABLE" ? "VARIABLE" : "FIXED";

  const next: ItemVariant = {
    variant_id: "",
    item_id: item.id,
    sku: `NEW-${index1Based}`,
    cost: template?.cost ?? 0,
    default_pricing_type: pricingType,
    stores,
    option_values: option_values.length > 0 ? option_values : undefined,
  };

  if (pricingType === "FIXED") {
    next.default_price =
      template?.default_price ?? template?.stores?.[0]?.price ?? 0;
  }

  return next;
}

/**
 * Rebuilds `variants` from the cartesian product of `item.options[].values`.
 * Reuses existing rows when `option_values` match (FIFO if duplicates); new
 * combinations get blank `variant_id` for Loyverse to assign on save.
 */
export function regenerateVariantsFromOptions(
  item: LoyverseItem,
  storeIds: string[],
): LoyverseItem {
  const dims = getOptionValueArraysForCartesian(item.options);
  if (!dims) return item;

  const combos = cartesianProduct(dims);
  const template = item.variants[0];

  const queueByKey = new Map<string, ItemVariant[]>();
  for (const v of item.variants) {
    const k = variantOptionKey(v.option_values);
    const list = queueByKey.get(k) ?? [];
    list.push(v);
    queueByKey.set(k, list);
  }

  const nextVariants: ItemVariant[] = combos.map((option_values, i) => {
    const key = variantOptionKey(option_values);
    const queue = queueByKey.get(key);
    const prev = queue?.shift();
    if (prev) {
      return { ...prev, option_values };
    }
    return createVariantRowFromTemplate(
      item,
      template,
      storeIds,
      option_values,
      i + 1,
    );
  });

  const normalizedOptions = (item.options ?? []).map((o, i) => ({
    name: o.name?.trim() || undefined,
    values: dims[i] ?? [],
  }));

  return { ...item, variants: nextVariants, options: normalizedOptions };
}

/**
 * Append a new variant row. Omits `variant_id` so Loyverse assigns one on save
 * (empty ids are stripped server-side before PUT).
 */
export function addVariantRow(
  item: LoyverseItem,
  storeIds: string[],
): LoyverseItem {
  const template = item.variants[0];
  const n = item.variants.length + 1;
  const optionValues = (item.options ?? []).map((o) => o.values?.[0] ?? "");
  const next = createVariantRowFromTemplate(
    item,
    template,
    storeIds,
    optionValues,
    n,
  );
  return { ...item, variants: [...item.variants, next] };
}

/** Returns null if this would remove the last variant (not allowed). */
export function removeVariantAt(
  item: LoyverseItem,
  index: number,
): LoyverseItem | null {
  if (item.variants.length <= 1) return null;
  if (index < 0 || index >= item.variants.length) return null;
  const variants = item.variants.filter((_, i) => i !== index);
  return { ...item, variants };
}

export function patchVariantOptionValueAt(
  item: LoyverseItem,
  variantIndex: number,
  optionIndex: number,
  value: string,
): LoyverseItem {
  const variants = [...item.variants];
  const v = { ...variants[variantIndex] };
  const ov = [...(v.option_values ?? [])];
  while (ov.length <= optionIndex) ov.push("");
  ov[optionIndex] = value;
  v.option_values = ov;
  variants[variantIndex] = v;
  return { ...item, variants };
}
