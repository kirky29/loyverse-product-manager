import { type NextRequest, NextResponse } from "next/server";
import { mirrorCategoryToFirestore } from "@/lib/api/mirrorLoyverse";
import { getLoyverseApiContext } from "@/lib/api/loyverseServer";
import { LoyverseClient } from "@/lib/loyverse/client";
import {
  stripReadOnlyLoyverseFields,
  unwrapCategoryResponse,
} from "@/lib/loyverse/payload";
import type { LoyverseCategory } from "@/lib/loyverse/types";

export async function POST(request: NextRequest) {
  const ctx = await getLoyverseApiContext(request);
  if (!ctx.ok) return ctx.response;

  let body: { name?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json({ error: "Category name is required" }, { status: 400 });
  }

  const client = new LoyverseClient(ctx.accessToken);
  let raw: unknown;
  try {
    raw = await client.createCategory(
      stripReadOnlyLoyverseFields({ category: { name } }),
    );
  } catch {
    try {
      raw = await client.createCategory(stripReadOnlyLoyverseFields({ name }));
    } catch (e2) {
      const message = e2 instanceof Error ? e2.message : "Create category failed";
      return NextResponse.json({ error: message }, { status: 502 });
    }
  }

  let category: LoyverseCategory;
  try {
    category = unwrapCategoryResponse(raw);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Invalid category response";
    return NextResponse.json({ error: message, raw }, { status: 502 });
  }

  if (!category?.id) {
    return NextResponse.json(
      { error: "Category created but id missing in response", raw },
      { status: 502 },
    );
  }

  try {
    await mirrorCategoryToFirestore(ctx.uid, category);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Mirror failed";
    return NextResponse.json(
      { error: `Created in Loyverse but could not save locally: ${message}` },
      { status: 502 },
    );
  }

  return NextResponse.json({ category });
}
