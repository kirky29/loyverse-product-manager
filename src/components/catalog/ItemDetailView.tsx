"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import type {
  InventoryLevel,
  LoyverseCategory,
  LoyverseItem,
} from "@/lib/loyverse/types";
import {
  getAdditionalTopLevelFields,
  getCompositeItem,
  getItemAvailableForSale,
  getItemDescription,
  getPosSummary,
} from "@/lib/loyverse/itemDisplay";
import {
  buildInventoryLevelsPayload,
  normalizeItemFromApi,
} from "@/lib/loyverse/itemFormState";
import { patchVariantAt, patchVariantStoreAt } from "@/lib/loyverse/itemPatch";
import {
  addVariantRow,
  patchVariantOptionValueAt,
  removeVariantAt,
} from "@/lib/loyverse/variantOps";
import { useAuth } from "@/components/auth/AuthProvider";
import { PullFromLoyverseButton } from "@/components/sync/PullFromLoyverseButton";
import { InlineEditableNumber } from "@/components/ui/InlineEditableNumber";
import { InlineEditableText } from "@/components/ui/InlineEditableText";
import { authedFetch } from "@/lib/api/browser";
import { getFirebaseFirestore } from "@/lib/firebase/client";
import { CategorySelectWithCreate } from "@/components/catalog/CategorySelectWithCreate";
import { ItemImage } from "@/components/catalog/ItemImage";
import { ItemImageUploader } from "@/components/catalog/ItemImageUploader";
import { useLoyverseItemSave } from "@/hooks/useLoyverseItemSave";
import { useLoyverseStores } from "@/hooks/useLoyverseStores";
import { PageShell } from "@/components/ui/PageShell";
import { SectionCard } from "@/components/ui/SectionCard";
import { FieldRow } from "@/components/ui/FieldRow";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatDateTime, shortenId } from "@/lib/formatDisplay";

function CopyIdButton({ value }: { value: string }) {
  return (
    <button
      type="button"
      className="text-xs font-medium text-emerald-700 underline dark:text-emerald-400"
      onClick={() => void navigator.clipboard.writeText(value)}
    >
      Copy
    </button>
  );
}

async function loadInventoryByVariants(
  userId: string,
  variantIds: string[],
): Promise<Map<string, InventoryLevel>> {
  const map = new Map<string, InventoryLevel>();
  const db = getFirebaseFirestore();
  const chunkSize = 30;
  for (let i = 0; i < variantIds.length; i += chunkSize) {
    const chunk = variantIds.slice(i, i + chunkSize);
    if (chunk.length === 0) continue;
    const q = query(
      collection(db, "users", userId, "inventoryLevels"),
      where("variant_id", "in", chunk),
    );
    const snap = await getDocs(q);
    snap.docs.forEach((d) => {
      const row = d.data() as InventoryLevel;
      map.set(`${row.store_id}_${row.variant_id}`, row);
    });
  }
  return map;
}

export function ItemDetailView() {
  const params = useParams();
  const router = useRouter();
  const itemId = typeof params.itemId === "string" ? params.itemId : "";
  const { user, loading: authLoading } = useAuth();
  const { commit, saving, error: saveError, setError } = useLoyverseItemSave();

  const [item, setItem] = useState<LoyverseItem | null>(null);
  const [categories, setCategories] = useState<LoyverseCategory[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [apiLoading, setApiLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [stockByKey, setStockByKey] = useState<Record<string, number>>({});
  const [pushingStock, setPushingStock] = useState(false);
  const { labelById: storeLabels, stores: loyverseStores } = useLoyverseStores();
  const storeIds = useMemo(
    () => loyverseStores.map((s) => s.id),
    [loyverseStores],
  );

  const itemRecord = item as unknown as Record<string, unknown> | null;
  const fetchedApiRef = useRef(false);

  const applyItem = useCallback(
    async (next: LoyverseItem) => {
      const normalized = normalizeItemFromApi(next);
      setItem(normalized);
      const vids = normalized.variants?.map((v) => v.variant_id) ?? [];
      if (user?.uid && vids.length) {
        const inv = await loadInventoryByVariants(user.uid, vids);
        const nextStock: Record<string, number> = {};
        inv.forEach((row) => {
          nextStock[`${row.variant_id}_${row.store_id}`] = row.in_stock;
        });
        setStockByKey((prev) => ({ ...prev, ...nextStock }));
      } else {
        setStockByKey({});
      }
    },
    [user?.uid],
  );

  const fetchFromLoyverseApi = useCallback(async () => {
    if (!user || !itemId) return;
    setApiLoading(true);
    setLoadError(null);
    try {
      const res = await authedFetch(
        `/api/loyverse/items/${encodeURIComponent(itemId)}`,
      );
      const data = (await res.json()) as { item?: LoyverseItem; error?: string };
      if (!res.ok) {
        setLoadError(data.error ?? "Failed to load from Loyverse");
        return;
      }
      if (data.item) {
        await applyItem(data.item);
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setApiLoading(false);
    }
  }, [user, itemId, applyItem]);

  useEffect(() => {
    fetchedApiRef.current = false;
  }, [itemId]);

  useEffect(() => {
    if (!user || !itemId) {
      setInitialLoading(false);
      return;
    }

    const ref = doc(getFirebaseFirestore(), "users", user.uid, "items", itemId);
    const unsub = onSnapshot(
      ref,
      async (snap) => {
        if (snap.exists()) {
          await applyItem(snap.data() as LoyverseItem);
          setInitialLoading(false);
        } else if (!fetchedApiRef.current) {
          fetchedApiRef.current = true;
          await fetchFromLoyverseApi();
          setInitialLoading(false);
        }
      },
      (e) => setLoadError(e.message),
    );
    return () => unsub();
  }, [user, itemId, applyItem, fetchFromLoyverseApi]);

  useEffect(() => {
    if (!user) return;
    const db = getFirebaseFirestore();
    void getDocs(
      query(
        collection(db, "users", user.uid, "categories"),
        orderBy("name"),
      ),
    ).then((snap) => {
      setCategories(snap.docs.map((d) => d.data() as LoyverseCategory));
    });
  }, [user]);

  const pushInventory = useCallback(
    async (nextStock: Record<string, number>) => {
      if (!item) return;
      const levels = buildInventoryLevelsPayload(item, nextStock);
      if (levels.length === 0) return;
      setPushingStock(true);
      try {
        const res = await authedFetch("/api/loyverse/inventory", {
          method: "POST",
          body: JSON.stringify({ inventory_levels: levels }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setError(data.error ?? "Could not update stock");
          return;
        }
        setStockByKey(nextStock);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Stock update failed");
      } finally {
        setPushingStock(false);
      }
    },
    [item, setError],
  );

  const addVariant = useCallback(async () => {
    if (!item) return;
    if (storeIds.length === 0) {
      setError("Load stores first (Settings + Sync), then add a variant.");
      return;
    }
    setError(null);
    try {
      await commit(addVariantRow(item, storeIds));
    } catch {
      /* commit sets error */
    }
  }, [item, storeIds, commit, setError]);

  const removeVariant = useCallback(
    async (vi: number) => {
      if (!item) return;
      if (item.variants.length <= 1) {
        setError("A product must have at least one variant.");
        return;
      }
      if (
        !confirm(
          "Remove this variant from Loyverse? Stock rows for this variant will stop updating here after sync.",
        )
      ) {
        return;
      }
      setError(null);
      const next = removeVariantAt(item, vi);
      if (!next) return;
      try {
        await commit(next);
      } catch {
        /* commit sets error */
      }
    },
    [item, commit, setError],
  );

  const description = itemRecord ? getItemDescription(itemRecord) : null;
  const availableForSale = itemRecord
    ? getItemAvailableForSale(itemRecord)
    : null;
  const composite = itemRecord ? getCompositeItem(itemRecord) : null;
  const posSummary = itemRecord ? getPosSummary(itemRecord) : null;
  const extraFields = useMemo(
    () => (itemRecord ? getAdditionalTopLevelFields(itemRecord) : []),
    [itemRecord],
  );

  const firstVariant = item?.variants?.[0];
  const categoryName = item?.category_id
    ? categories.find((c) => c.id === item.category_id)?.name
    : null;

  if (authLoading) {
    return (
      <PageShell>
        <p className="text-zinc-500">Loading…</p>
      </PageShell>
    );
  }

  if (!user) {
    return (
      <PageShell>
        <p className="text-zinc-600 dark:text-zinc-400">
          <Link
            href="/login"
            className="text-emerald-700 underline dark:text-emerald-400"
          >
            Sign in
          </Link>{" "}
          to view products.
        </p>
      </PageShell>
    );
  }

  if (!itemId) {
    return (
      <PageShell>
        <p className="text-red-600">Invalid product link.</p>
      </PageShell>
    );
  }

  const headerActions = (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => router.push("/catalog")}
        className="rounded-2xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 shadow-sm hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
      >
        ← Products
      </button>
      <PullFromLoyverseButton compact />
      <button
        type="button"
        disabled={apiLoading}
        onClick={() => void fetchFromLoyverseApi()}
        className="rounded-2xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium shadow-sm hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
      >
        {apiLoading ? "Refreshing…" : "Reload from Loyverse"}
      </button>
      <Link
        href={`/catalog/${encodeURIComponent(itemId)}/edit`}
        className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100/80 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-100 dark:hover:bg-emerald-900/50"
      >
        Form editor
      </Link>
    </div>
  );

  return (
    <PageShell width="wide">
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <nav
          className="text-sm text-zinc-600 dark:text-zinc-400"
          aria-label="Breadcrumb"
        >
          <Link
            href="/catalog"
            className="font-medium text-emerald-800 hover:underline dark:text-emerald-400"
          >
            Products
          </Link>
          <span className="mx-2 text-zinc-400">/</span>
          <span className="font-semibold text-zinc-900 dark:text-zinc-50">
            {item?.item_name ?? "Product"}
          </span>
        </nav>
        <div className="flex flex-wrap items-center gap-2">{headerActions}</div>
      </div>

      <p className="mb-8 max-w-2xl text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
        Tap dashed values to edit inline. Changes sync to Loyverse; use{" "}
        <strong className="font-medium text-zinc-700 dark:text-zinc-300">
          Sync
        </strong>{" "}
        in the header to pull Back Office edits.
      </p>

      {initialLoading && <p className="text-zinc-500">Loading…</p>}

      {loadError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          {loadError}
        </p>
      )}

      {saveError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          {saveError}
        </p>
      )}

      {!initialLoading && !item && !loadError && (
        <p className="text-zinc-600 dark:text-zinc-400">
          No data for this product. Run <strong>Sync</strong> or{" "}
          <strong>Reload from Loyverse</strong>.
        </p>
      )}

      {item && (
        <div className="space-y-6">
          <Card padding="lg" className="overflow-hidden">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,300px)_1fr]">
              <div className="space-y-4">
                <ItemImage
                  itemId={itemId}
                  item={item}
                  alt={item.item_name}
                  className="aspect-square w-full max-w-[300px] rounded-2xl border border-zinc-200/90 bg-white object-contain shadow-inner dark:border-zinc-700 dark:bg-zinc-950"
                />
                <ItemImageUploader itemId={itemId} disabled={saving} />
                <p className="text-xs leading-relaxed text-zinc-500">
                  Upload or manage the image customers see. POS appearance is
                  summarized below.
                </p>
              </div>

              <div className="flex min-w-0 flex-col gap-8">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
                    Product name
                  </p>
                  <div className="mt-3 flex flex-wrap items-start gap-3">
                    <InlineEditableText
                      value={item.item_name}
                      disabled={saving}
                      onSave={async (name) => {
                        setError(null);
                        await commit({ ...item, item_name: name });
                      }}
                      className="text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white"
                    />
                    {saving && (
                      <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        Saving…
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {categoryName ? (
                    <Badge tone="accent">{categoryName}</Badge>
                  ) : null}
                  {firstVariant?.sku ? (
                    <Badge tone="neutral">SKU {firstVariant.sku}</Badge>
                  ) : null}
                  {item.reference_id ? (
                    <Badge tone="neutral">Ref {item.reference_id}</Badge>
                  ) : null}
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
                      Category
                    </p>
                    <div className="mt-2 max-w-lg">
                      <CategorySelectWithCreate
                        value={item.category_id ?? ""}
                        categories={categories}
                        onCategoriesChange={setCategories}
                        onSelect={async (category_id) => {
                          setError(null);
                          await commit({ ...item, category_id });
                        }}
                        disabled={saving}
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
                      {item.variants && item.variants.length > 1
                        ? "Primary variant price"
                        : "Default price"}
                    </p>
                    <div className="mt-2">
                      {firstVariant ? (
                        <InlineEditableNumber
                          value={firstVariant.default_price ?? 0}
                          disabled={saving}
                          onSave={async (default_price) => {
                            setError(null);
                            await commit(
                              patchVariantAt(item, 0, {
                                default_price,
                                default_pricing_type: "FIXED",
                              }),
                            );
                          }}
                        />
                      ) : (
                        <span className="text-sm text-zinc-500">—</span>
                      )}
                    </div>
                    {item.variants && item.variants.length > 1 && (
                      <p className="mt-2 text-xs text-zinc-500">
                        Other variants are priced below.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">
              Selling &amp; stock
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Controls how this item behaves at the register and in reports.
            </p>
            <div className="mt-6 flex flex-wrap gap-4">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-zinc-200/90 bg-zinc-50/80 px-4 py-3 text-sm font-medium dark:border-zinc-700 dark:bg-zinc-900/50">
                <input
                  type="checkbox"
                  disabled={saving}
                  className="h-4 w-4 rounded border-zinc-300 text-emerald-600"
                  checked={item.track_stock}
                  onChange={async (e) => {
                    setError(null);
                    await commit({ ...item, track_stock: e.target.checked });
                  }}
                />
                Track stock
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-zinc-200/90 bg-zinc-50/80 px-4 py-3 text-sm font-medium dark:border-zinc-700 dark:bg-zinc-900/50">
                <input
                  type="checkbox"
                  disabled={saving}
                  className="h-4 w-4 rounded border-zinc-300 text-emerald-600"
                  checked={item.sold_by_weight}
                  onChange={async (e) => {
                    setError(null);
                    await commit({
                      ...item,
                      sold_by_weight: e.target.checked,
                    });
                  }}
                />
                Sold by weight
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-zinc-200/90 bg-zinc-50/80 px-4 py-3 text-sm font-medium dark:border-zinc-700 dark:bg-zinc-900/50">
                <input
                  type="checkbox"
                  disabled={saving}
                  className="h-4 w-4 rounded border-zinc-300 text-emerald-600"
                  checked={item.item_available_for_sale !== false}
                  onChange={async (e) => {
                    setError(null);
                    await commit({
                      ...item,
                      item_available_for_sale: e.target.checked,
                    });
                  }}
                />
                Available for sale
              </label>
            </div>
            <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
              <div className="rounded-2xl bg-zinc-50/90 px-4 py-3 dark:bg-zinc-900/40">
                <dt className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Listed for sale (Loyverse)
                </dt>
                <dd className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">
                  {availableForSale === null
                    ? "—"
                    : availableForSale
                      ? "Yes"
                      : "No"}
                </dd>
              </div>
              <div className="rounded-2xl bg-zinc-50/90 px-4 py-3 dark:bg-zinc-900/40">
                <dt className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Composite item
                </dt>
                <dd className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">
                  {composite === null ? "—" : composite ? "Yes" : "No"}
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">
              Description
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Shown where Loyverse exposes product notes.
            </p>
            <div className="mt-4">
              <InlineEditableText
                value={description ?? ""}
                multiline
                disabled={saving}
                emptyHint="Add a description…"
                onSave={async (description) => {
                  setError(null);
                  await commit({ ...item, description });
                }}
                className="text-[15px] leading-relaxed text-zinc-800 dark:text-zinc-200"
              />
            </div>
          </Card>

          {posSummary && (
            <Card variant="muted" padding="md">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                At the register
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                {posSummary}
              </p>
            </Card>
          )}

          <Card padding="lg" className="overflow-hidden">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <h2 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                  Variants
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-zinc-500">
                  Same idea as Loyverse Back Office: define options and values in
                  the full editor, then edit each combination here. Per-store
                  pricing and stock sit under each row.
                </p>
                {item.options && item.options.length > 0 && (
                  <ul className="mt-4 space-y-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                    {item.options.map((opt, i) => (
                      <li key={i}>
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">
                          {opt.name ?? `Option ${i + 1}`}:{" "}
                        </span>
                        {opt.values?.length ? opt.values.join(", ") : "—"}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="flex flex-shrink-0 flex-wrap gap-2">
                <Link
                  href={`/catalog/${encodeURIComponent(itemId)}/edit`}
                  className="rounded-2xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  Full editor
                </Link>
                <button
                  type="button"
                  disabled={saving || storeIds.length === 0}
                  onClick={() => void addVariant()}
                  className="rounded-2xl bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  Add variant
                </button>
              </div>
            </div>

            <div className="mt-6 overflow-x-auto rounded-2xl border border-zinc-100 dark:border-zinc-800">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
                  <tr>
                    {(item.options ?? []).map((opt, oi) => (
                      <th key={oi} className="px-3 py-2.5">
                        {opt.name?.trim() || `Option ${oi + 1}`}
                      </th>
                    ))}
                    <th className="px-3 py-2.5">SKU</th>
                    <th className="px-3 py-2.5">Barcode</th>
                    <th className="px-3 py-2.5">Cost</th>
                    <th className="px-3 py-2.5">Default price</th>
                    <th className="px-3 py-2.5"> </th>
                  </tr>
                </thead>
                <tbody>
                  {item.variants?.map((v, vi) => {
                    const optCount = item.options?.length ?? 0;
                    const colSpan = optCount + 5;
                    return (
                      <Fragment key={v.variant_id || `idx-${vi}`}>
                        <tr className="border-t border-zinc-100 dark:border-zinc-800">
                          {(item.options ?? []).map((_, oi) => (
                            <td key={oi} className="px-3 py-2 align-top">
                              <InlineEditableText
                                value={v.option_values?.[oi] ?? ""}
                                disabled={saving}
                                emptyHint="—"
                                onSave={async (val) => {
                                  setError(null);
                                  await commit(
                                    patchVariantOptionValueAt(
                                      item,
                                      vi,
                                      oi,
                                      val,
                                    ),
                                  );
                                }}
                                className="font-sans text-sm font-medium text-zinc-900 dark:text-zinc-100"
                              />
                            </td>
                          ))}
                          <td className="px-3 py-2 align-top">
                            <InlineEditableText
                              value={v.sku}
                              disabled={saving}
                              onSave={async (sku) => {
                                setError(null);
                                await commit(patchVariantAt(item, vi, { sku }));
                              }}
                              className="font-sans text-sm font-medium text-zinc-900 dark:text-zinc-100"
                            />
                          </td>
                          <td className="px-3 py-2 align-top">
                            <InlineEditableText
                              value={v.barcode ?? ""}
                              disabled={saving}
                              emptyHint="—"
                              onSave={async (barcode) => {
                                setError(null);
                                await commit(
                                  patchVariantAt(item, vi, {
                                    barcode: barcode || undefined,
                                  }),
                                );
                              }}
                              className="font-sans text-sm font-medium text-zinc-900 dark:text-zinc-100"
                            />
                          </td>
                          <td className="px-3 py-2 align-top">
                            <InlineEditableNumber
                              value={v.cost}
                              disabled={saving}
                              onSave={async (cost) => {
                                setError(null);
                                await commit(patchVariantAt(item, vi, { cost }));
                              }}
                            />
                          </td>
                          <td className="px-3 py-2 align-top">
                            <InlineEditableNumber
                              value={v.default_price ?? 0}
                              disabled={saving}
                              onSave={async (default_price) => {
                                setError(null);
                                await commit(
                                  patchVariantAt(item, vi, {
                                    default_price,
                                    default_pricing_type: "FIXED",
                                  }),
                                );
                              }}
                            />
                          </td>
                          <td className="px-3 py-2 align-top text-right">
                            {item.variants.length > 1 ? (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void removeVariant(vi)}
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
                              Per store
                            </p>
                            <div className="overflow-x-auto rounded-xl border border-zinc-100 bg-white dark:border-zinc-800 dark:bg-zinc-950">
                              <table className="w-full min-w-[640px] text-left text-sm">
                                <thead>
                                  <tr className="border-b border-zinc-200 bg-zinc-50/90 dark:border-zinc-600 dark:bg-zinc-900/80">
                                    <th className="px-4 py-3 font-semibold">
                                      Store
                                    </th>
                                    <th className="px-4 py-3 font-semibold">
                                      Price
                                    </th>
                                    <th className="px-4 py-3 font-semibold">
                                      For sale
                                    </th>
                                    <th className="px-4 py-3 font-semibold">
                                      Low
                                    </th>
                                    <th className="px-4 py-3 font-semibold">
                                      Optimal
                                    </th>
                                    <th className="px-4 py-3 font-semibold">
                                      In stock
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {v.stores?.map((s, si) => {
                                    const k = `${v.variant_id}_${s.store_id}`;
                                    const invStock =
                                      stockByKey[k] ??
                                      (typeof s.in_stock === "number"
                                        ? s.in_stock
                                        : undefined);
                                    return (
                                      <tr
                                        key={s.store_id}
                                        className="border-t border-zinc-100 dark:border-zinc-800"
                                      >
                                        <td
                                          className="px-4 py-3 text-sm font-medium text-zinc-900 dark:text-zinc-100"
                                          title={`Loyverse store ID: ${s.store_id}`}
                                        >
                                          {storeLabels[s.store_id] ??
                                            shortenId(s.store_id)}
                                        </td>
                                        <td className="px-4 py-3">
                                          <InlineEditableNumber
                                            value={s.price}
                                            disabled={saving}
                                            onSave={async (price) => {
                                              setError(null);
                                              await commit(
                                                patchVariantStoreAt(
                                                  item,
                                                  vi,
                                                  si,
                                                  {
                                                    price,
                                                  },
                                                ),
                                              );
                                            }}
                                          />
                                        </td>
                                        <td className="px-4 py-3">
                                          <input
                                            type="checkbox"
                                            disabled={saving}
                                            className="h-4 w-4 rounded border-zinc-300"
                                            checked={
                                              s.available_for_sale !== false
                                            }
                                            onChange={async (e) => {
                                              setError(null);
                                              await commit(
                                                patchVariantStoreAt(
                                                  item,
                                                  vi,
                                                  si,
                                                  {
                                                    available_for_sale:
                                                      e.target.checked,
                                                  },
                                                ),
                                              );
                                            }}
                                          />
                                        </td>
                                        <td className="px-4 py-3 text-zinc-600">
                                          {s.low_stock ?? "—"}
                                        </td>
                                        <td className="px-4 py-3 text-zinc-600">
                                          {s.optimal_stock ?? "—"}
                                        </td>
                                        <td className="px-4 py-3">
                                          {item.track_stock && v.variant_id ? (
                                            <InlineEditableNumber
                                              value={invStock ?? 0}
                                              disabled={pushingStock || saving}
                                              step={1}
                                              onSave={async (in_stock) => {
                                                setError(null);
                                                const next = {
                                                  ...stockByKey,
                                                  [k]: in_stock,
                                                };
                                                await pushInventory(next);
                                              }}
                                            />
                                          ) : (
                                            <span className="text-zinc-500">
                                              {invStock ?? "—"}
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card variant="muted" padding="md">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Web &amp; links
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              URL slug, internal reference, and hosted image.
            </p>
            <div className="mt-5 space-y-5">
              <FieldRow label="URL handle">
                <InlineEditableText
                  value={item.handle}
                  disabled={saving}
                  onSave={async (handle) => {
                    setError(null);
                    await commit({ ...item, handle });
                  }}
                  className="text-zinc-800 dark:text-zinc-200"
                />
              </FieldRow>
              <FieldRow label="Reference">
                <InlineEditableText
                  value={item.reference_id ?? ""}
                  disabled={saving}
                  emptyHint="—"
                  onSave={async (reference_id) => {
                    setError(null);
                    await commit({
                      ...item,
                      reference_id: reference_id.trim() || undefined,
                    });
                  }}
                  className="font-sans text-sm font-medium text-zinc-900 dark:text-zinc-100"
                />
              </FieldRow>
              <FieldRow label="Image URL">
                <InlineEditableText
                  value={item.image_url ?? ""}
                  disabled={saving}
                  emptyHint="Optional"
                  onSave={async (url) => {
                    setError(null);
                    await commit({
                      ...item,
                      image_url: url.trim() || undefined,
                    });
                  }}
                  className="break-all text-sm"
                />
              </FieldRow>
            </div>
          </Card>

          {extraFields.length > 0 && (
            <Card variant="outline" padding="md">
              <h2 className="text-base font-semibold text-zinc-800 dark:text-zinc-200">
                Additional API fields
              </h2>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                {extraFields.map(({ key, value }) => (
                  <div key={key}>
                      <dt className="font-sans text-xs font-medium text-zinc-500">{key}</dt>
                    <dd className="break-all text-zinc-800 dark:text-zinc-200">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}

          <SectionCard title="History" hint="Timestamps from Loyverse.">
            <FieldRow label="Created">
              <time dateTime={item.created_at}>
                {formatDateTime(item.created_at)}
              </time>
            </FieldRow>
            <FieldRow label="Last updated">
              <time dateTime={item.updated_at}>
                {formatDateTime(item.updated_at)}
              </time>
            </FieldRow>
            {item.deleted_at && (
              <FieldRow label="Deleted">
                <time className="text-red-600" dateTime={item.deleted_at}>
                  {formatDateTime(item.deleted_at)}
                </time>
              </FieldRow>
            )}
          </SectionCard>

          <Card variant="outline" padding="md">
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                Technical IDs
              </summary>
              <div className="mt-4 space-y-3 text-sm">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Product
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 break-all font-sans text-xs text-zinc-700 dark:text-zinc-300">
                    {item.id}
                    <CopyIdButton value={item.id} />
                  </div>
                </div>
                {item.variants?.map((v, vi) => (
                  <div key={v.variant_id ?? vi}>
                    <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      Variant {vi + 1}
                      {v.variant_label ? ` · ${v.variant_label}` : ""}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 break-all font-sans text-xs text-zinc-700 dark:text-zinc-300">
                      {v.variant_id ?? "—"}
                      {v.variant_id ? (
                        <CopyIdButton value={v.variant_id} />
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </details>
          </Card>
        </div>
      )}
    </PageShell>
  );
}
