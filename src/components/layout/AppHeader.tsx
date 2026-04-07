"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { PullFromLoyverseButton } from "@/components/sync/PullFromLoyverseButton";
import { signOutUser } from "@/lib/auth/client";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/catalog", label: "Products" },
  { href: "/inventory", label: "Inventory" },
  { href: "/settings", label: "Settings" },
] as const;

export function AppHeader() {
  const { user, loading } = useAuth();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-white/75 backdrop-blur-xl dark:border-zinc-800/80 dark:bg-zinc-950/75">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-10">
        <Link
          href="/"
          className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white"
        >
          Loyverse
          <span className="font-normal text-zinc-500 dark:text-zinc-400">
            {" "}
            Sync
          </span>
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          {user && (
            <nav
              className="flex flex-wrap items-center gap-1 rounded-2xl border border-zinc-200/90 bg-zinc-50/90 p-1 dark:border-zinc-800 dark:bg-zinc-900/60"
              aria-label="Main"
            >
              {NAV.map(({ href, label }) => {
                const active =
                  href === "/"
                    ? pathname === "/"
                    : pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white"
                        : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          )}
          {user && <PullFromLoyverseButton compact />}
          {!loading && user && (
            <button
              type="button"
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 shadow-sm hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              onClick={() => void signOutUser()}
            >
              Sign out
            </button>
          )}
          {!loading && !user && (
            <Link
              className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              href="/login"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
