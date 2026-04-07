import { type NextRequest, NextResponse } from "next/server";
import { getLoyverseApiContext } from "@/lib/api/loyverseServer";
import { mirrorItemToFirestore } from "@/lib/api/mirrorLoyverse";
import { LoyverseClient } from "@/lib/loyverse/client";
import {
  sanitizeLoyversePricingForWrite,
  stripEmptyIdsForCreate,
  stripFirestoreMetadata,
  stripReadOnlyLoyverseFields,
  unwrapItemResponse,
} from "@/lib/loyverse/payload";
import type { LoyverseItem } from "@/lib/loyverse/types";

/** Loyverse usually requires a non-empty handle; empty strings are stripped before create. */
function ensureHandleForCreate(payload: Record<string, unknown>) {
  const raw = payload.handle;
  if (typeof raw === "string" && raw.trim().length > 0) return;
  const name = String(payload.item_name ?? "product")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const base = name.length > 0 ? name : "product";
  payload.handle = `${base}-${Date.now().toString(36)}`;
}

export async function POST(request: NextRequest) {
  const ctx = await getLoyverseApiContext(request);
  if (!ctx.ok) return ctx.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const stripped = sanitizeLoyversePricingForWrite(
      stripEmptyIdsForCreate(
        stripReadOnlyLoyverseFields(stripFirestoreMetadata(body)),
      ),
    ) as Record<string, unknown>;

    ensureHandleForCreate(stripped);

    const client = new LoyverseClient(ctx.accessToken);
    let raw: unknown;
    let lastErr: Error | null = null;
    try {
      raw = await client.createItem({ item: stripped });
    } catch (e1) {
      lastErr = e1 instanceof Error ? e1 : new Error(String(e1));
      try {
        raw = await client.createItem(stripped);
      } catch (e2) {
        const second = e2 instanceof Error ? e2 : new Error(String(e2));
        throw new Error(
          `${lastErr.message} | fallback: ${second.message}`,
        );
      }
    }

    let item: LoyverseItem;
    try {
      item = unwrapItemResponse(raw);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Invalid create response";
      return NextResponse.json(
        { error: msg, raw: raw ?? null },
        { status: 502 },
      );
    }

    if (!item?.id) {
      return NextResponse.json(
        { error: "Create succeeded but item id missing in response", raw },
        { status: 502 },
      );
    }

    await mirrorItemToFirestore(ctx.uid, item);

    return NextResponse.json({ item });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
