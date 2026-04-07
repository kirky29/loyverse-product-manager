"use client";

import { getFirebaseAuth } from "@/lib/firebase/client";

export async function authedFetch(input: string, init?: RequestInit) {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error("Not signed in");
  /** Force refresh so the server always gets a valid ID token for verifyIdToken. */
  const idToken = await user.getIdToken(true);
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${idToken}`);
  const isFormData =
    typeof FormData !== "undefined" && init?.body instanceof FormData;
  if (init?.body && !headers.has("Content-Type") && !isFormData) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(input, { ...init, headers });
}
