"use client";

import { useEffect, useState } from "react";
import type { InventoryLevel } from "@/lib/loyverse/types";
import { useAuth } from "@/components/auth/AuthProvider";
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
import { formatDateTime, shortenId } from "@/lib/formatDisplay";
import { useLoyverseStores } from "@/hooks/useLoyverseStores";

export function InventoryTable() {
  const { user, loading } = useAuth();
  const [rows, setRows] = useState<InventoryLevel[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const { labelById: storeLabels } = useLoyverseStores();

  useEffect(() => {
    if (!user) return;
    const db = getFirebaseFirestore();
    const q = query(
      collection(db, "users", user.uid, "inventoryLevels"),
      orderBy("updated_at", "desc"),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setRows(snap.docs.map((d) => d.data() as InventoryLevel));
        setErr(null);
      },
      (e) => setErr(e.message),
    );
    return () => unsub();
  }, [user]);

  if (loading) {
    return (
      <PageShell width="wide">
        <p className="text-zinc-500">Loading…</p>
      </PageShell>
    );
  }
  if (!user) {
    return (
      <PageShell width="wide">
        <p className="text-zinc-600 dark:text-zinc-400">
          Sign in to view inventory.
        </p>
      </PageShell>
    );
  }

  return (
    <PageShell width="wide">
      <PageHeader
        eyebrow="Stock"
        title="Inventory"
        description="On-hand quantity by store and variant. Sync from Loyverse to refresh."
      />
      {err && (
        <p className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {err} (If this is a new project, create the Firestore index when
          prompted in the console.)
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => {
          const storeName =
            storeLabels[row.store_id] ?? shortenId(row.store_id);
          return (
            <Card key={`${row.store_id}_${row.variant_id}`} padding="md">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Store
              </p>
              <p
                className="mt-1 text-lg font-semibold text-zinc-950 dark:text-white"
                title={row.store_id}
              >
                {storeName}
              </p>
              <p
                className="mt-4 text-xs font-semibold uppercase tracking-wider text-zinc-400"
              >
                Variant
              </p>
              <p
                className="mt-1 font-sans text-sm font-medium text-zinc-600 dark:text-zinc-400"
                title={row.variant_id}
              >
                {shortenId(row.variant_id)}
              </p>
              <div className="mt-6 flex items-end justify-between gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    In stock
                  </p>
                  <p className="mt-1 text-3xl font-semibold tabular-nums text-zinc-950 dark:text-white">
                    {row.in_stock}
                  </p>
                </div>
                <time
                  className="text-right text-xs font-medium text-zinc-400"
                  dateTime={row.updated_at}
                >
                  {formatDateTime(row.updated_at)}
                </time>
              </div>
            </Card>
          );
        })}
      </div>

      {rows.length === 0 && !err && (
        <Card variant="muted" className="text-center">
          <p className="text-zinc-600 dark:text-zinc-400">
            No inventory rows yet. Run a sync from the dashboard.
          </p>
        </Card>
      )}
    </PageShell>
  );
}
