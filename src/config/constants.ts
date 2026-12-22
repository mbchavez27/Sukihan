import { z } from "zod";

/**
 * Real seconds one business day (10 AM to 10 PM) lasts at normal speed: about three minutes.
 * End-to-end tests build with a short VITE_DAY_SECONDS so a whole day fits in a test.
 */
export const DAY_SECONDS = z.coerce.number().int().min(10).max(1800).catch(180).parse(import.meta.env.VITE_DAY_SECONDS ?? 180);
/** Most diners drawn on screen in one day; busier days scale the bill per diner instead. */
export const MAX_VISIBLE_DINERS = 90;
export const MAX_VISIBLE_WALKOUTS = 15;
/** Minimum gap between full HUD refreshes. */
export const HUD_REFRESH_MS = 400;
/** Suki deals: the pick-1-of-3 offer at the end of each day is this much cheaper than the shop. */
export const DEAL_DISCOUNT = 0.25;
export const SAVE_KEY = "sukihan-v3";
/** The business day in progress, so a reload resumes it. Empty (null) between days. */
export const DAY_KEY = "sukihan-day-v1";
/** How often an open day is saved while it runs. */
export const DAY_SAVE_MS = 3000;
/** Where saves lived before the game was renamed from Kainan Tycoon to Sukihan; read once so nobody loses progress. */
export const LEGACY_SAVE_KEY = "kainan-tycoon-v3";
/** Graphics quality, kept per device and apart from the save. */
export const GRAPHICS_KEY = "sukihan-graphics-v1";
/** What this device last agreed on with the cloud. */
export const CLOUD_KEY = "sukihan-cloud-v1";
/** Cloud uploads happen every other business day, to stay well inside the free limits. */
export const DAYS_PER_UPLOAD = 2;
/** Minimum gap between presses of "Back up now". */
export const BACKUP_COOLDOWN_MS = 30_000;
/**
 * Where the game lives now. Set only when building the copy for the old address, which then offers to move
 * each player's restaurant there: browser saves don't follow a game to a new address.
 */
export const NEW_HOME = z.url().optional().catch(undefined).parse(import.meta.env.VITE_NEW_HOME || undefined);
/** Where the game is live; visits are counted only there. */
export const LIVE_HOST = "sukihan.mbchavezz.workers.dev";
/** Cloudflare Web Analytics site token, public by design. Empty means visits aren't counted. */
export const ANALYTICS_TOKEN: string = "";
