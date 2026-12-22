import type { GameState } from "@/features/restaurant";
import { decideSync, hasFinishedDaySince, isUploadDue, milestoneOf, type SyncDecision } from "./domain/sync.domain";
import type { CloudSave, Me } from "./schemas/cloud-api.schema";
import { CloudError, cloudApi, type CloudApi } from "./services/cloud-save.service";
import { clearSyncRecord, loadSyncRecord, saveSyncRecord, withKnown, type SyncRecord } from "./state/sync-record";

/** "off" means this copy of the game has no cloud behind it: a static host, offline, or sign-in not set up. */
export type CloudStatus =
  | { readonly kind: "off" }
  | { readonly kind: "guest"; readonly googleClientId: string }
  | { readonly kind: "signed-in"; readonly backedUpDay?: number };

const RETRY_MS = 3000;

export type BackupResult = "saved" | "conflict" | "failed" | "busy";

/**
 * Backs the local save up to the player's account. The local save always comes first:
 * nothing here blocks play, and every failure leaves the game as it was.
 */
export class CloudSaves {
  private account: { readonly kind: "off" } | { readonly kind: "guest" } | { readonly kind: "signed-in"; record: SyncRecord } = { kind: "off" };
  private googleClientId = "";
  private sending?: Promise<BackupResult>;

  constructor(private readonly onChange: () => void, private readonly api: CloudApi = cloudApi, private readonly retryMs = RETRY_MS) {}

  get status(): CloudStatus {
    const a = this.account;
    if (a.kind === "signed-in") return { kind: "signed-in", backedUpDay: a.record.uploaded?.day };
    return a.kind === "guest" ? { kind: "guest", googleClientId: this.googleClientId } : { kind: "off" };
  }

  /** Finds out whether there is a cloud and who is signed in. */
  async connect(): Promise<void> {
    try {
      const { googleClientId, userId } = await this.askWho();
      this.googleClientId = googleClientId;
      this.account = userId ? { kind: "signed-in", record: loadSyncRecord(userId) } : { kind: googleClientId ? "guest" : "off" };
    } catch { this.account = { kind: "off" }; }
    this.onChange();
  }

  /** Tries twice: one hiccup while the game opens shouldn't switch cloud saves off for the whole visit. */
  private async askWho(): Promise<Me> {
    try { return await this.api.me(); }
    catch {
      await new Promise((resolve) => setTimeout(resolve, this.retryMs));
      return this.api.me();
    }
  }

  /** Signs in with the credential Google's button gives. */
  async signIn(credential: string): Promise<boolean> {
    try { await this.api.signInWithGoogle(credential); } catch { return false; }
    await this.connect();
    return this.account.kind === "signed-in";
  }

  /** The cloud's saves, or "failed". Finishes a deletion that couldn't go through earlier. */
  async fetch(): Promise<CloudSave | undefined | "failed"> {
    const a = this.account;
    if (a.kind !== "signed-in") return "failed";
    try {
      const cloud = await this.api.load();
      if (!a.record.deletePending) return cloud;
      // Another device has moved on since, so its save stays.
      const ours = !!cloud && a.record.known.includes(cloud.version);
      if (ours) await this.api.deleteSave();
      this.remember({ userId: a.record.userId, base: null, known: [] });
      return ours ? undefined : cloud;
    } catch (e) { return this.fail(e); }
  }

  decide(hasLocal: boolean, cloud: CloudSave | undefined): SyncDecision {
    const known = this.account.kind === "signed-in" ? this.account.record.known : [];
    return decideSync({ hasLocal, cloudVersion: cloud?.version, knownVersions: known });
  }

  /** From now on this device's save continues from this cloud version. */
  adopt(version: string, uploaded?: GameState): void {
    if (this.account.kind !== "signed-in") return;
    this.remember({ ...withKnown(this.account.record, version), base: version, uploaded: uploaded && milestoneOf(uploaded) });
  }

  isDue(s: GameState): boolean { return this.account.kind === "signed-in" && isUploadDue(this.account.record.uploaded, milestoneOf(s)); }
  isDueOnLeaving(s: GameState): boolean { return this.account.kind === "signed-in" && hasFinishedDaySince(this.account.record.uploaded, milestoneOf(s)); }

  /** Uploads one save at a time; a second call while one is on its way does nothing. */
  async backUp(s: GameState, leaving = false): Promise<BackupResult> {
    if (this.sending) return "busy";
    this.sending = this.upload(s, leaving);
    try { return await this.sending; } finally { this.sending = undefined; this.onChange(); }
  }

  private async upload(s: GameState, leaving: boolean): Promise<BackupResult> {
    const a = this.account;
    if (a.kind !== "signed-in") return "failed";
    const save = { ...s }, uploaded = milestoneOf(s), version = crypto.randomUUID();
    // Remembered before sending: the page may close before the reply arrives.
    this.remember(withKnown(a.record, version));
    try {
      let reply = await this.api.upload({ baseVersion: a.record.base, version, save }, leaving);
      // The cloud is on a version we made ourselves but never heard back about: build on that one.
      if (!reply.stored && (reply.currentVersion === null || a.record.known.includes(reply.currentVersion)))
        reply = await this.api.upload({ baseVersion: reply.currentVersion, version, save }, leaving);
      if (!reply.stored) return "conflict";
      this.remember({ userId: a.record.userId, base: version, known: a.record.known, uploaded });
      return "saved";
    } catch (e) { return this.fail(e); }
  }

  /** The restaurant closed for good, so its cloud copy goes too; retried on the next visit if this fails. */
  async deleteSave(): Promise<void> {
    if (this.account.kind !== "signed-in") return;
    await this.sending;
    this.remember({ ...this.account.record, deletePending: true });
    await this.fetch();
    this.onChange();
  }

  async signOut(): Promise<boolean> { return this.leave(() => this.api.signOut()); }
  async deleteAccount(): Promise<boolean> { return this.leave(() => this.api.deleteAccount()); }

  private async leave(request: () => Promise<void>): Promise<boolean> {
    await this.sending;
    try { await request(); } catch { return false; }
    clearSyncRecord();
    this.account = { kind: "guest" };
    this.onChange();
    return true;
  }

  private remember(record: SyncRecord): void {
    if (this.account.kind !== "signed-in") return;
    this.account.record = record;
    saveSyncRecord(record);
  }

  /** A session that ran out turns the player back into a guest; their save stays on the device. */
  private fail(e: unknown): "failed" {
    if (e instanceof CloudError && e.status === 401) { this.account = { kind: "guest" }; this.onChange(); }
    return "failed";
  }
}
