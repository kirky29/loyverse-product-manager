"use client";

import { useRef, useState } from "react";
import { authedFetch } from "@/lib/api/browser";

type Props = {
  itemId: string;
  disabled?: boolean;
  /** Called after Loyverse accepted the image and Firestore was updated. */
  onUploaded?: () => void;
};

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

export function ItemImageUploader({ itemId, disabled, onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await authedFetch(
        `/api/loyverse/items/${encodeURIComponent(itemId)}/image`,
        { method: "POST", body: fd },
      );
      const data = (await res.json()) as { item?: unknown; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Upload failed");
        return;
      }
      onUploaded?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        aria-label="Choose product image"
        onChange={(e) => void handleFile(e)}
      />
      <button
        type="button"
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
        className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-900"
      >
        {uploading ? "Uploading…" : "Upload image"}
      </button>
      <p className="text-xs text-zinc-500">
        JPEG, PNG, WebP, or GIF · max 5&nbsp;MB · replaces the current image in
        Loyverse
      </p>
      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
