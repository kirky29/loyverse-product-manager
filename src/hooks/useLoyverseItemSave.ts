"use client";

import { useCallback, useState } from "react";
import { authedFetch } from "@/lib/api/browser";
import { stripInStockFromItemPayload } from "@/lib/loyverse/itemFormState";
import type { LoyverseItem } from "@/lib/loyverse/types";

export function useLoyverseItemSave() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const commit = useCallback(async (item: LoyverseItem) => {
    if (!item.id) {
      setError("Missing product id");
      throw new Error("Missing product id");
    }
    setSaving(true);
    setError(null);
    try {
      const res = await authedFetch(
        `/api/loyverse/items/${encodeURIComponent(item.id)}`,
        {
          method: "PUT",
          body: JSON.stringify(stripInStockFromItemPayload(item)),
        },
      );
      const data = (await res.json()) as { item?: LoyverseItem; error?: string };
      if (!res.ok) {
        const msg = data.error ?? "Save failed";
        setError(msg);
        throw new Error(msg);
      }
      return data.item;
    } catch (e) {
      if (e instanceof Error && e.message !== "Missing product id") {
        setError(e.message);
      }
      throw e;
    } finally {
      setSaving(false);
    }
  }, []);

  return { commit, saving, error, setError };
}
