import type { GameState } from "@/features/restaurant";
import { DAYS_PER_UPLOAD } from "@/config/constants";

/** What a save looked like when it last went up, enough to tell whether it's worth uploading again. */
export interface Milestone { readonly day: number; readonly spoons: number; readonly branches: number }

export const milestoneOf = (s: GameState): Milestone => ({ day: s.day, spoons: s.spoons, branches: s.franchises.length });

/** Every other day, plus right after a new spoon or branch, a new game, or going back to an older save. */
export function isUploadDue(last: Milestone | undefined, now: Milestone): boolean {
  if (!last) return true;
  return now.day - last.day >= DAYS_PER_UPLOAD || now.day < last.day || now.spoons !== last.spoons || now.branches !== last.branches;
}

/** True when closing the page now would leave a finished day only on this device. */
export const hasFinishedDaySince = (last: Milestone | undefined, now: Milestone): boolean => !last || now.day !== last.day;

export type SyncDecision = "nothing" | "upload" | "download" | "keep-playing" | "ask";

export interface SyncInput {
  readonly hasLocal: boolean;
  readonly cloudVersion: string | undefined;
  /** Versions this device uploaded or loaded, for the player signed in now. */
  readonly knownVersions: ReadonlyArray<string>;
}

/** Which save to go on with after signing in or opening the game. Never picks between two different ones by itself. */
export function decideSync({ hasLocal, cloudVersion, knownVersions }: SyncInput): SyncDecision {
  if (!cloudVersion) return hasLocal ? "upload" : "nothing";
  if (!hasLocal) return "download";
  return knownVersions.includes(cloudVersion) ? "keep-playing" : "ask";
}
