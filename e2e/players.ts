import { createHash } from "node:crypto";

/** Pretend players for the browser tests. They exist only in the throwaway database behind `npm run serve:e2e`. */
export const PLAYERS_PER_WORKER = 40;
export const PLAYERS = 2000;
export const SIGN_INS_PER_PLAYER = 2;

export const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");
export const sessionToken = (player: number, signIn: number): string => sha256(`pretend-player-${player}-${signIn}`);
