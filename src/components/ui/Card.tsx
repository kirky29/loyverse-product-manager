import type { ReactNode } from "react";

type Padding = "none" | "sm" | "md" | "lg";

const pad: Record<Padding, string> = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

type Props = {
  children: ReactNode;
  className?: string;
  padding?: Padding;
  /** Softer surface for nested areas */
  variant?: "default" | "muted" | "outline";
};

const variantClass: Record<NonNullable<Props["variant"]>, string> = {
  default:
    "rounded-3xl border border-zinc-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:border-zinc-800/90 dark:bg-zinc-900/60 dark:shadow-none",
  muted:
    "rounded-3xl border border-transparent bg-zinc-50/90 dark:bg-zinc-900/40",
  outline:
    "rounded-3xl border border-dashed border-zinc-300/90 bg-transparent dark:border-zinc-600/80",
};

export function Card({
  children,
  className = "",
  padding = "md",
  variant = "default",
}: Props) {
  return (
    <div className={`${variantClass[variant]} ${pad[padding]} ${className}`}>
      {children}
    </div>
  );
}
