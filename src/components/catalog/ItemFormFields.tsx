"use client";

import { Fragment, type Dispatch, type SetStateAction } from "react";
import type { LoyverseCategory, LoyverseItem } from "@/lib/loyverse/types";
import {
  addVariantRow,
  canRegenerateVariantsFromOptions,
  regenerateVariantsFromOptions,
  removeVariantAt,
} from "@/lib/loyverse/variantOps";
import { CategorySelectWithCreate } from "@/components/catalog/CategorySelectWithCreate";
import { VariantOptionsEditor } from "@/components/catalog/VariantOptionsEditor";
import { ItemImageUploader } from "@/components/catalog/ItemImageUploader";

const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-sans text-sm font-medium text-zinc-900 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100";

const numberInputClass = `${inputClass} tabular-nums tracking-normal`;

const tableNumberInput =
  "rounded border border-zinc-300 bg-white px-2 py-1 font-sans text-sm font-medium tabular-nums tracking-normal text-zinc-900 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100";

const tableCellTextInput =
  "rounded border border-zinc-300 bg-white px-2 py-1 font-sans text-sm font-medium text-zinc-900 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100";
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-300";
const checkboxClass =
  "h-4 w-4 rounded border-zinc-300 text-emerald-700 focus:ring-emerald-600 dark:border-zinc-600";

type StoreRow = { id: string; name?: string };

type Props = {
  draft: LoyverseItem;
  setDraft: Dispatch<SetStateAction<LoyverseItem | null>>;
  stores: StoreRow[];
  categories: LoyverseCategory[];
  onCategoriesChange: (next: LoyverseCategory[]) => void;
  stockByKey: Record<string, number>;
  onStockChange: (variantId: string, storeId: string, value: number) => void;
  /** Show quantity inputs when we have Loyverse ids (edit mode). */
  showInventoryInputs: boolean;
  /** When set, show file upload to Loyverse (edit existing product only). */
  productIdForImage?: string;
  disabled?: boolean;
};

function parseNum(raw: string, fallback: number): number {
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function ItemFormFields({
  draft,
  setDraft,
  stores,
  categories,
  onCategoriesChange,
  stockByKey,
  onStockChange,
  showInventoryInputs,
  productIdForImage,
  disabled,
}: Props) {
  const patchItem = (patch: Partial<LoyverseItem>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
  };

  const patchVariant = (index: number, patch: Partial<LoyverseItem["variants"][0]>) => {
    setDraft((d) => {
      if (!d) return d;
      const variants = [...d.variants];
      variants[index] = { ...variants[index], ...patch };
      return { ...d, variants };
    });
  };

  const patchVariantStore = (
    variantIndex: number,
    storeIndex: number,
    patch: Partial<LoyverseItem["variants"][0]["stores"][0]>,
  ) => {
    setDraft((d) => {
      if (!d) return d;
      const variants = [...d.variants];
      const v = { ...variants[variantIndex] };
      const storesList = [...v.stores];
      storesList[storeIndex] = { ...storesList[storeIndex], ...patch };
      v.stores = storesList;
      variants[variantIndex] = v;
      return { ...d, variants };
    });
  };

  const storeLabel = (storeId: string) =>
    stores.find((s) => s.id === storeId)?.name ?? storeId;

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          Product details
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="item_name" className={labelClass}>
              Name
            </label>
            <input
              id="item_name"
              type="text"
              className={inputClass}
              value={draft.item_name}
              onChange={(e) => patchItem({ item_name: e.target.value })}
              disabled={disabled}
              required
            />
          </div>
          <div>
            <label htmlFor="handle" className={labelClass}>
              Handle (optional)
            </label>
            <input
              id="handle"
              type="text"
              className={inputClass}
              value={draft.handle}
              onChange={(e) => patchItem({ handle: e.target.value })}
              disabled={disabled}
              placeholder="url-friendly"
            />
          </div>
          <div>
            <label htmlFor="reference_id" className={labelClass}>
              Reference ID (optional)
            </label>
            <input
              id="reference_id"
              type="text"
              className={inputClass}
              value={draft.reference_id ?? ""}
              onChange={(e) =>
                patchItem({
                  reference_id: e.target.value.trim() || undefined,
                })
              }
              disabled={disabled}
            />
          </div>
          <div className="sm:col-span-2">
            <span className={labelClass}>Category</span>
            <div className="mt-1">
              <CategorySelectWithCreate
                value={draft.category_id ?? ""}
                categories={categories}
                onCategoriesChange={onCategoriesChange}
                onSelect={async (category_id) => {
                  patchItem({
                    category_id: category_id?.trim() || undefined,
                  });
                }}
                disabled={disabled}
              />
            </div>
          </div>
          {productIdForImage && (
            <div className="sm:col-span-2 space-y-2">
              <span className={labelClass}>Image file</span>
              <ItemImageUploader
                itemId={productIdForImage}
                disabled={disabled}
              />
            </div>
          )}
          <div className="sm:col-span-2">
            <label htmlFor="image_url" className={labelClass}>
              Image URL (optional)
            </label>
            <input
              id="image_url"
              type="url"
              className={inputClass}
              value={draft.image_url ?? ""}
              onChange={(e) =>
                patchItem({
                  image_url: e.target.value.trim() || undefined,
                })
              }
              disabled={disabled}
              placeholder="https://…"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="description" className={labelClass}>
              Description
            </label>
            <textarea
              id="description"
              rows={4}
              className={inputClass}
              value={draft.description ?? ""}
              onChange={(e) => patchItem({ description: e.target.value })}
              disabled={disabled}
            />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          Selling options
        </h2>
        <div className="flex flex-wrap gap-6">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              className={checkboxClass}
              checked={draft.track_stock}
              onChange={(e) => patchItem({ track_stock: e.target.checked })}
              disabled={disabled}
            />
            Track stock
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              className={checkboxClass}
              checked={draft.sold_by_weight}
              onChange={(e) => patchItem({ sold_by_weight: e.target.checked })}
              disabled={disabled}
            />
            Sold by weight
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              className={checkboxClass}
              checked={draft.item_available_for_sale !== false}
              onChange={(e) =>
                patchItem({ item_available_for_sale: e.target.checked })
              }
              disabled={disabled}
            />
            Available for sale
          </label>
        </div>
      </section>

      <section className="space-y-6 rounded-2xl border border-zinc-200 bg-zinc-50/40 p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/30">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Variants
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
            Match Loyverse Back Office: define options and values, optionally
            generate all combinations, then adjust SKU, cost, and store prices per
            row.
          </p>
        </div>

        <VariantOptionsEditor
          options={draft.options}
          onChange={(next) =>
            setDraft((d) => (d ? { ...d, options: next } : d))
          }
          disabled={disabled}
        />

        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          {stores.length === 0 && (
            <p className="w-full text-sm text-zinc-500">
              Load stores (Settings + Sync) before generating variants or adding
              rows.
            </p>
          )}
          <button
            type="button"
            disabled={
              disabled ||
              stores.length === 0 ||
              !canRegenerateVariantsFromOptions(draft.options)
            }
            onClick={() => {
              if (
                !confirm(
                  "Generate variants from options? This replaces the variant list with every combination of your option values. Existing rows are reused when the option combination matches (SKU and prices kept where possible).",
                )
              ) {
                return;
              }
              setDraft((d) =>
                d
                  ? regenerateVariantsFromOptions(
                      d,
                      stores.map((s) => s.id),
                    )
                  : d,
              );
            }}
            className="rounded-lg border border-emerald-700/40 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-950/70"
          >
            Generate variants from options
          </button>
          <button
            type="button"
            disabled={disabled || stores.length === 0}
            onClick={() => {
              setDraft((d) =>
                d ? addVariantRow(d, stores.map((s) => s.id)) : d,
              );
            }}
            className="rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Add variant row
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-950">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
              <tr>
                {(draft.options ?? []).map((opt, oi) => (
                  <th key={oi} className="px-3 py-2.5">
                    {opt.name?.trim() || `Option ${oi + 1}`}
                  </th>
                ))}
                <th className="px-3 py-2.5">SKU</th>
                <th className="px-3 py-2.5">Barcode</th>
                <th className="px-3 py-2.5">Cost</th>
                <th className="px-3 py-2.5">Default price</th>
                <th className="px-3 py-2.5 text-right"> </th>
              </tr>
            </thead>
            <tbody>
              {draft.variants.map((variant, vi) => {
                const optCount = draft.options?.length ?? 0;
                const colSpan = optCount + 5;
                return (
                  <Fragment key={variant.variant_id || `new-${vi}`}>
                    <tr className="border-t border-zinc-100 dark:border-zinc-800">
                      {(draft.options ?? []).map((_, oi) => (
                        <td key={oi} className="px-3 py-2 align-top">
                          <input
                            type="text"
                            className={`w-full min-w-[6rem] ${tableCellTextInput}`}
                            value={variant.option_values?.[oi] ?? ""}
                            onChange={(e) => {
                              const nv = [...(variant.option_values ?? [])];
                              while (nv.length <= oi) nv.push("");
                              nv[oi] = e.target.value;
                              patchVariant(vi, { option_values: nv });
                            }}
                            disabled={disabled}
                            placeholder="—"
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2 align-top">
                        <input
                          type="text"
                          className={`w-full min-w-[7rem] ${tableCellTextInput}`}
                          value={variant.sku}
                          onChange={(e) =>
                            patchVariant(vi, { sku: e.target.value })
                          }
                          disabled={disabled}
                        />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <input
                          type="text"
                          className={`w-full min-w-[6rem] ${tableCellTextInput}`}
                          value={variant.barcode ?? ""}
                          onChange={(e) =>
                            patchVariant(vi, {
                              barcode: e.target.value || undefined,
                            })
                          }
                          disabled={disabled}
                        />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className={`w-24 ${tableNumberInput}`}
                          value={variant.cost}
                          onChange={(e) =>
                            patchVariant(vi, {
                              cost: parseNum(e.target.value, 0),
                            })
                          }
                          disabled={disabled}
                        />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className={`w-24 ${tableNumberInput}`}
                          value={variant.default_price ?? 0}
                          onChange={(e) =>
                            patchVariant(vi, {
                              default_price: parseNum(e.target.value, 0),
                              default_pricing_type: "FIXED",
                            })
                          }
                          disabled={disabled}
                        />
                      </td>
                      <td className="px-3 py-2 align-top text-right">
                        {draft.variants.length > 1 ? (
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              const next = removeVariantAt(draft, vi);
                              if (next) setDraft(next);
                            }}
                            className="whitespace-nowrap rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-800 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-200"
                          >
                            Remove
                          </button>
                        ) : null}
                      </td>
                    </tr>
                    <tr className="border-b border-zinc-100 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-900/50">
                      <td colSpan={colSpan} className="px-3 py-3">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                          Store pricing
                        </p>
                        {variant.stores.length === 0 ? (
                          <p className="text-sm text-zinc-500">
                            No stores loaded — add a Loyverse token and ensure
                            the stores API returns your shops.
                          </p>
                        ) : (
                          <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-950">
                            <table className="w-full min-w-[480px] text-left text-sm">
                              <thead className="bg-zinc-50 dark:bg-zinc-900">
                                <tr>
                                  <th className="px-3 py-2 font-medium">
                                    Store
                                  </th>
                                  <th className="px-3 py-2 font-medium">
                                    Price
                                  </th>
                                  <th className="px-3 py-2 font-medium">
                                    For sale
                                  </th>
                                  {draft.track_stock && showInventoryInputs && (
                                    <th className="px-3 py-2 font-medium">
                                      In stock
                                    </th>
                                  )}
                                </tr>
                              </thead>
                              <tbody>
                                {variant.stores.map((row, si) => {
                                  const vid = variant.variant_id;
                                  const sid = row.store_id;
                                  const stockKey = `${vid}_${sid}`;
                                  const stockVal =
                                    stockByKey[stockKey] ??
                                    (typeof row.in_stock === "number"
                                      ? row.in_stock
                                      : 0);
                                  return (
                                    <tr
                                      key={sid}
                                      className="border-t border-zinc-200 dark:border-zinc-800"
                                    >
                                      <td className="px-3 py-2 text-zinc-700 dark:text-zinc-300">
                                        {storeLabel(sid)}
                                      </td>
                                      <td className="px-3 py-2">
                                        <input
                                          type="number"
                                          step="0.01"
                                          min="0"
                                          className={`w-28 ${tableNumberInput}`}
                                          value={row.price}
                                          onChange={(e) =>
                                            patchVariantStore(vi, si, {
                                              price: parseNum(e.target.value, 0),
                                            })
                                          }
                                          disabled={disabled}
                                        />
                                      </td>
                                      <td className="px-3 py-2">
                                        <input
                                          type="checkbox"
                                          className={checkboxClass}
                                          checked={
                                            row.available_for_sale !== false
                                          }
                                          onChange={(e) =>
                                            patchVariantStore(vi, si, {
                                              available_for_sale: e.target.checked,
                                            })
                                          }
                                          disabled={disabled}
                                        />
                                      </td>
                                      {draft.track_stock &&
                                        showInventoryInputs && (
                                          <td className="px-3 py-2">
                                            {vid ? (
                                              <input
                                                type="number"
                                                step="1"
                                                min="0"
                                                className={`w-24 ${tableNumberInput}`}
                                                value={stockVal}
                                                onChange={(e) =>
                                                  onStockChange(
                                                    vid,
                                                    sid,
                                                    Math.max(
                                                      0,
                                                      parseNum(
                                                        e.target.value,
                                                        0,
                                                      ),
                                                    ),
                                                  )
                                                }
                                                disabled={disabled}
                                              />
                                            ) : (
                                              <span className="text-xs text-zinc-400">
                                                Save product first
                                              </span>
                                            )}
                                          </td>
                                        )}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
