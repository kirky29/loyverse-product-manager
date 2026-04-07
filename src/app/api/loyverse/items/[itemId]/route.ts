import { type NextRequest, NextResponse } from "next/server";
import { getLoyverseApiContext } from "@/lib/api/loyverseServer";
import { mirrorItemToFirestore } from "@/lib/api/mirrorLoyverse";
import { LoyverseClient } from "@/lib/loyverse/client";
import {
  sanitizeLoyversePricingForWrite,
  stripEmptyVariantIdsForWrite,
  stripFirestoreMetadata,
  stripReadOnlyLoyverseFields,
  unwrapItemResponse,
} from "@/lib/loyverse/payload";
import type { LoyverseItem } from "@/lib/loyverse/types";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> },
) {
  const ctx = await getLoyverseApiContext(request);
  if (!ctx.ok) return ctx.response;

  const { itemId } = await context.params;
  if (!itemId) {
    return NextResponse.json({ error: "Missing item id" }, { status: 400 });
  }

  try {
    const client = new LoyverseClient(ctx.accessToken);
    const item = await client.getItem(itemId);
    return NextResponse.json({ item });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load item";
    const lower = message.toLowerCase();
    if (lower.includes("404") || lower.includes("not found")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> },
) {
  const ctx = await getLoyverseApiContext(request);
  if (!ctx.ok) return ctx.response;

  const { itemId } = await context.params;
  if (!itemId) {
    return NextResponse.json({ error: "Missing item id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const stripped = sanitizeLoyversePricingForWrite(
    stripEmptyVariantIdsForWrite(
      stripReadOnlyLoyverseFields(stripFirestoreMetadata(body)),
    ),
  ) as Record<string, unknown>;
  stripped.id = itemId;

  const client = new LoyverseClient(ctx.accessToken);
  let raw: unknown;
  try {
    raw = await client.updateItem(itemId, stripped);
  } catch (first) {
    const msg = first instanceof Error ? first.message : "";
    if (!msg.includes("405") && !msg.includes("Method")) {
      return NextResponse.json({ error: msg }, { status: 502 });
    }
    try {
      raw = await client.createItem({ ...stripped, id: itemId });
    } catch (second) {
      return NextResponse.json(
        { error: second instanceof Error ? second.message : "Update failed" },
        { status: 502 },
      );
    }
  }

  let item: LoyverseItem;
  try {
    item = unwrapItemResponse(raw);
  } catch {
    return NextResponse.json(
      { error: "Unexpected response from Loyverse when updating item" },
      { status: 502 },
    );
  }

  if (!item?.id) {
    return NextResponse.json(
      { error: "Update succeeded but item id missing in response", raw },
      { status: 502 },
    );
  }

  await mirrorItemToFirestore(ctx.uid, item);

  return NextResponse.json({ item });
}
