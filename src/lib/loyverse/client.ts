import { unwrapItemResponse } from "@/lib/loyverse/payload";
import { normalizeLoyverseStores } from "@/lib/loyverse/storeNormalize";
import type {
  InventoryLevel,
  LoyverseCategory,
  LoyverseErrorBody,
  LoyverseItem,
  LoyverseStore,
} from "@/lib/loyverse/types";

const BASE = "https://api.loyverse.com/v1.0";

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export class LoyverseClient {
  constructor(private readonly accessToken: string) {}

  private async request<T>(
    method: string,
    path: string,
    init?: { params?: Record<string, string | undefined>; body?: unknown },
  ): Promise<T> {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${BASE}${cleanPath}`);
    if (init?.params) {
      for (const [k, v] of Object.entries(init.params)) {
        if (v !== undefined && v !== "") url.searchParams.set(k, v);
      }
    }

    let attempt = 0;
    const maxAttempts = 5;
    while (attempt < maxAttempts) {
      const res = await fetch(url.toString(), {
        method,
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      });

      const text = await res.text();
      let data: unknown = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { raw: text };
      }

      if (res.status === 429) {
        attempt++;
        const delay = Math.min(1000 * 2 ** attempt, 30_000);
        await sleep(delay);
        continue;
      }

      if (!res.ok) {
        const err = data as LoyverseErrorBody;
        const msg =
          err?.errors?.[0]?.details ??
          err?.errors?.[0]?.code ??
          `Loyverse HTTP ${res.status}`;
        throw new Error(msg);
      }

      return data as T;
    }

    throw new Error("Loyverse: too many retries after rate limiting");
  }

  async listAllCategories(): Promise<LoyverseCategory[]> {
    const out: LoyverseCategory[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.request<{
        categories: LoyverseCategory[];
        cursor?: string;
      }>("GET", "/categories", { params: { cursor } });
      out.push(...(page.categories ?? []));
      cursor = page.cursor;
    } while (cursor);
    return out;
  }

  async createCategory(body: unknown): Promise<unknown> {
    return this.request<unknown>("POST", "/categories", { body });
  }

  /** Normalized item — Loyverse may return `{ item }` or the item at the root. */
  async getItem(id: string): Promise<LoyverseItem> {
    const data = await this.request<unknown>(
      "GET",
      `/items/${encodeURIComponent(id)}`,
    );
    return unwrapItemResponse(data);
  }

  async listAllItems(): Promise<LoyverseItem[]> {
    const out: LoyverseItem[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.request<{ items: LoyverseItem[]; cursor?: string }>(
        "GET",
        "/items",
        { params: { cursor } },
      );
      out.push(...(page.items ?? []));
      cursor = page.cursor;
    } while (cursor);
    return out;
  }

  async listAllInventoryLevels(): Promise<InventoryLevel[]> {
    const out: InventoryLevel[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.request<{
        inventory_levels: InventoryLevel[];
        cursor?: string;
      }>("GET", "/inventory", { params: { cursor } });
      out.push(...(page.inventory_levels ?? []));
      cursor = page.cursor;
    } while (cursor);
    return out;
  }

  async listAllStores(): Promise<LoyverseStore[]> {
    const raw: unknown[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.request<{
        stores: unknown[];
        cursor?: string;
      }>("GET", "/stores", { params: { cursor } });
      raw.push(...(page.stores ?? []));
      cursor = page.cursor;
    } while (cursor);
    return normalizeLoyverseStores(raw);
  }

  /** Create item — body shape per official API (often full item without id). */
  async createItem(body: unknown): Promise<unknown> {
    return this.request<unknown>("POST", "/items", { body });
  }

  /** Update item — Loyverse uses PUT with full item payload. */
  async updateItem(id: string, body: unknown): Promise<unknown> {
    return this.request<unknown>("PUT", `/items/${encodeURIComponent(id)}`, {
      body,
    });
  }

  /** Post inventory level changes (quantity per store/variant). */
  async postInventoryLevels(payload: {
    inventory_levels: unknown[];
  }): Promise<unknown> {
    return this.request<unknown>("POST", "/inventory", { body: payload });
  }

  /**
   * Upload or replace the item image (multipart).
   * Loyverse: POST /items/{id}/image — form field is typically `image`.
   */
  async uploadItemImage(itemId: string, file: File): Promise<void> {
    const url = `${BASE}/items/${encodeURIComponent(itemId)}/image`;
    const attempts: Array<{ method: "POST" | "PUT"; field: "image" | "file" }> = [
      { method: "POST", field: "image" },
      { method: "POST", field: "file" },
      { method: "PUT", field: "image" },
    ];

    let lastText = "";
    let lastStatus = 0;
    for (const { method, field } of attempts) {
      const form = new FormData();
      form.append(field, file, file.name);
      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
        body: form,
      });
      lastStatus = res.status;
      lastText = await res.text();
      if (res.ok) return;
      if (res.status === 429) {
        await sleep(1500);
      }
    }

    let details = lastText;
    try {
      const j = JSON.parse(lastText) as LoyverseErrorBody;
      details = j.errors?.[0]?.details ?? j.errors?.[0]?.code ?? lastText;
    } catch {
      /* keep */
    }
    throw new Error(details || `Loyverse image upload HTTP ${lastStatus}`);
  }
}
