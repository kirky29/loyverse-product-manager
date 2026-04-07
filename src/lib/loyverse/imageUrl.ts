/** Best-effort extraction of a public image URL from Loyverse item payloads (field names vary). */

export function resolveLoyverseImageUrl(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const o = payload as Record<string, unknown>;

  const direct = o.image_url ?? o.imageUrl ?? o.primary_image_url ?? o.picture_url;
  if (typeof direct === "string" && /^https?:\/\//i.test(direct)) {
    return direct;
  }

  const img = o.image;
  if (img && typeof img === "object") {
    const io = img as Record<string, unknown>;
    const u = io.url ?? io.href ?? io.src;
    if (typeof u === "string" && /^https?:\/\//i.test(u)) return u;
  }

  return null;
}
