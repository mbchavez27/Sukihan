import { parseSave, type GameState } from "@/features/restaurant";

const PREFIX = "#move=";
/** A long game is about 54,000 characters. The cap stops a hostile link from unpacking into something huge. */
const MAX_CHARS = 200_000;

const toBase64Url = (bytes: Uint8Array): string => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Reads a stream as text, giving up once it passes the cap. */
async function readCapped(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    text += decoder.decode(value, { stream: true });
    if (text.length > MAX_CHARS) { await reader.cancel(); throw new Error(`moved save is over ${MAX_CHARS} characters`); }
  }
}

/**
 * A link that opens the game's new address with this restaurant inside it.
 * It rides after the #, which browsers never send to a server.
 */
export async function moveLink(newHome: string, s: GameState): Promise<string> {
  const packed = new Blob([JSON.stringify(s)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new URL(PREFIX + toBase64Url(new Uint8Array(await new Response(packed).arrayBuffer())), newHome).href;
}

export const isMoveLink = (hash: string): boolean => hash.startsWith(PREFIX);

/** The restaurant inside a move link, or undefined when the link is cut off or tampered with. */
export async function readMoveLink(hash: string): Promise<GameState | undefined> {
  if (!isMoveLink(hash)) return undefined;
  try {
    const packed = new Blob([fromBase64Url(hash.slice(PREFIX.length))]).stream();
    return parseSave(JSON.parse(await readCapped(packed.pipeThrough(new DecompressionStream("gzip")))));
  } catch { return undefined; }
}
