import { z } from "zod";
import { CLOUD_KEY } from "@/config/constants";
import { readJson, writeJson } from "@/lib/storage";

const VERSIONS_KEPT = 10;

const syncRecordSchema = z.object({
  userId: z.string(),
  /** The cloud version our save grew from. */
  base: z.string().nullable(),
  /** Every version this device made or loaded, so an upload whose reply got lost is still recognised as ours. */
  known: z.array(z.string()).max(VERSIONS_KEPT),
  uploaded: z.object({ day: z.number(), spoons: z.number(), branches: z.number() }).optional(),
  /** The restaurant closed for good, but the cloud copy couldn't be deleted yet. */
  deletePending: z.boolean().optional(),
});
export type SyncRecord = Readonly<z.infer<typeof syncRecordSchema>>;

/** Another player's record says nothing about this one, so it counts as none. */
export function loadSyncRecord(userId: string): SyncRecord {
  const parsed = syncRecordSchema.safeParse(readJson(CLOUD_KEY));
  return parsed.success && parsed.data.userId === userId ? parsed.data : { userId, base: null, known: [] };
}

export const saveSyncRecord = (r: SyncRecord): boolean => writeJson(CLOUD_KEY, r);
export const clearSyncRecord = (): boolean => writeJson(CLOUD_KEY, null);

export const withKnown = (r: SyncRecord, version: string): SyncRecord => ({ ...r, known: [...r.known.filter((v) => v !== version), version].slice(-VERSIONS_KEPT) });
