"use client";

import { usePullFromLoyverse } from "@/hooks/usePullFromLoyverse";

type Props = {
  /** Smaller style for header; errors/success use alert(). */
  compact?: boolean;
  className?: string;
  /** Called after a successful pull (e.g. refresh Firestore summary). */
  onSynced?: () => void | Promise<void>;
};

const base =
  "font-semibold shadow-sm transition-colors disabled:opacity-50";

export function PullFromLoyverseButton({ compact, className, onSynced }: Props) {
  const { syncing, message, pull } = usePullFromLoyverse();

  const handleClick = async () => {
    const result = await pull();
    if (result.ok) {
      await onSynced?.();
    }
    if (compact) {
      if (result.ok && result.summary) {
        const s = result.summary;
        window.alert(
          `Synced: ${s.items ?? 0} items, ${s.categories ?? 0} categories, ${s.stores ?? 0} stores, ${s.inventoryLevels ?? 0} inventory rows.`,
        );
      } else if (!result.ok && result.error) {
        window.alert(result.error);
      }
    }
  };

  return (
    <div className={compact ? "inline-flex flex-col items-end" : "space-y-3"}>
      <button
        type="button"
        disabled={syncing}
        onClick={() => void handleClick()}
        className={
          className ??
          (compact
            ? `${base} rounded-xl bg-emerald-600 px-3.5 py-2 text-sm text-white hover:bg-emerald-500`
            : `${base} rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm text-white hover:bg-emerald-500`)
        }
        title="Pull items, categories, and inventory from Loyverse into Firestore"
      >
        {syncing ? "Syncing…" : compact ? "Sync" : "Pull from Loyverse"}
      </button>
      {!compact && message && (
        <p className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-800 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
          {message}
        </p>
      )}
    </div>
  );
}
