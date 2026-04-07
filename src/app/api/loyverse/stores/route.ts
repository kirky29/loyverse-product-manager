import { type NextRequest, NextResponse } from "next/server";
import { getLoyverseApiContext } from "@/lib/api/loyverseServer";
import { LoyverseClient } from "@/lib/loyverse/client";

export async function GET(request: NextRequest) {
  const ctx = await getLoyverseApiContext(request);
  if (!ctx.ok) return ctx.response;

  try {
    const client = new LoyverseClient(ctx.accessToken);
    const stores = await client.listAllStores();
    return NextResponse.json({ stores });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to list stores";
    return NextResponse.json(
      { error: message, stores: [] },
      { status: message.includes("404") ? 200 : 502 },
    );
  }
}
