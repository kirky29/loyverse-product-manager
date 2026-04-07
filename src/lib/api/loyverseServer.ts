import { type NextRequest, NextResponse } from "next/server";
import { getUserIdFromBearer } from "@/lib/api/auth";
import { getAdminDb, hasFirebaseServiceAccountEnv } from "@/lib/firebase/admin";

const ADMIN_MISSING_MSG =
  "Server missing FIREBASE_SERVICE_ACCOUNT_JSON. Add the Firebase service account JSON to .env.local.";

export type LoyverseApiContext =
  | { ok: true; uid: string; accessToken: string }
  | { ok: false; response: NextResponse };

/** Verify Firebase session and load Loyverse access token for this user. */
export async function getLoyverseApiContext(
  request: NextRequest,
): Promise<LoyverseApiContext> {
  if (!hasFirebaseServiceAccountEnv()) {
    return {
      ok: false,
      response: NextResponse.json({ error: ADMIN_MISSING_MSG }, { status: 503 }),
    };
  }
  const uid = await getUserIdFromBearer(request);
  if (!uid) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  const db = getAdminDb();
  const priv = await db.doc(`users/${uid}/integrations/loyverse`).get();
  const accessToken = priv.data()?.accessToken as string | undefined;
  if (!accessToken?.trim()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "No Loyverse token saved. Add one in Settings." },
        { status: 400 },
      ),
    };
  }
  return { ok: true, uid, accessToken: accessToken.trim() };
}
