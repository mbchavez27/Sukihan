import type { CloudSave, StoredSave, Upload } from "../src/features/cloud-save/schemas/cloud-api.schema";

interface SaveRow { readonly version: string; readonly latest: string; readonly previous: string | null; readonly oldest: string | null }

export async function loadCloudSave(db: D1Database, userId: string): Promise<CloudSave | null> {
  const row = await db.prepare("SELECT version, latest, previous, oldest FROM saves WHERE user_id = ?").bind(userId).first<SaveRow>();
  if (!row) return null;
  const saves = [row.latest, row.previous, row.oldest].filter((s) => s !== null).map((s) => JSON.parse(s) as StoredSave);
  return { version: row.version, saves };
}

export type StoreResult = { readonly stored: true } | { readonly stored: false; readonly currentVersion: string | null };

/**
 * Stores a save on top of the version it grew from, pushing the older ones back a place.
 * If another device saved in between, nothing changes and the caller learns the current version.
 */
export async function storeSave(db: D1Database, userId: string, upload: Upload, now: number): Promise<StoreResult> {
  const latest = JSON.stringify({ savedAt: now, save: upload.save } satisfies StoredSave);
  const write = upload.baseVersion === null
    ? db.prepare("INSERT INTO saves (user_id, version, latest) VALUES (?, ?, ?) ON CONFLICT(user_id) DO NOTHING").bind(userId, upload.version, latest)
    : db.prepare("UPDATE saves SET oldest = previous, previous = latest, latest = ?, version = ? WHERE user_id = ? AND version = ?").bind(latest, upload.version, userId, upload.baseVersion);
  const { meta } = await write.run();
  if (meta.changes > 0) return { stored: true };
  const current = await db.prepare("SELECT version FROM saves WHERE user_id = ?").bind(userId).first<{ version: string }>();
  // The same upload sent twice: the first one landed, only its reply was lost.
  if (current?.version === upload.version) return { stored: true };
  return { stored: false, currentVersion: current?.version ?? null };
}

export async function deleteCloudSave(db: D1Database, userId: string): Promise<void> {
  await db.prepare("DELETE FROM saves WHERE user_id = ?").bind(userId).run();
}
