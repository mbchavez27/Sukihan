import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getPlatformProxy } from "wrangler";
import worker, { type Env } from "../index";
import { playerOf, signIn } from "../sessions";

/** Scope: the API against a real, throwaway D1 database held in memory. */
const SITE = "https://sukihan.example";
const DAY_MS = 24 * 60 * 60 * 1000;
const limiter = (success: boolean): RateLimit => ({ limit: async () => ({ success }) });
let stop: () => Promise<void>;
let env: Env;

beforeAll(async () => {
  const local = await getPlatformProxy<Env>({ configPath: fileURLToPath(import.meta.resolve("../../wrangler.jsonc")), persist: false });
  stop = local.dispose;
  const db = local.env.DB;
  const sql = readFileSync(fileURLToPath(import.meta.resolve("../migrations/0001_init.sql")), "utf8").replace(/--.*$/gm, "");
  await db.batch(sql.split(";").map((s) => s.trim()).filter(Boolean).map((s) => db.prepare(s)));
  env = { DB: db, PLAYER_CHANGES: limiter(true), SIGN_INS: limiter(true), GOOGLE_CLIENT_ID: "client" };
});
afterAll(() => stop());
beforeEach(async () => { await env.DB.batch(["saves", "sessions", "users"].map((t) => env.DB.prepare(`DELETE FROM ${t}`))); });

interface CallOptions { readonly cookie?: string; readonly body?: unknown; readonly site?: string; readonly host?: string; readonly env?: Env }
const call = (method: string, path: string, o: CallOptions = {}) => worker.fetch(new Request(`${o.host ?? SITE}${path}`, {
  method,
  headers: { "sec-fetch-site": o.site ?? "same-origin", "content-type": "application/json", ...(o.cookie ? { cookie: o.cookie } : {}) },
  body: o.body === undefined ? undefined : JSON.stringify(o.body),
}), o.env ?? env);

const cookieFor = async (googleSub: string) => (await signIn(env.DB, googleSub, Date.now())).cookie.split(";")[0] ?? "";
const upload = async (cookie: string, save: Record<string, unknown>, baseVersion: string | null = null) => {
  const version = crypto.randomUUID();
  return { version, res: await call("PUT", "/api/save", { cookie, body: { baseVersion, version, save } }) };
};
const savesOf = async (cookie: string) => {
  const { cloud } = (await (await call("GET", "/api/save", { cookie })).json()) as { cloud: { saves: { save: unknown }[] } | null };
  return cloud?.saves.map((s) => s.save) ?? null;
};

describe("guests", () => {
  it("are told they're not signed in", async () => {
    expect(await (await call("GET", "/api/me")).json()).toEqual({ googleClientId: "client", devLogin: false });
  });
  it.each([["GET", "/api/save"], ["PUT", "/api/save"], ["DELETE", "/api/save"], ["DELETE", "/api/me"]])("can't %s %s", async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
  });
});

describe("saves", () => {
  it("come back as uploaded", async () => {
    const ana = await cookieFor("ana");
    expect(await savesOf(ana)).toBeNull();
    expect((await upload(ana, { day: 1 })).res.status).toBe(200);
    expect(await savesOf(ana)).toEqual([{ day: 1 }]);
  });

  it("keep the last three, newest first", async () => {
    const ana = await cookieFor("ana");
    let base: string | null = null;
    for (const day of [1, 2, 3, 4]) base = (await upload(ana, { day }, base)).version;
    expect(await savesOf(ana)).toEqual([{ day: 4 }, { day: 3 }, { day: 2 }]);
  });

  it("are never overwritten by a device that missed a newer one", async () => {
    const ana = await cookieFor("ana");
    const first = await upload(ana, { day: 1 });
    const second = await upload(ana, { day: 9 }, first.version);
    const late = await upload(ana, { day: 2 }, first.version);
    expect(late.res.status).toBe(409);
    expect(await late.res.json()).toEqual({ currentVersion: second.version });
    expect((await upload(ana, { day: 2 }, null)).res.status).toBe(409);
    expect(await savesOf(ana)).toEqual([{ day: 9 }, { day: 1 }]);
  });

  it("accept the same upload twice without storing it twice", async () => {
    const ana = await cookieFor("ana");
    const first = await upload(ana, { day: 1 });
    const body = { baseVersion: first.version, version: crypto.randomUUID(), save: { day: 3 } };
    expect((await call("PUT", "/api/save", { cookie: ana, body })).status).toBe(200);
    expect((await call("PUT", "/api/save", { cookie: ana, body })).status).toBe(200);
    expect(await savesOf(ana)).toEqual([{ day: 3 }, { day: 1 }]);
  });

  it("belong to one player: others can't read, replace or delete them", async () => {
    const [ana, ben] = [await cookieFor("ana"), await cookieFor("ben")];
    const { version } = await upload(ana, { day: 5 });
    expect(await savesOf(ben)).toBeNull();
    expect((await upload(ben, { day: 0 }, version)).res.status).toBe(409);
    await call("DELETE", "/api/save", { cookie: ben });
    await call("DELETE", "/api/me", { cookie: ben });
    expect(await savesOf(ana)).toEqual([{ day: 5 }]);
  });

  it.each([
    ["not an upload", { hello: 1 }],
    ["too big", { baseVersion: null, version: crypto.randomUUID(), save: { x: "x".repeat(101_000) } }],
    ["a made-up version", { baseVersion: null, version: "1", save: {} }],
  ])("are refused when %s", async (_, body) => {
    expect((await call("PUT", "/api/save", { cookie: await cookieFor("ana"), body })).status).toBe(400);
  });
});

describe("sessions", () => {
  it("sign the same Google account into the same player", async () => {
    const [a, b] = [await signIn(env.DB, "ana", 1), await signIn(env.DB, "ana", 2)];
    expect(a.userId).toBe(b.userId);
  });
  it("use a cookie scripts can't read, and store only its hash", async () => {
    const { cookie } = await signIn(env.DB, "ana", 1);
    expect(cookie).toMatch(/HttpOnly; Secure; SameSite=Lax/);
    const row = await env.DB.prepare("SELECT token_hash FROM sessions").first<{ token_hash: string }>();
    expect(cookie).not.toContain(row?.token_hash);
  });
  it("run out after 60 days", async () => {
    const cookie = (await signIn(env.DB, "ana", 0)).cookie.split(";")[0] ?? "";
    const request = new Request(SITE, { headers: { cookie } });
    expect(await playerOf(env.DB, request, 59 * DAY_MS)).toBeDefined();
    expect(await playerOf(env.DB, request, 60 * DAY_MS)).toBeUndefined();
  });
  it("end on sign-out", async () => {
    const ana = await cookieFor("ana");
    await call("POST", "/api/auth/logout", { cookie: ana });
    expect((await call("GET", "/api/save", { cookie: ana })).status).toBe(401);
  });
  it("deleting the account removes everything kept about the player", async () => {
    const ana = await cookieFor("ana");
    await upload(ana, {});
    expect((await call("DELETE", "/api/me", { cookie: ana })).status).toBe(200);
    const left = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM users) + (SELECT COUNT(*) FROM sessions) + (SELECT COUNT(*) FROM saves) AS n").first<{ n: number }>();
    expect(left?.n).toBe(0);
  });
});

describe("protection", () => {
  it.each(["cross-site", "same-site", "none"])("refuses changes from %s requests", async (site) => {
    expect((await call("DELETE", "/api/save", { cookie: await cookieFor("ana"), site })).status).toBe(403);
  });
  it("refuses a forged Google credential", async () => {
    vi.spyOn(console, "warn").mockImplementationOnce(() => {});
    expect((await call("POST", "/api/auth/google", { body: { credential: "a.b.c" } })).status).toBe(401);
  });
  it("offers the test sign-in on localhost only, even if the switch leaks to production", async () => {
    const dev = { ...env, DEV_LOGIN: "true" };
    expect((await call("POST", "/api/auth/dev", { body: { player: "ana" }, env: dev })).status).toBe(404);
    expect((await call("POST", "/api/auth/dev", { body: { player: "ana" }, host: "http://localhost:8787" })).status).toBe(404);
    expect((await call("POST", "/api/auth/dev", { body: { player: "ana" }, env: dev, host: "http://localhost:8787" })).status).toBe(200);
  });
  it("stops a player who saves far too often, without touching their save", async () => {
    const ana = await cookieFor("ana");
    const { version } = await upload(ana, { day: 1 });
    const busy = { ...env, PLAYER_CHANGES: limiter(false) };
    const body = { baseVersion: version, version: crypto.randomUUID(), save: { day: 2 } };
    expect((await call("PUT", "/api/save", { cookie: ana, body, env: busy })).status).toBe(429);
    expect(await savesOf(ana)).toEqual([{ day: 1 }]);
  });
  it("stops a flood of sign-ins before checking any of them", async () => {
    const busy = { ...env, SIGN_INS: limiter(false) };
    expect((await call("POST", "/api/auth/google", { body: { credential: "a.b.c" }, env: busy })).status).toBe(429);
  });
  it("answers 503 when the database refuses, such as over the daily limit", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    const broken = { ...env, DB: { prepare: () => { throw new Error("limit"); } } as unknown as D1Database };
    expect((await call("GET", "/api/save", { cookie: await cookieFor("ana"), env: broken })).status).toBe(503);
  });
});
