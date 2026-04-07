import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { stripUndefinedDeep } from "@/lib/firebase/sanitizeForFirestore";
import type {
  InventoryLevel,
  LoyverseCategory,
  LoyverseItem,
} from "@/lib/loyverse/types";

export async function mirrorCategoryToFirestore(
  userId: string,
  category: LoyverseCategory,
) {
  if (!category?.id) {
    throw new Error("Cannot mirror category without id");
  }
  const db = getAdminDb();
  const clean = stripUndefinedDeep(category);
  await db.doc(`users/${userId}/categories/${category.id}`).set(
    {
      ...clean,
      _syncedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
}

export async function mirrorItemToFirestore(userId: string, item: LoyverseItem) {
  if (!item?.id) {
    throw new Error("Cannot mirror item without id");
  }
  const db = getAdminDb();
  const clean = stripUndefinedDeep(item);
  await db.doc(`users/${userId}/items/${item.id}`).set(
    {
      ...clean,
      _syncedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
}

export async function mirrorInventoryLevelsToFirestore(
  userId: string,
  levels: InventoryLevel[],
) {
  if (levels.length === 0) return;
  const db = getAdminDb();
  let batch = db.batch();
  let n = 0;
  for (const row of levels) {
    const id = `${row.store_id}_${row.variant_id}`;
    batch.set(
      db.doc(`users/${userId}/inventoryLevels/${id}`),
      {
        ...row,
        _syncedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    n++;
    if (n >= 450) {
      await batch.commit();
      batch = db.batch();
      n = 0;
    }
  }
  if (n > 0) await batch.commit();
}
