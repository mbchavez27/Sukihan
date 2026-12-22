// Prints SQL that adds the pretend players, each with a few ready-made sessions.
import { PLAYERS, SIGN_INS_PER_PLAYER, sessionToken, sha256 } from "./players.ts";

const ROWS_PER_INSERT = 200;
const inAYear = Date.now() + 365 * 24 * 60 * 60 * 1000;
const players = Array.from({ length: PLAYERS }, (_, i) => i);

function insert(into: string, rows: string[]): void {
  for (let i = 0; i < rows.length; i += ROWS_PER_INSERT) console.log(`INSERT INTO ${into} VALUES ${rows.slice(i, i + ROWS_PER_INSERT).join(",")};`);
}

insert("users (id, google_sub, created_at)", players.map((p) => `('p${p}','pretend-${p}',0)`));
insert("sessions (token_hash, user_id, expires_at)", players.flatMap((p) =>
  Array.from({ length: SIGN_INS_PER_PLAYER }, (_, s) => `('${sha256(sessionToken(p, s))}','p${p}',${inAYear})`)));
