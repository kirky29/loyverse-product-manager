"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { PullFromLoyverseButton } from "@/components/sync/PullFromLoyverseButton";
import { authedFetch } from "@/lib/api/browser";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";

const LINKS = [
  {
    href: "https://help.loyverse.com/help/loyverse-api",
    label: "How to create API access tokens (Help Center)",
  },
  {
    href: "https://developer.loyverse.com/docs/",
    label: "Loyverse API reference",
  },
  {
    href: "https://loyverse.com/loyverse-pos-api",
    label: "Loyverse POS API overview",
  },
] as const;

export function LoyverseSettingsForm() {
  const { user, loading } = useAuth();
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<{
    connected: boolean;
    tokenHint: string | null;
  } | null>(null);

  const loadStatus = useCallback(async () => {
    if (!user) return;
    try {
      const res = await authedFetch("/api/settings/loyverse");
      const data = (await res.json()) as {
        connected?: boolean;
        tokenHint?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setMessage(data.error ?? "Could not load status");
        return;
      }
      setStatus({
        connected: !!data.connected,
        tokenHint: data.tokenHint ?? null,
      });
    } catch {
      setMessage("Could not load status");
    }
  }, [user]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      setMessage("Paste an access token first.");
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const res = await authedFetch("/api/settings/loyverse", {
        method: "POST",
        body: JSON.stringify({ accessToken: token.trim() }),
      });
      const data = (await res.json()) as { error?: string; tokenHint?: string };
      if (!res.ok) {
        setMessage(data.error ?? "Save failed");
        return;
      }
      setToken("");
      setMessage(`Saved. Token hint: ${data.tokenHint ?? "set"}`);
      await loadStatus();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageShell width="narrow">
        <p className="text-zinc-500">Loading…</p>
      </PageShell>
    );
  }

  if (!user) {
    return (
      <PageShell width="narrow">
        <p className="text-zinc-600 dark:text-zinc-400">
          Sign in to manage your Loyverse connection.
        </p>
      </PageShell>
    );
  }

  return (
    <PageShell width="narrow">
      <PageHeader
        eyebrow="Connection"
        title="Loyverse API"
        description="Your token is saved only through a secure server route (not in the browser). Treat it like a password—it grants broad API access to your Loyverse account."
      />

      <Card
        className="border-amber-200/90 bg-amber-50/90 dark:border-amber-900/40 dark:bg-amber-950/25"
        padding="lg"
      >
        <h2 className="text-lg font-semibold text-amber-950 dark:text-amber-100">
          Where to create a token
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-amber-950/90 dark:text-amber-50/90">
          <li>Open Loyverse Back Office (web).</li>
          <li>
            Go to the <strong>Access Tokens</strong> section (under API /
            integrations—exact menu labels can vary by account region).
          </li>
          <li>
            Click <strong>+ Add access token</strong>, enter a name, optionally set
            expiry, then save.
          </li>
          <li>Copy the token and paste it below. You can create up to 20 tokens.</li>
        </ol>
        <ul className="mt-4 flex flex-col gap-2 text-sm">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-800 underline hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </Card>

      {status && (
        <Card variant="muted" padding="md" className="mt-6">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Status:{" "}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {status.connected ? "Connected" : "Not connected"}
            </span>
            {status.tokenHint && (
              <span className="ml-2">(saved token {status.tokenHint})</span>
            )}
          </p>
        </Card>
      )}

      <Card padding="lg" className="mt-6">
        <form onSubmit={save} className="space-y-5">
          <div>
            <label
              htmlFor="lv-token"
              className="text-xs font-semibold uppercase tracking-wider text-zinc-400"
            >
              Access token
            </label>
            <textarea
              id="lv-token"
              name="accessToken"
              rows={3}
              autoComplete="off"
              className="mt-2 w-full rounded-2xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 font-sans text-sm text-zinc-900 shadow-inner focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              placeholder="Paste token once — it will not be shown again"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-2xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {saving ? "Saving…" : "Save token"}
          </button>
        </form>

        {message && (
          <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-300">
            {message}
          </p>
        )}
      </Card>

      <Card padding="lg" className="mt-6">
        <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">
          Sync data
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
          After your token is saved, run a sync to load categories, items, and
          inventory. You can also use <strong>Sync</strong> in the header or{" "}
          <strong>Pull from Loyverse</strong> on the dashboard.
        </p>
        <div className="mt-6">
          <PullFromLoyverseButton />
        </div>
      </Card>
    </PageShell>
  );
}
