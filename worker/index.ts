import { MAX_SAVE_CHARS, devLoginSchema, loginSchema, uploadSchema, type Me } from "../src/features/cloud-save/schemas/cloud-api.schema";
import { verifyGoogleCredential } from "./google";
import { deleteCloudSave, loadCloudSave, storeSave } from "./saves";
import { clearedCookie, deletePlayer, playerOf, signIn, signOut } from "./sessions";

export interface Env {
  readonly DB: D1Database;
  readonly PLAYER_CHANGES: RateLimit;
  readonly SIGN_INS: RateLimit;
  readonly GOOGLE_CLIENT_ID: string;
  /** "true" adds a sign-in without Google. Only ever works on localhost. */
  readonly DEV_LOGIN?: string;
}

/** The largest save plus the few fields sent with it. */
const MAX_BODY_CHARS = MAX_SAVE_CHARS + 500;

const reply = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  Response.json(body, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers } });
const problem = (status: number, error: string): Response => reply({ error }, status);

const tooMany = (): Response => problem(429, "Too many requests. Try again in a minute.");

const devLoginOn = (env: Env, url: URL): boolean => env.DEV_LOGIN === "true" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");

/** Only our own pages may change anything. Browsers set these headers themselves; a page can't fake them. */
function fromOurSite(request: Request, url: URL): boolean {
  const site = request.headers.get("sec-fetch-site");
  return site ? site === "same-origin" : request.headers.get("origin") === url.origin;
}

/** The request's JSON, or undefined when it's missing, too big or broken. */
async function readBody(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return undefined;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_CHARS) return undefined;
  // Content-Length can be missing, so the size is also checked while reading.
  const decoder = new TextDecoder();
  let text = "";
  for await (const chunk of request.body ?? []) {
    text += decoder.decode(chunk as Uint8Array, { stream: true });
    if (text.length > MAX_BODY_CHARS) return undefined;
  }
  try { return JSON.parse(text + decoder.decode()) as unknown; } catch { return undefined; }
}

async function logInWithGoogle(request: Request, env: Env, now: number): Promise<Response> {
  const body = loginSchema.safeParse(await readBody(request));
  if (!body.success) return problem(400, "Missing Google credential");
  let googleSub: string;
  try { googleSub = await verifyGoogleCredential(body.data.credential, env.GOOGLE_CLIENT_ID); }
  catch (e) {
    console.warn("Google sign-in refused:", e instanceof Error ? e.message : e);
    return problem(401, "Google sign-in could not be verified");
  }
  return welcome(env, googleSub, now);
}

async function logInForTesting(request: Request, env: Env, now: number): Promise<Response> {
  const body = devLoginSchema.safeParse(await readBody(request));
  return body.success ? welcome(env, `dev:${body.data.player}`, now) : problem(400, "Missing player");
}

async function welcome(env: Env, googleSub: string, now: number): Promise<Response> {
  const { userId, cookie } = await signIn(env.DB, googleSub, now);
  return reply({ userId }, 200, { "set-cookie": cookie });
}

async function upload(request: Request, env: Env, userId: string, now: number): Promise<Response> {
  const body = uploadSchema.safeParse(await readBody(request));
  if (!body.success) return problem(400, "Not a valid save");
  const result = await storeSave(env.DB, userId, body.data, now);
  return result.stored ? reply({ ok: true }) : reply({ currentVersion: result.currentVersion }, 409);
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const now = Date.now();
  const action = `${request.method} ${url.pathname}`;
  if (request.method !== "GET" && !fromOurSite(request, url)) return problem(403, "Wrong site");
  if (action.startsWith("POST /api/auth/") && url.pathname !== "/api/auth/logout") {
    const { success } = await env.SIGN_INS.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
    if (!success) return tooMany();
  }

  switch (action) {
    case "GET /api/me":
      return reply({ googleClientId: env.GOOGLE_CLIENT_ID, devLogin: devLoginOn(env, url), userId: await playerOf(env.DB, request, now) } satisfies Me);
    case "POST /api/auth/google": return logInWithGoogle(request, env, now);
    case "POST /api/auth/dev": return devLoginOn(env, url) ? logInForTesting(request, env, now) : problem(404, "Not found");
    case "POST /api/auth/logout":
      await signOut(env.DB, request);
      return reply({ ok: true }, 200, { "set-cookie": clearedCookie });
  }

  const known = ["GET /api/save", "PUT /api/save", "DELETE /api/save", "DELETE /api/me"].includes(action);
  if (!known) return problem(404, "Not found");
  const userId = await playerOf(env.DB, request, now);
  if (!userId) return problem(401, "Sign in first");
  if (request.method !== "GET" && !(await env.PLAYER_CHANGES.limit({ key: userId })).success) return tooMany();
  switch (action) {
    case "GET /api/save": return reply({ cloud: await loadCloudSave(env.DB, userId) });
    case "PUT /api/save": return upload(request, env, userId, now);
    case "DELETE /api/save":
      await deleteCloudSave(env.DB, userId);
      return reply({ ok: true });
    default:
      await deletePlayer(env.DB, userId);
      return reply({ ok: true }, 200, { "set-cookie": clearedCookie });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try { return await route(request, env); }
    catch (e) {
      // Most likely the daily free limit. The game keeps saving locally and tries again later.
      console.error("API failure:", e instanceof Error ? e.message : e);
      return problem(503, "Cloud saves are resting. Try again later.");
    }
  },
};
