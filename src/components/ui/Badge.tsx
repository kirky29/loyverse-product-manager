import type { ReactNode } from "react";

type Tone = "neutral" | "accent" | "success" | "warning";

const tones: Record<Tone, string> = {
  neutral:
    "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
  accent:
    "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100",
  success:
    "bg-teal-50 text-teal-900 dark:bg-teal-950/50 dark:text-teal-100",
  warning:
    "bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100",
};

type Props = {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  title?: string;
};

export function Badge({
  children,
  tone = "neutral",
  className = "",
  title,
}: Props) {
  return (
    <span
      title={title}
      className={`inline-flex max-w-full items-center truncate rounded-full px-2.5 py-0.5 text-xs font-medium tracking-wide ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
