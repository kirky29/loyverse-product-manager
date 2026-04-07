"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { useAuth } from "@/components/auth/AuthProvider";
import { authedFetch } from "@/lib/api/browser";
import { getFirebaseFirestore } from "@/lib/firebase/client";
import { shortenId } from "@/lib/formatDisplay";
import {
  normalizeLoyverseStore,
  normalizeLoyverseStores,
} from "@/lib/loyverse/storeNormalize";
import type { LoyverseStore } from "@/lib/loyverse/types";

/**
 * Merges stores from the Loyverse API with mirrored Firestore docs (from sync).
 * Firestore wins on name when both exist — names come from the last successful pull.
 */
function mergeStores(
  apiList: LoyverseStore[],
  firestoreById: Map<string, LoyverseStore>,
): LoyverseStore[] {
  const byId = new Map<string, LoyverseStore>();

  for (const raw of apiList) {
    const s = normalizeLoyverseStore(raw);
    if (s.id) byId.set(s.id, s);
  }

  for (const [id, raw] of firestoreById) {
    const prev = byId.get(id);
    const fs = normalizeLoyverseStore({ ...raw, id });
    const name =
      fs.name?.trim() || prev?.name?.trim() || undefined;
    byId.set(id, {
      id,
      name,
      created_at: fs.created_at ?? prev?.created_at,
      updated_at: fs.updated_at ?? prev?.updated_at,
    });
  }

  return Array.from(byId.values()).sort((a, b) => {
    const an = (a.name ?? a.id).toLowerCase();
    const bn = (b.name ?? b.id).toLowerCase();
    return an.localeCompare(bn, undefined, { sensitivity: "base" });
  });
}

export function useLoyverseStores() {
  const { user } = useAuth();
  const [apiStores, setApiStores] = useState<LoyverseStore[]>([]);
  const [apiFetched, setApiFetched] = useState(false);
  const [firestoreById, setFirestoreById] = useState<
    Map<string, LoyverseStore>
  >(new Map());

  useEffect(() => {
    if (!user) {
      setFirestoreById(new Map());
      return;
    }
    const db = getFirebaseFirestore();
    const unsub = onSnapshot(
      collection(db, "users", user.uid, "stores"),
      (snap) => {
        const m = new Map<string, LoyverseStore>();
        for (const d of snap.docs) {
          const data = d.data() as Record<string, unknown>;
          const id = String(data.id ?? d.id);
          if (!id) continue;
          m.set(id, normalizeLoyverseStore({ ...data, id }));
        }
        setFirestoreById(m);
      },
      () => {},
    );
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user) {
      setApiStores([]);
      setApiFetched(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await authedFetch("/api/loyverse/stores");
        const data = (await res.json()) as {
          stores?: unknown[];
          error?: string;
        };
        if (cancelled) return;
        const raw = data.stores ?? [];
        setApiStores(normalizeLoyverseStores(raw));
      } catch {
        if (!cancelled) setApiStores([]);
      } finally {
        if (!cancelled) setApiFetched(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  return useMemo(() => {
    const stores = mergeStores(apiStores, firestoreById);
    const labelById: Record<string, string> = {};
    for (const s of stores) {
      labelById[s.id] = s.name?.trim() || shortenId(s.id);
    }
    return {
      stores,
      labelById,
      /** True after the first GET /api/loyverse/stores attempt finishes (even if empty). */
      storesReady: !user ? false : apiFetched,
    };
  }, [user, apiStores, apiFetched, firestoreById]);
}
