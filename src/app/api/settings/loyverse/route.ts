import { FieldValue } from "firebase-admin/firestore";
import { type NextRequest, NextResponse } from "next/server";
import { getUserIdFromBearer } from "@/lib/api/auth";
import { getAdminDb, hasFirebaseServiceAccountEnv } from "@/lib/firebase/admin";

const ADMIN_MISSING_MSG =
  "Server missing FIREBASE_SERVICE_ACCOUNT_JSON. In Firebase Console → Project settings → Service accounts → Generate new private key, then paste the JSON as one line in .env.local. Restart npm run dev.";

function tokenHint(token: string) {
  const t = token.trim();
  if (t.length <= 4) return "****";
  return `…${t.slice(-4)}`;
}

/** Save Loyverse access token (server-side only storage). */
export async function POST(request: NextRequest) {
  if (!hasFirebaseServiceAccountEnv()) {
    return NextResponse.json({ error: ADMIN_MISSING_MSG }, { status: 503 });
  }
  const uid = await getUserIdFromBearer(request);
  if (!uid) {
    return NextResponse.json(
      {
        error:
          "Unauthorized: sign in again, or ensure FIREBASE_SERVICE_ACCOUNT_JSON is the service account for the same Firebase project as your web app (loyverse-product-manager).",
      },
      { status: 401 },
    );
  }

  let body: { accessToken?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const accessToken = body.accessToken?.trim();
  if (!accessToken) {
    return NextResponse.json({ error: "accessToken is required" }, { status: 400 });
  }

  const db = getAdminDb();
  const batch = db.batch();
  const privRef = db.doc(`users/${uid}/integrations/loyverse`);
  const pubRef = db.doc(`users/${uid}/public/loyverse`);

  batch.set(privRef, {
    accessToken,
    updatedAt: FieldValue.serverTimestamp(),
  });

  batch.set(
    pubRef,
    {
      tokenHint: tokenHint(accessToken),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  await batch.commit();

  return NextResponse.json({ ok: true, tokenHint: tokenHint(accessToken) });
}

/** Connection status (no secret fields). */
export async function GET(request: NextRequest) {
  if (!hasFirebaseServiceAccountEnv()) {
    return NextResponse.json({ error: ADMIN_MISSING_MSG }, { status: 503 });
  }
  const uid = await getUserIdFromBearer(request);
  if (!uid) {
    return NextResponse.json(
      {
        error:
          "Unauthorized: sign in again, or ensure FIREBASE_SERVICE_ACCOUNT_JSON matches project loyverse-product-manager.",
      },
      { status: 401 },
    );
  }

  const db = getAdminDb();
  const priv = await db.doc(`users/${uid}/integrations/loyverse`).get();
  const pub = await db.doc(`users/${uid}/public/loyverse`).get();

  const connected = priv.exists && !!(priv.data()?.accessToken as string | undefined)?.length;

  return NextResponse.json({
    connected,
    tokenHint: (pub.data()?.tokenHint as string | undefined) ?? null,
    updatedAt: pub.data()?.updatedAt ?? null,
  });
}
