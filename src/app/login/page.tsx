"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  registerWithEmail,
  signInWithEmail,
} from "@/lib/auth/client";
import { Card } from "@/components/ui/Card";
import { PageShell } from "@/components/ui/PageShell";

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [user, loading, router]);

  if (loading) {
    return (
      <PageShell width="narrow">
        <p className="text-center text-zinc-500">Loading…</p>
      </PageShell>
    );
  }
  if (user) {
    return null;
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      if (mode === "register") {
        await registerWithEmail(email, password);
      } else {
        await signInWithEmail(email, password);
      }
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setPending(false);
    }
  };

  return (
    <PageShell width="narrow">
      <div className="mx-auto max-w-md">
        <p className="mb-6 text-center text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
          Account
        </p>
        <Card padding="lg">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">
            {mode === "register" ? "Create account" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
            Use the email/password providers you enable in the Firebase console.
          </p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            <div>
              <label
                htmlFor="email"
                className="text-xs font-semibold uppercase tracking-wider text-zinc-400"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                className="mt-2 w-full rounded-2xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 text-zinc-900 shadow-inner focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="password"
                className="text-xs font-semibold uppercase tracking-wider text-zinc-400"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                required
                minLength={6}
                className="mt-2 w-full rounded-2xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 text-zinc-900 shadow-inner focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && (
              <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={pending || loading}
              className="w-full rounded-2xl bg-zinc-950 py-3 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {pending ? "Please wait…" : mode === "register" ? "Register" : "Sign in"}
            </button>
          </form>
          <button
            type="button"
            className="mt-6 w-full text-center text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400"
            onClick={() => {
              setMode(mode === "signin" ? "register" : "signin");
              setError(null);
            }}
          >
            {mode === "signin"
              ? "Need an account? Register"
              : "Have an account? Sign in"}
          </button>
        </Card>
        <p className="mt-8 text-center text-sm text-zinc-500">
          <Link href="/" className="font-medium text-zinc-700 hover:underline dark:text-zinc-300">
            ← Back to home
          </Link>
        </p>
      </div>
    </PageShell>
  );
}
