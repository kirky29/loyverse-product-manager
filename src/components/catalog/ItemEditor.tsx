"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  collection,
  getDocs,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import type {
  InventoryLevel,
  LoyverseCategory,
  LoyverseItem,
} from "@/lib/loyverse/types";
import { useAuth } from "@/components/auth/AuthProvider";
import { authedFetch } from "@/lib/api/browser";
import { getFirebaseFirestore } from "@/lib/firebase/client";
import { ItemFormFields } from "@/components/catalog/ItemFormFields";
import {
  alignVariantStoresWithShopList,
  buildInventoryLevelsPayload,
  createDraftForNewProduct,
  normalizeItemFromApi,
  stripInStockFromItemPayload,
} from "@/lib/loyverse/itemFormState";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { useLoyverseStores } from "@/hooks/useLoyverseStores";

type Props = {
  mode: "create" | "edit";
  itemId?: string;
};

export function ItemEditor({ mode, itemId }: Props) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { stores, storesReady } = useLoyverseStores();
  const [draft, setDraft] = useState<LoyverseItem | null>(null);
  const [stockByKey, setStockByKey] = useState<Record<string, number>>({});
  const [categories, setCategories] = useState<LoyverseCategory[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(mode === "edit");
  const [createSeeded, setCreateSeeded] = useState(false);

  const storeIdsKey = useMemo(
    () => stores.map((s) => s.id).sort().join(","),
    [stores],
  );

  const loadCategories = useCallback(async () => {
    if (!user) return;
    const db = getFirebaseFirestore();
    const q = query(
      collection(db, "users", user.uid, "categories"),
      orderBy("name"),
    );
    const snap = await getDocs(q);
    setCategories(snap.docs.map((d) => d.data() as LoyverseCategory));
  }, [user]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    if (mode !== "create" || !storesReady || createSeeded) return;
    setDraft(createDraftForNewProduct(stores.map((s) => s.id)));
    setCreateSeeded(true);
  }, [mode, stores, storesReady, createSeeded]);

  useEffect(() => {
    if (!draft || stores.length === 0) return;
    setDraft((prev) => {
      if (!prev) return prev;
      if (!prev.variants.some((v) => v.stores.length === 0)) return prev;
      return alignVariantStoresWithShopList(
        prev,
        stores.map((s) => s.id),
      );
    });
  }, [draft?.id, storeIdsKey]);

  useEffect(() => {
    if (mode !== "edit" || !itemId || !user) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await authedFetch(
          `/api/loyverse/items/${encodeURIComponent(itemId)}`,
        );
        const data = (await res.json()) as { item?: LoyverseItem; error?: string };
        if (!res.ok) {
          setError(data.error ?? "Failed to load item");
          return;
        }
        if (!cancelled && data.item) {
          setDraft(normalizeItemFromApi(data.item));
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Load failed");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, itemId, user]);

  const variantIdsKey = useMemo(() => {
    if (!draft?.variants.length) return "";
    return draft.variants.map((v) => v.variant_id).join(",");
  }, [draft?.variants]);

  useEffect(() => {
    if (mode !== "edit" || !user || !draft) return;
    const variantIds = draft.variants.map((v) => v.variant_id).filter(Boolean);
    if (variantIds.length === 0) return;

    let cancelled = false;
    (async () => {
      const db = getFirebaseFirestore();
      const out: Record<string, number> = {};
      const chunkSize = 30;
      for (let i = 0; i < variantIds.length; i += chunkSize) {
        const chunk = variantIds.slice(i, i + chunkSize);
        const q = query(
          collection(db, "users", user.uid, "inventoryLevels"),
          where("variant_id", "in", chunk),
        );
        const snap = await getDocs(q);
        snap.docs.forEach((d) => {
          const row = d.data() as InventoryLevel;
          out[`${row.variant_id}_${row.store_id}`] = row.in_stock;
        });
      }
      if (!cancelled) {
        setStockByKey((prev) => ({ ...prev, ...out }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, user, draft?.id, variantIdsKey]);

  const showInventoryInputs = mode === "edit" && Boolean(itemId);

  const onStockChange = (variantId: string, storeId: string, value: number) => {
    setStockByKey((prev) => ({
      ...prev,
      [`${variantId}_${storeId}`]: value,
    }));
  };

  const saveToLoyverse = async () => {
    if (!draft) return;
    setMessage(null);
    setError(null);

    const payload = stripInStockFromItemPayload(draft);

    setSaving(true);
    try {
      if (mode === "create") {
        const res = await authedFetch("/api/loyverse/items", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as { item?: LoyverseItem; error?: string };
        if (!res.ok) {
          setError(data.error ?? "Create failed");
          return;
        }
        setMessage("Product created in Loyverse.");
        if (data.item?.id) {
          router.push(`/catalog/${encodeURIComponent(data.item.id)}`);
        }
        return;
      }

      if (!itemId) return;

      const res = await authedFetch(
        `/api/loyverse/items/${encodeURIComponent(itemId)}`,
        {
          method: "PUT",
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json()) as { item?: LoyverseItem; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Update failed");
        return;
      }

      const saved = data.item;
      const inventoryLevels = saved
        ? buildInventoryLevelsPayload(saved, stockByKey)
        : [];
      if (saved?.track_stock && inventoryLevels.length > 0) {
        const invRes = await authedFetch("/api/loyverse/inventory", {
          method: "POST",
          body: JSON.stringify({ inventory_levels: inventoryLevels }),
        });
        const invData = (await invRes.json()) as { error?: string };
        if (!invRes.ok) {
          setError(
            invData.error ??
              "Product saved but inventory could not be updated.",
          );
          return;
        }
      }

      setMessage("Saved to Loyverse.");
      if (saved?.id) {
        router.push(`/catalog/${encodeURIComponent(saved.id)}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <PageShell width="wide">
        <p className="text-zinc-500">Loading…</p>
      </PageShell>
    );
  }

  if (!user) {
    return (
      <PageShell width="wide">
        <p className="text-zinc-600">
          <Link href="/login" className="underline">
            Sign in
          </Link>{" "}
          to edit products.
        </p>
      </PageShell>
    );
  }

  return (
    <PageShell width="wide">
      <nav className="mb-6 text-sm">
        <Link
          href="/catalog"
          className="text-emerald-800 hover:underline dark:text-emerald-400"
        >
          ← Products
        </Link>
      </nav>
      <PageHeader
        eyebrow={mode === "create" ? "Create" : "Edit"}
        title={mode === "create" ? "New product" : "Edit product"}
        description="Change fields below, then save to Loyverse. After creating, open the product for images and per-store stock."
      />

      {stores.length > 0 && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          <span className="font-medium">Stores:</span>{" "}
          {stores.map((s) => s.name ?? s.id).join(", ")}
        </p>
      )}

      {loading && mode === "edit" && (
        <p className="text-zinc-500">Loading item from Loyverse…</p>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}
      {message && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {message}
        </p>
      )}

      {draft && (
        <>
          <ItemFormFields
            draft={draft}
            setDraft={setDraft}
            stores={stores}
            categories={categories}
            onCategoriesChange={setCategories}
            stockByKey={stockByKey}
            onStockChange={onStockChange}
            showInventoryInputs={showInventoryInputs}
            productIdForImage={
              mode === "edit" && itemId ? itemId : undefined
            }
            disabled={saving || (mode === "edit" && loading)}
          />

          <div className="flex flex-wrap items-center gap-3 border-t border-zinc-200 pt-8 dark:border-zinc-800">
            <button
              type="button"
              disabled={
                saving ||
                (mode === "edit" && loading) ||
                !(draft.item_name?.trim() ?? "")
              }
              onClick={() => void saveToLoyverse()}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              {saving
                ? "Saving…"
                : mode === "create"
                  ? "Create in Loyverse"
                  : "Save to Loyverse"}
            </button>
            {mode === "create" && (
              <p className="text-sm text-zinc-500">
                After creating, open the product to set stock counts per store.
              </p>
            )}
          </div>
        </>
      )}

      {!draft && mode === "create" && storesReady && (
        <p className="text-zinc-500">Preparing form…</p>
      )}

      <p className="text-xs text-zinc-500">
        Field reference:{" "}
        <a
          href="https://developer.loyverse.com/docs/"
          className="text-emerald-700 underline dark:text-emerald-400"
          target="_blank"
          rel="noopener noreferrer"
        >
          Loyverse API docs
        </a>
      </p>
    </PageShell>
  );
}
