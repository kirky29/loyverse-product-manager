import {
  FieldValue,
  type DocumentReference,
} from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { LoyverseClient } from "@/lib/loyverse/client";

const BATCH_LIMIT = 450;

async function commitBatches(
  ops: Array<{ type: "set"; ref: DocumentReference; data: object }>,
) {
  const db = getAdminDb();
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const slice = ops.slice(i, i + BATCH_LIMIT);
    const batch = db.batch();
    for (const op of slice) {
      batch.set(op.ref, op.data, { merge: true });
    }
    await batch.commit();
  }
}

export async function pullFromLoyverse(userId: string, accessToken: string) {
  const db = getAdminDb();
  const client = new LoyverseClient(accessToken);

  const [categories, items, inventoryLevels, stores] = await Promise.all([
    client.listAllCategories(),
    client.listAllItems(),
    client.listAllInventoryLevels(),
    client.listAllStores(),
  ]);

  const ops: Array<{
    type: "set";
    ref: DocumentReference;
    data: object;
  }> = [];

  for (const c of categories) {
    ops.push({
      type: "set",
      ref: db.doc(`users/${userId}/categories/${c.id}`),
      data: { ...c, _syncedAt: FieldValue.serverTimestamp() },
    });
  }

  for (const item of items) {
    ops.push({
      type: "set",
      ref: db.doc(`users/${userId}/items/${item.id}`),
      data: { ...item, _syncedAt: FieldValue.serverTimestamp() },
    });
  }

  for (const row of inventoryLevels) {
    const id = `${row.store_id}_${row.variant_id}`;
    ops.push({
      type: "set",
      ref: db.doc(`users/${userId}/inventoryLevels/${id}`),
      data: { ...row, _syncedAt: FieldValue.serverTimestamp() },
    });
  }

  for (const store of stores) {
    if (!store.id) continue;
    ops.push({
      type: "set",
      ref: db.doc(`users/${userId}/stores/${store.id}`),
      data: { ...store, _syncedAt: FieldValue.serverTimestamp() },
    });
  }

  await commitBatches(ops);

  await db.doc(`users/${userId}/sync/state`).set(
    {
      lastPullAt: FieldValue.serverTimestamp(),
      lastPullError: null,
      summary: {
        categories: categories.length,
        items: items.length,
        inventoryLevels: inventoryLevels.length,
        stores: stores.length,
      },
    },
    { merge: true },
  );

  return {
    categories: categories.length,
    items: items.length,
    inventoryLevels: inventoryLevels.length,
    stores: stores.length,
  };
}
