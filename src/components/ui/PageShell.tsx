import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** Narrow (forms), default (most pages), wide (tables) */
  width?: "narrow" | "default" | "wide";
};

const widthClass = {
  narrow: "max-w-3xl",
  default: "max-w-5xl",
  wide: "max-w-7xl",
} as const;

export function PageShell({ children, width = "default" }: Props) {
  return (
    <div
      className={`mx-auto w-full px-4 py-10 sm:px-6 sm:py-12 lg:px-10 lg:py-14 ${widthClass[width]}`}
    >
      {children}
    </div>
  );
}
