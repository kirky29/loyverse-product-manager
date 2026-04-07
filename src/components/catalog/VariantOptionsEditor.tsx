"use client";

import type { LoyverseItemOption } from "@/lib/loyverse/types";

const MAX_OPTIONS = 3;

const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-sans text-sm font-medium text-zinc-900 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100";

const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-300";

const btnSecondary =
  "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 shadow-sm hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800";

type Props = {
  options: LoyverseItemOption[] | undefined;
  onChange: (next: LoyverseItemOption[] | undefined) => void;
  disabled?: boolean;
};

export function VariantOptionsEditor({ options, onChange, disabled }: Props) {
  const rows = options ?? [];

  const patchRow = (i: number, patch: Partial<LoyverseItemOption>) => {
    const next = [...rows];
    next[i] = { ...next[i], ...patch };
    onChange(next);
  };

  const setValuesFromString = (i: number, raw: string) => {
    const values = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    patchRow(i, { values });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Variant options
          </h3>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-zinc-500">
            Add up to three options (for example Size, Color). Enter values
            separated by commas — Loyverse builds every combination as a
            variant row.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {rows.length === 0 ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange([{ name: "", values: [] }])}
              className={btnSecondary}
            >
              Add variant options
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={disabled || rows.length >= MAX_OPTIONS}
                onClick={() => onChange([...rows, { name: "", values: [] }])}
                className={btnSecondary}
              >
                Add option
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (rows.length <= 1) {
                    onChange(undefined);
                  } else {
                    onChange(rows.slice(0, -1));
                  }
                }}
                className={btnSecondary}
              >
                Remove last option
              </button>
            </>
          )}
        </div>
      </div>

      {rows.length > 0 && (
        <div className="space-y-3">
          {rows.map((opt, i) => (
            <div
              key={i}
              className="grid gap-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-700 dark:bg-zinc-900/40"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`vo-name-${i}`} className={labelClass}>
                    Option name
                  </label>
                  <input
                    id={`vo-name-${i}`}
                    type="text"
                    className={inputClass}
                    value={opt.name ?? ""}
                    onChange={(e) => patchRow(i, { name: e.target.value })}
                    disabled={disabled}
                    placeholder={i === 0 ? "e.g. Size" : i === 1 ? "e.g. Color" : "e.g. Material"}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`vo-values-${i}`} className={labelClass}>
                    Values
                  </label>
                  <input
                    id={`vo-values-${i}`}
                    type="text"
                    className={inputClass}
                    value={(opt.values ?? []).join(", ")}
                    onChange={(e) => setValuesFromString(i, e.target.value)}
                    disabled={disabled}
                    placeholder="Small, Medium, Large"
                  />
                  <p className="mt-1 text-xs text-zinc-500">
                    Separate values with commas.
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
