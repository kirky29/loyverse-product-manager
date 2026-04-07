import { FieldValue } from "firebase-admin/firestore";
import { type NextRequest, NextResponse } from "next/server";
import { getUserIdFromBearer } from "@/lib/api/auth";
import { getAdminDb, hasFirebaseServiceAccountEnv } from "@/lib/firebase/admin";
import { pullFromLoyverse } from "@/lib/sync/pullFromLoyverse";

const ADMIN_MISSING_MSG =
  "Server missing FIREBASE_SERVICE_ACCOUNT_JSON. Add the Firebase service account JSON to .env.local and restart the dev server.";

export async function POST(request: NextRequest) {
  if (!hasFirebaseServiceAccountEnv()) {
    return NextResponse.json({ error: ADMIN_MISSING_MSG }, { status: 503 });
  }
  const uid = await getUserIdFromBearer(request);
  if (!uid) {
    return NextResponse.json(
      {
        error:
          "Unauthorized: sign in again, or verify FIREBASE_SERVICE_ACCOUNT_JSON is for project loyverse-product-manager.",
      },
      { status: 401 },
    );
  }

  const db = getAdminDb();
  const priv = await db.doc(`users/${uid}/integrations/loyverse`).get();
  const accessToken = priv.data()?.accessToken as string | undefined;
  if (!accessToken?.trim()) {
    return NextResponse.json(
      { error: "No Loyverse token saved. Add one in Settings." },
      { status: 400 },
    );
  }

  try {
    const summary = await pullFromLoyverse(uid, accessToken.trim());
    return NextResponse.json({ ok: true, summary });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Sync failed";
    await db.doc(`users/${uid}/sync/state`).set(
      {
        lastPullError: message,
        lastPullAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
