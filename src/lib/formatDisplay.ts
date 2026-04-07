/** Human-readable date/time for ISO strings from Loyverse. */
export function formatDateTime(iso: string | undefined): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return iso.slice(0, 19).replace("T", " ");
    }
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(d);
  } catch {
    return iso;
  }
}

/** Shorten long UUIDs for display (full value still used in URLs & API). */
export function shortenId(id: string | undefined): string {
  if (!id) return "";
  if (id.length <= 14) return id;
  return `…${id.slice(-8)}`;
}
