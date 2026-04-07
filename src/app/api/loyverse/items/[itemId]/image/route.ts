import { type NextRequest, NextResponse } from "next/server";
import { mirrorItemToFirestore } from "@/lib/api/mirrorLoyverse";
import { getLoyverseApiContext } from "@/lib/api/loyverseServer";
import { LoyverseClient } from "@/lib/loyverse/client";
import { resolveLoyverseImageUrl } from "@/lib/loyverse/imageUrl";

const BASE = "https://api.loyverse.com/v1.0";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/pjpeg",
  "image/x-png",
]);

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

  const authHeaders = {
    Authorization: `Bearer ${ctx.accessToken}`,
  };

  /** Many accounts expose a public CDN URL on the item JSON; use that first. */
  try {
    const itemRes = await fetch(`${BASE}/items/${encodeURIComponent(itemId)}`, {
      headers: { ...authHeaders, Accept: "application/json" },
    });
    if (itemRes.ok) {
      const raw = (await itemRes.json()) as { item?: unknown };
      const payload = raw.item ?? raw;
      const fromItem = resolveLoyverseImageUrl(payload);
      if (fromItem) {
        return NextResponse.json(
          { imageUrl: fromItem, source: "item" as const },
          { status: 200, headers: { "Cache-Control": "private, max-age=300" } },
        );
      }
    }
  } catch {
    /* continue to binary path */
  }

  const url = `${BASE}/items/${encodeURIComponent(itemId)}/image`;
  const res = await fetch(url, {
    headers: {
      ...authHeaders,
      Accept: "*/*",
    },
  });

  if (res.status === 404) {
    return new NextResponse(null, { status: 404 });
  }

  if (res.ok) {
    const ct = res.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) {
      try {
        const j = (await res.json()) as unknown;
        const fromJson = resolveLoyverseImageUrl(j);
        if (fromJson) {
          return NextResponse.json(
            { imageUrl: fromJson, source: "image-json" as const },
            { status: 200, headers: { "Cache-Control": "private, max-age=300" } },
          );
        }
      } catch {
        /* fall through */
      }
      return NextResponse.json(
        { error: "Image endpoint returned JSON without a usable image URL." },
        { status: 502 },
      );
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length === 0) {
      return new NextResponse(null, { status: 404 });
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": ct || "image/png",
        "Cache-Control": "private, max-age=300",
      },
    });
  }

  const errText = await res.text();
  let details = errText;
  try {
    const j = JSON.parse(errText) as { errors?: Array<{ details?: string }> };
    details = j.errors?.[0]?.details ?? errText;
  } catch {
    /* keep text */
  }

  return NextResponse.json(
    {
      error: details || `Loyverse image HTTP ${res.status}`,
      loyverseStatus: res.status,
    },
    { status: res.status === 401 ? 401 : 502 },
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> },
) {
  const ctx = await getLoyverseApiContext(request);
  if (!ctx.ok) return ctx.response;

  const { itemId } = await context.params;
  if (!itemId) {
    return NextResponse.json({ error: "Missing item id" }, { status: 400 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart form data" },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'Missing image file — use form field "file"' },
      { status: 400 },
    );
  }
  if (!file.size) {
    return NextResponse.json({ error: "Empty file" }, { status: 400 });
  }
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Image must be 5MB or smaller" },
      { status: 400 },
    );
  }
  if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Use a JPEG, PNG, WebP, or GIF image" },
      { status: 400 },
    );
  }

  try {
    const client = new LoyverseClient(ctx.accessToken);
    await client.uploadItemImage(itemId, file);
    const item = await client.getItem(itemId);
    if (!item?.id) {
      return NextResponse.json(
        { error: "Upload succeeded but item id missing when refreshing" },
        { status: 502 },
      );
    }
    await mirrorItemToFirestore(ctx.uid, item);
    return NextResponse.json({ item });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
