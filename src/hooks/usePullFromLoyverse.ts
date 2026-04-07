"use client";

import { useCallback, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { authedFetch } from "@/lib/api/browser";

type Summary = {
  categories?: number;
  items?: number;
  inventoryLevels?: number;
  stores?: number;
};

export function usePullFromLoyverse() {
  const { user } = useAuth();
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const pull = useCallback(async (): Promise<{
    ok: boolean;
    summary?: Summary;
    error?: string;
  }> => {
    if (!user) {
      const err = "Sign in first.";
      setMessage(err);
      return { ok: false, error: err };
    }
    setSyncing(true);
    setMessage(null);
    try {
      const res = await authedFetch("/api/sync/pull", { method: "POST" });
      const data = (await res.json()) as {
        error?: string;
        summary?: Summary;
      };
      if (!res.ok) {
        const err = data.error ?? "Sync failed";
        setMessage(err);
        return { ok: false, error: err };
      }
      const text = `Synced: ${data.summary?.items ?? 0} items, ${data.summary?.categories ?? 0} categories, ${data.summary?.stores ?? 0} stores, ${data.summary?.inventoryLevels ?? 0} inventory rows.`;
      setMessage(text);
      return { ok: true, summary: data.summary };
    } catch (e) {
      const err = e instanceof Error ? e.message : "Sync failed";
      setMessage(err);
      return { ok: false, error: err };
    } finally {
      setSyncing(false);
    }
  }, [user]);

  return { syncing, message, setMessage, pull };
}
