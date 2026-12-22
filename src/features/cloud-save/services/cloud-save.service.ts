import type { z } from "zod";
import { cloudSaveReplySchema, conflictSchema, meSchema, type CloudSave, type Me, type Upload } from "../schemas/cloud-api.schema";

export class CloudError extends Error {
  constructor(readonly status: number) { super(`Cloud save request failed: ${status}`); }
}

/** Browsers only let a closing page send about 64 KB. */
const KEEPALIVE_BYTES = 64_000;

async function send(method: string, path: string, body?: unknown, leaving = false): Promise<Response> {
  const text = body === undefined ? undefined : JSON.stringify(body);
  return fetch(path, {
    method,
    credentials: "same-origin",
    headers: text === undefined ? {} : { "content-type": "application/json" },
    body: text,
    keepalive: leaving && text !== undefined && new TextEncoder().encode(text).length < KEEPALIVE_BYTES,
  });
}

function check(res: Response): Response {
  if (!res.ok) throw new CloudError(res.status);
  return res;
}
const parse = async <S extends z.ZodType>(res: Response, schema: S): Promise<z.infer<S>> => schema.parse(await check(res).json());

export type UploadReply = { readonly stored: true } | { readonly stored: false; readonly currentVersion: string | null };

/** The Worker's API. Every call throws when offline, over the limit, or answered with something unexpected. */
export const cloudApi = {
  me: async (): Promise<Me> => parse(await send("GET", "/api/me"), meSchema),
  signInWithGoogle: async (credential: string): Promise<void> => { check(await send("POST", "/api/auth/google", { credential })); },
  signInForTesting: async (): Promise<void> => { check(await send("POST", "/api/auth/dev", { player: "tester" })); },
  signOut: async (): Promise<void> => { check(await send("POST", "/api/auth/logout")); },
  deleteAccount: async (): Promise<void> => { check(await send("DELETE", "/api/me")); },
  load: async (): Promise<CloudSave | undefined> => (await parse(await send("GET", "/api/save"), cloudSaveReplySchema)).cloud ?? undefined,
  deleteSave: async (): Promise<void> => { check(await send("DELETE", "/api/save")); },
  upload: async (upload: Upload, leaving: boolean): Promise<UploadReply> => {
    const res = await send("PUT", "/api/save", upload, leaving);
    if (res.status === 409) return { stored: false, ...conflictSchema.parse(await res.json()) };
    check(res);
    return { stored: true };
  },
};
export type CloudApi = typeof cloudApi;
