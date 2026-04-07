"use client";

import { useEffect, useState } from "react";
import type { LoyverseItem } from "@/lib/loyverse/types";
import { resolveLoyverseImageUrl } from "@/lib/loyverse/imageUrl";
import { authedFetch } from "@/lib/api/browser";

type Props = {
  itemId: string;
  /** If the synced/API item includes a public image URL, use it (no server proxy). */
  item?: LoyverseItem | null;
  alt: string;
  className?: string;
};

/**
 * Resolves image via: item fields → GET /api/.../image (JSON with imageUrl or binary).
 */
export function ItemImage({ itemId, item, alt, className }: Props) {
  const [src, setSrc] = useState<string | null>(() => {
    if (!item) return null;
    return resolveLoyverseImageUrl(item as unknown as Record<string, unknown>);
  });
  const [phase, setPhase] = useState<"loading" | "ok" | "missing" | "error">(
    () => (src ? "ok" : "loading"),
  );
  const [errDetail, setErrDetail] = useState<string | null>(null);

  useEffect(() => {
    const fromItem = item
      ? resolveLoyverseImageUrl(item as unknown as Record<string, unknown>)
      : null;
    if (fromItem) {
      setSrc(fromItem);
      setPhase("ok");
      setErrDetail(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    (async () => {
      setPhase("loading");
      setSrc(null);
      setErrDetail(null);
      try {
        const res = await authedFetch(
          `/api/loyverse/items/${encodeURIComponent(itemId)}/image`,
        );
        if (cancelled) return;

        const ct = res.headers.get("content-type") ?? "";

        if (res.status === 404) {
          setPhase("missing");
          return;
        }

        if (ct.includes("application/json")) {
          const data = (await res.json()) as {
            imageUrl?: string;
            error?: string;
            loyverseStatus?: number;
          };
          if (!res.ok) {
            setErrDetail(
              data.error ??
                (data.loyverseStatus
                  ? `Loyverse returned ${data.loyverseStatus}`
                  : "Could not load image"),
            );
            setPhase("error");
            return;
          }
          if (data.imageUrl) {
            setSrc(data.imageUrl);
            setPhase("ok");
            return;
          }
          setErrDetail(data.error ?? "No image URL in response");
          setPhase("error");
          return;
        }

        if (!res.ok) {
          try {
            const data = (await res.json()) as {
              error?: string;
              loyverseStatus?: number;
            };
            setErrDetail(
              data.error ??
                `Server error (${data.loyverseStatus ?? res.status})`,
            );
          } catch {
            setErrDetail(`HTTP ${res.status}`);
          }
          setPhase("error");
          return;
        }

        const blob = await res.blob();
        if (cancelled) return;
        if (blob.type.includes("application/json")) {
          setErrDetail("Unexpected JSON instead of image");
          setPhase("error");
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
        setPhase("ok");
      } catch (e) {
        if (!cancelled) {
          setErrDetail(e instanceof Error ? e.message : "Request failed");
          setPhase("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [itemId, item]);

  if (phase === "loading") {
    return (
      <div
        className={`flex items-center justify-center rounded-lg bg-zinc-100 text-sm text-zinc-500 dark:bg-zinc-900 ${className ?? ""}`}
      >
        Loading image…
      </div>
    );
  }

  if (phase === "missing") {
    return (
      <div
        className={`flex items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 text-sm text-zinc-500 dark:border-zinc-600 dark:bg-zinc-900 ${className ?? ""}`}
      >
        No image in Loyverse for this item
      </div>
    );
  }

  if (phase === "error" || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1 rounded-lg bg-zinc-100 px-3 py-6 text-center text-sm text-red-600 dark:bg-zinc-900 dark:text-red-400 ${className ?? ""}`}
      >
        <span>Could not load image</span>
        {errDetail && (
          <span className="text-xs font-normal text-zinc-600 dark:text-zinc-500">
            {errDetail}
          </span>
        )}
      </div>
    );
  }

  // eslint-disable-next-line @next/next/no-img-element -- blob URLs and Loyverse CDN URLs
  return <img src={src} alt={alt} className={className} />;
}
