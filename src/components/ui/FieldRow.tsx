import type { ReactNode } from "react";

type Props = {
  label: string;
  children: ReactNode;
};

/** Label + value row — responsive two-column alignment. */
export function FieldRow({ label, children }: Props) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-[minmax(0,10rem)_1fr] sm:items-start sm:gap-8">
      <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
        {label}
      </div>
      <div className="min-w-0 text-sm font-medium text-zinc-900 dark:text-zinc-100">
        {children}
      </div>
    </div>
  );
}
