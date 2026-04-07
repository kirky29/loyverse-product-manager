"use client";

import { useState } from "react";
import type { LoyverseCategory } from "@/lib/loyverse/types";
import { authedFetch } from "@/lib/api/browser";

const inputClass =
  "rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100";

type Props = {
  value: string;
  categories: LoyverseCategory[];
  onCategoriesChange: (next: LoyverseCategory[]) => void;
  /** When picking an existing row, `meta` is omitted. After create, `meta.category` is set. */
  onSelect: (
    categoryId: string | undefined,
    meta?: { category: LoyverseCategory },
  ) => void | Promise<void>;
  disabled?: boolean;
};

export function CategorySelectWithCreate({
  value,
  categories,
  onCategoriesChange,
  onSelect,
  disabled,
}: Props) {
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const sorted = [...categories].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );

  const handleCreate = async () => {
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    setCreateError(null);
    try {
      const res = await authedFetch("/api/loyverse/categories", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      const data = (await res.json()) as {
        category?: LoyverseCategory;
        error?: string;
      };
      if (!res.ok) {
        setCreateError(data.error ?? "Could not create category");
        return;
      }
      if (!data.category?.id) {
        setCreateError("Invalid response from server");
        return;
      }
      const next = [...categories, data.category].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
      onCategoriesChange(next);
      setNewName("");
      await onSelect(data.category.id, { category: data.category });
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : "Failed");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-2">
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const id = e.target.value.trim() || undefined;
          void onSelect(id);
        }}
        className="w-full max-w-md rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
      >
        <option value="">None</option>
        {sorted.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          placeholder="New category name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          disabled={disabled || creating}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void handleCreate();
            }
          }}
          className={`${inputClass} min-w-[12rem] max-w-md flex-1`}
        />
        <button
          type="button"
          disabled={disabled || creating || !newName.trim()}
          onClick={() => void handleCreate()}
          className="shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
        >
          {creating ? "Adding…" : "Add category"}
        </button>
      </div>
      {createError && (
        <p className="text-xs text-red-600 dark:text-red-400">{createError}</p>
      )}
    </div>
  );
}
