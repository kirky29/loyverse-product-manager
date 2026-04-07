import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";

type Props = {
  title: string;
  hint?: string;
  children: ReactNode;
};

export function SectionCard({ title, hint, children }: Props) {
  return (
    <Card padding="md">
      <header className="mb-5 border-b border-zinc-100 pb-4 dark:border-zinc-800/80">
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          {title}
        </h2>
        {hint && (
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
            {hint}
          </p>
        )}
      </header>
      <div className="space-y-4">{children}</div>
    </Card>
  );
}
