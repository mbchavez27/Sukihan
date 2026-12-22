import { z } from "zod";

/** The contract between the game and its Worker. Both sides parse with these, so neither trusts the other. */

/** Longest save the server keeps, in characters. A long game is far below this. */
export const MAX_SAVE_CHARS = 100_000;
/** How many past saves the cloud keeps per player, newest first. */
export const SAVES_KEPT = 3;

const versionId = z.uuid();
/** The server keeps saves as they are; the game checks them against its own rules when it loads one. */
const saveSchema = z.record(z.string(), z.unknown());

export const meSchema = z.object({
  /** Empty until Google sign-in is set up; the game then hides cloud saves. */
  googleClientId: z.string(),
  devLogin: z.boolean(),
  userId: z.string().optional(),
});
export type Me = z.infer<typeof meSchema>;

/** Local testing only: which pretend player to sign in as. */
export const devLoginSchema = z.object({ player: z.string().min(1).max(100) });
export const loginSchema = z.object({ credential: z.string().min(1).max(5000) });

export const uploadSchema = z.object({
  /** The cloud version this save grew from, or null when the player had none. */
  baseVersion: versionId.nullable(),
  /** Made by the game, so an upload whose reply got lost can still be recognised later. */
  version: versionId,
  save: saveSchema,
});
export type Upload = z.infer<typeof uploadSchema>;

const storedSaveSchema = z.object({ savedAt: z.number(), save: saveSchema });
export type StoredSave = z.infer<typeof storedSaveSchema>;

export const cloudSaveSchema = z.object({ version: versionId, saves: z.array(storedSaveSchema).min(1).max(SAVES_KEPT) });
export type CloudSave = z.infer<typeof cloudSaveSchema>;
export const cloudSaveReplySchema = z.object({ cloud: cloudSaveSchema.nullable() });

/** Sent with a 409: another device saved in between. */
export const conflictSchema = z.object({ currentVersion: versionId.nullable() });
