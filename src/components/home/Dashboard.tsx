"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Timestamp } from "firebase/firestore";
import { useAuth } from "@/components/auth/AuthProvider";
import { PullFromLoyverseButton } from "@/components/sync/PullFromLoyverseButton";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";

type SyncState = {
  lastPullAt?: Timestamp | null;
  lastPullError?: string | null;
  summary?: {
    categories?: number;
    items?: number;
    inventoryLevels?: number;
    stores?: number;
  };
};

export function Dashboard() {
  const { user, loading } = useAuth();
  const [syncState, setSyncState] = useState<SyncState | null>(null);

  const loadSyncState = useCallback(async () => {
    if (!user) return;
    const { getFirebaseFirestore } = await import("@/lib/firebase/client");
    const { doc, getDoc } = await import("firebase/firestore");
    const ref = doc(getFirebaseFirestore(), `users/${user.uid}/sync/state`);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      setSyncState(snap.data() as SyncState);
    }
  }, [user]);

  useEffect(() => {
    void loadSyncState();
  }, [loadSyncState]);

  if (loading) {
    return (
      <PageShell>
        <p className="text-zinc-500 dark:text-zinc-400">Loading session…</p>
      </PageShell>
    );
  }

  if (!user) {
    return (
      <PageShell width="narrow">
        <Card padding="lg">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">
            Loyverse product sync
          </h1>
          <p className="mt-3 text-zinc-600 dark:text-zinc-400">
            Pull items, categories, and inventory from Loyverse into Firebase.
            Your access token stays on the server.
          </p>
          <p className="mt-3 text-sm text-zinc-500">
            After you sign in, use <strong>Pull</strong> here or{" "}
            <strong>Sync</strong> in the header.
          </p>
          <Link
            href="/login"
            className="mt-8 inline-flex rounded-2xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Sign in to continue
          </Link>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Connect Loyverse, then sync to mirror your catalog and inventory in Firestore."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" padding="lg">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Actions
          </h2>
          <div className="mt-6 flex flex-wrap gap-3">
            <PullFromLoyverseButton onSynced={() => void loadSyncState()} />
            <Link
              href="/settings"
              className="inline-flex items-center rounded-2xl border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              API settings
            </Link>
            <Link
              href="/catalog"
              className="inline-flex items-center rounded-2xl border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              Browse products
            </Link>
          </div>
        </Card>

        <Card padding="lg">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Last sync
          </h2>
          {syncState?.lastPullError && (
            <p className="mt-3 text-sm text-red-600 dark:text-red-400">
              {syncState.lastPullError}
            </p>
          )}
          {syncState?.lastPullAt != null && (
            <p className="mt-3 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              {syncState.lastPullAt instanceof Timestamp
                ? syncState.lastPullAt.toDate().toLocaleString()
                : "—"}
            </p>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="md">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Categories
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-zinc-950 dark:text-white">
            {syncState?.summary?.categories ?? "—"}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Products
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-zinc-950 dark:text-white">
            {syncState?.summary?.items ?? "—"}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Stores
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-zinc-950 dark:text-white">
            {syncState?.summary?.stores ?? "—"}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Inventory rows
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-zinc-950 dark:text-white">
            {syncState?.summary?.inventoryLevels ?? "—"}
          </p>
        </Card>
      </div>
    </PageShell>
  );
}
