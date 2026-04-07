"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { LoyverseCategory, LoyverseItem } from "@/lib/loyverse/types";
import { useAuth } from "@/components/auth/AuthProvider";
import { InlineEditableText } from "@/components/ui/InlineEditableText";
import { useLoyverseItemSave } from "@/hooks/useLoyverseItemSave";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import { getFirebaseFirestore } from "@/lib/firebase/client";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatDateTime, shortenId } from "@/lib/formatDisplay";

function CatalogNameCell({ item }: { item: LoyverseItem }) {
  const { commit, saving, error, setError } = useLoyverseItemSave();
  return (
    <div
      className="min-w-0"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <InlineEditableText
        value={item.item_name}
        disabled={saving}
        onSave={async (name) => {
          setError(null);
          await commit({ ...item, item_name: name });
        }}
        className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white"
      />
      {error && (
        <span className="mt-1 block text-xs text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </div>
  );
}

function CatalogSkuCell({ item }: { item: LoyverseItem }) {
  const { commit, saving, setError } = useLoyverseItemSave();
  const v0 = item.variants?.[0];
  if (!v0) {
    return <span className="text-zinc-400">—</span>;
  }
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <InlineEditableText
        value={v0.sku}
        disabled={saving}
        onSave={async (sku) => {
          setError(null);
          const variants = [...item.variants];
          variants[0] = { ...variants[0], sku };
          await commit({ ...item, variants });
        }}
        className="font-sans text-sm font-medium tabular-nums tracking-normal text-zinc-700 dark:text-zinc-300"
        emptyHint="—"
      />
    </div>
  );
}

function categoryLabel(
  categoryId: string | undefined,
  categoryById: Record<string, string>,
): { text: string; title?: string } {
  if (!categoryId) return { text: "—" };
  const name = categoryById[categoryId];
  if (name) return { text: name };
  return {
    text: `Unknown (${shortenId(categoryId)})`,
    title: categoryId,
  };
}

export function CatalogTable() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [rows, setRows] = useState<LoyverseItem[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [categoryById, setCategoryById] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user) return;
    const db = getFirebaseFirestore();
    const q = query(
      collection(db, "users", user.uid, "items"),
      orderBy("updated_at", "desc"),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setRows(snap.docs.map((d) => d.data() as LoyverseItem));
        setErr(null);
      },
      (e) => setErr(e.message),
    );
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const db = getFirebaseFirestore();
    const q = query(
      collection(db, "users", user.uid, "categories"),
      orderBy("name"),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const m: Record<string, string> = {};
        for (const d of snap.docs) {
          const c = d.data() as LoyverseCategory;
          m[c.id] = c.name;
        }
        setCategoryById(m);
      },
      () => {},
    );
    return () => unsub();
  }, [user]);

  if (loading) {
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
          Sign in to view catalog.
        </p>
      </PageShell>
    );
  }

  return (
    <PageShell width="wide">
      <PageHeader
        eyebrow="Catalog"
        title="Products"
        description="Your Loyverse mirror. Names and SKUs are editable here — tap a card for full details, pricing, and stock."
        actions={
          <Link
            href="/catalog/new"
            className="rounded-2xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            New product
          </Link>
        }
      />

      {err && (
        <p className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {err} (Firestore index may be building—wait a minute and refresh.)
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((item) => {
          const cat = categoryLabel(item.category_id, categoryById);
          return (
            <Card
              key={item.id}
              padding="none"
              className="group cursor-pointer transition-shadow hover:shadow-md"
            >
              <button
                type="button"
                className="w-full rounded-3xl p-5 text-left"
                onClick={() =>
                  router.push(`/catalog/${encodeURIComponent(item.id)}`)
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <CatalogNameCell item={item} />
                  <time
                    className="shrink-0 text-xs font-medium text-zinc-400"
                    dateTime={item.updated_at}
                  >
                    {formatDateTime(item.updated_at)}
                  </time>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    SKU
                  </span>
                  <div className="min-w-0 flex-1">
                    <CatalogSkuCell item={item} />
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge tone="accent" title={cat.title}>
                    {cat.text}
                  </Badge>
                </div>
                <p className="mt-5 text-xs font-medium text-emerald-700 opacity-0 transition-opacity group-hover:opacity-100 dark:text-emerald-400">
                  Open product →
                </p>
              </button>
            </Card>
          );
        })}
      </div>

      {rows.length === 0 && !err && (
        <Card variant="muted" className="text-center">
          <p className="text-zinc-600 dark:text-zinc-400">
            No products yet. Create one or run a sync after connecting Loyverse
            in Settings.
          </p>
        </Card>
      )}
    </PageShell>
  );
}
