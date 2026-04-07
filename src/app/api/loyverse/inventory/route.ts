import { type NextRequest, NextResponse } from "next/server";
import { getLoyverseApiContext } from "@/lib/api/loyverseServer";
import { mirrorInventoryLevelsToFirestore } from "@/lib/api/mirrorLoyverse";
import { LoyverseClient } from "@/lib/loyverse/client";
import type { InventoryLevel } from "@/lib/loyverse/types";

export async function POST(request: NextRequest) {
  const ctx = await getLoyverseApiContext(request);
  if (!ctx.ok) return ctx.response;

  let body: { inventory_levels?: unknown[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const levels = body.inventory_levels;
  if (!Array.isArray(levels) || levels.length === 0) {
    return NextResponse.json(
      { error: "inventory_levels must be a non-empty array" },
      { status: 400 },
    );
  }

  const client = new LoyverseClient(ctx.accessToken);
  try {
    const raw = await client.postInventoryLevels({
      inventory_levels: levels,
    });
    const updated = (raw as { inventory_levels?: InventoryLevel[] })
      ?.inventory_levels;
    if (updated?.length) {
      await mirrorInventoryLevelsToFirestore(ctx.uid, updated);
    }
    return NextResponse.json(raw ?? { ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Inventory update failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
