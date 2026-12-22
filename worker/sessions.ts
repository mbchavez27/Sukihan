const SESSION_DAYS = 60;
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;
/** The __Host- prefix makes browsers insist on HTTPS, this exact host and the whole site. */
const COOKIE = "__Host-sukihan";

const hex = (bytes: Uint8Array): string => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const hash = async (token: string): Promise<string> => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));

const cookie = (value: string, maxAge: number): string => `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
export const clearedCookie = cookie("", 0);

function tokenOf(request: Request): string | undefined {
  const pair = (request.headers.get("cookie") ?? "").split(";").map((p) => p.trim()).find((p) => p.startsWith(`${COOKIE}=`));
  const token = pair?.slice(COOKIE.length + 1);
  return token && /^[0-9a-f]{64}$/.test(token) ? token : undefined;
}

/** Signs a Google account in, creating the player on first visit. Returns the cookie to set. */
export async function signIn(db: D1Database, googleSub: string, now: number): Promise<{ userId: string; cookie: string }> {
  // The no-op update makes RETURNING answer for returning players too.
  const user = await db.prepare("INSERT INTO users (id, google_sub, created_at) VALUES (?, ?, ?) ON CONFLICT(google_sub) DO UPDATE SET google_sub = excluded.google_sub RETURNING id")
    .bind(crypto.randomUUID(), googleSub, now).first<{ id: string }>();
  if (!user) throw new Error("could not create the player");
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?").bind(user.id, now),
    db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(await hash(token), user.id, now + SESSION_SECONDS * 1000),
  ]);
  return { userId: user.id, cookie: cookie(token, SESSION_SECONDS) };
}

/** Who is asking, or undefined for a guest. */
export async function playerOf(db: D1Database, request: Request, now: number): Promise<string | undefined> {
  const token = tokenOf(request);
  if (!token) return undefined;
  const row = await db.prepare("SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?").bind(await hash(token), now).first<{ user_id: string }>();
  return row?.user_id;
}

export async function signOut(db: D1Database, request: Request): Promise<void> {
  const token = tokenOf(request);
  if (token) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await hash(token)).run();
}

/** Deletes everything kept about a player. */
export async function deletePlayer(db: D1Database, userId: string): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM saves WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM users WHERE id = ?").bind(userId),
  ]);
}
