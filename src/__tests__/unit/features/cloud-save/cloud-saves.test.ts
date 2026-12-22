import { beforeEach, describe, expect, it, vi } from "vitest";
import { CloudSaves } from "@/features/cloud-save";
import { CloudError, type CloudApi } from "@/features/cloud-save/services/cloud-save.service";
import type { CloudSave, Upload } from "@/features/cloud-save/schemas/cloud-api.schema";
import { createGame, type GameState } from "@/features/restaurant";

/** Scope: how one device keeps in step with the cloud. The server is a small stand-in with the same rules. */
class FakeCloud implements CloudApi {
  userId: string | undefined = "ana";
  cloud: CloudSave | undefined;
  uploads = 0;
  me = async () => ({ googleClientId: "client", userId: this.userId });
  signInWithGoogle = async () => { this.userId = "ana"; };
  signOut = async () => { this.userId = undefined; };
  deleteAccount = async () => { this.userId = undefined; this.cloud = undefined; };
  load = async () => this.cloud;
  deleteSave = async () => { this.cloud = undefined; };
  upload = async (u: Upload) => {
    if ((this.cloud?.version ?? null) !== u.baseVersion) return { stored: false as const, currentVersion: this.cloud?.version ?? null };
    this.uploads++;
    this.cloud = { version: u.version, saves: [{ savedAt: 0, save: u.save }, ...(this.cloud?.saves ?? [])].slice(0, 3) };
    return { stored: true as const };
  };
}

let storage: Map<string, string>;
beforeEach(() => {
  storage = new Map();
  vi.stubGlobal("localStorage", { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => { storage.set(k, v); } });
});

const onDay = (day: number): GameState => ({ ...createGame("Kain Tayo"), day });
async function openGame(server: CloudApi) {
  const cloud = new CloudSaves(() => {}, server, 0);
  await cloud.connect();
  return cloud;
}

describe("CloudSaves", () => {
  it("is off when there is no server, so the game plays as before", async () => {
    const server = new FakeCloud();
    server.me = async () => { throw new CloudError(404); };
    const cloud = await openGame(server);
    expect(cloud.status).toEqual({ kind: "off" });
    expect(cloud.isDue(onDay(9))).toBe(false);
  });

  it("comes on when the server only answers the second time", async () => {
    const server = new FakeCloud();
    const real = server.me;
    server.me = async () => { server.me = real; throw new CloudError(404); };
    expect((await openGame(server)).status.kind).toBe("signed-in");
  });

  it("sends nothing for a guest", async () => {
    const server = new FakeCloud();
    server.userId = undefined;
    const cloud = await openGame(server);
    expect(cloud.isDue(onDay(9))).toBe(false);
    expect(await cloud.backUp(onDay(9))).toBe("failed");
    expect(server.uploads).toBe(0);
  });

  it("uploads, then waits two days", async () => {
    const cloud = await openGame(new FakeCloud());
    expect(await cloud.backUp(onDay(4))).toBe("saved");
    expect([5, 6].map((d) => cloud.isDue(onDay(d)))).toEqual([false, true]);
  });

  it("recognises its own upload when the page closed before the reply", async () => {
    const server = new FakeCloud();
    const cloud = await openGame(server);
    const real = server.upload;
    server.upload = async (u) => { await real(u); throw new TypeError("page closed"); };
    expect(await cloud.backUp(onDay(4))).toBe("failed");
    server.upload = real;

    const reopened = await openGame(server);
    expect(reopened.decide(true, server.cloud)).toBe("keep-playing");
    expect(await reopened.backUp(onDay(6))).toBe("saved");
  });

  it("never overwrites another device's save", async () => {
    const server = new FakeCloud();
    const phone = await openGame(server);
    await phone.backUp(onDay(4));
    storage = new Map();
    const laptop = await openGame(server);
    laptop.adopt(server.cloud?.version ?? "");
    await laptop.backUp(onDay(20));

    expect(await phone.backUp(onDay(6))).toBe("conflict");
    expect(server.cloud?.saves[0]?.save.day).toBe(20);
    expect(phone.decide(true, server.cloud)).toBe("ask");
  });

  it("deletes a closed restaurant's save on the next visit when offline", async () => {
    const server = new FakeCloud();
    const cloud = await openGame(server);
    await cloud.backUp(onDay(4));
    const load = server.load;
    server.load = async () => { throw new TypeError("offline"); };
    await cloud.deleteSave();
    expect(server.cloud).toBeDefined();
    server.load = load;
    expect(await (await openGame(server)).fetch()).toBeUndefined();
    expect(server.cloud).toBeUndefined();
  });

  it("keeps the new restaurant when one was backed up before the old deletion went through", async () => {
    const server = new FakeCloud();
    const cloud = await openGame(server);
    await cloud.backUp(onDay(40));
    const load = server.load;
    server.load = async () => { throw new TypeError("offline"); };
    await cloud.deleteSave();
    server.load = load;
    await cloud.backUp(onDay(1));
    expect(await (await openGame(server)).fetch()).toMatchObject({ saves: [{ save: { day: 1 } }, {}] });
  });

  it("sends one upload at a time", async () => {
    const server = new FakeCloud();
    const cloud = await openGame(server);
    expect(await Promise.all([cloud.backUp(onDay(4)), cloud.backUp(onDay(4))])).toEqual(["saved", "busy"]);
    expect(server.uploads).toBe(1);
  });

  it("turns back into a guest when the session runs out", async () => {
    const server = new FakeCloud();
    const cloud = await openGame(server);
    server.upload = async () => { throw new CloudError(401); };
    expect(await cloud.backUp(onDay(4))).toBe("failed");
    expect(cloud.status.kind).toBe("guest");
  });

  it("forgets what it knew when a different player signs in", async () => {
    const server = new FakeCloud();
    await (await openGame(server)).backUp(onDay(4));
    server.userId = "ben";
    expect((await openGame(server)).decide(true, server.cloud)).toBe("ask");
  });
});
