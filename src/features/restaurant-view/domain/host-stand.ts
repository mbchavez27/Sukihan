/**
 * The host stand: which tables are free, taken or waiting to be cleared, and who did the seating
 * and clearing (you or your staff). Pure bookkeeping, so the Diner Dash rules can be tested without 3D.
 */
export type TableState =
  | { readonly kind: "free" }
  | { readonly kind: "taken"; readonly party: number }
  | { readonly kind: "dirty"; readonly since: number };

export type Who = "you" | "staff";

export interface HostStats {
  readonly seatedByYou: number;
  readonly seatedByStaff: number;
  readonly clearedByYou: number;
  readonly orderedByYou: number;
  readonly servedByYou: number;
  readonly billedByYou: number;
  /** Guests who gave up on the line (too slow, or too long to join) and never paid. */
  readonly walkedOut: number;
}

const FREE: TableState = { kind: "free" };

export class HostStand {
  private states: TableState[];
  private counts = { seatedByYou: 0, seatedByStaff: 0, clearedByYou: 0, orderedByYou: 0, servedByYou: 0, billedByYou: 0, walkedOut: 0 };
  /** Each seated party's numbered order stub, counted from 1 every day. */
  private stubs = new Map<number, number>();

  constructor(private capacities: ReadonlyArray<number>) {
    this.states = capacities.map(() => FREE);
  }

  get stats(): HostStats { return { ...this.counts }; }
  get tables(): ReadonlyArray<TableState> { return this.states; }
  capacity(table: number): number { return this.capacities[table] ?? 0; }

  /** A table fits a party when it's free and has enough seats. */
  fits(table: number, size: number): boolean {
    return this.states[table]?.kind === "free" && this.capacity(table) >= size;
  }

  /** The snuggest free table for a party (so a pair doesn't hog a four-top), or -1. */
  bestTable(size: number): number {
    let best = -1;
    this.states.forEach((_, i) => {
      if (this.fits(i, size) && (best < 0 || this.capacity(i) < this.capacity(best))) best = i;
    });
    return best;
  }

  seat(party: number, size: number, table: number, by: Who): boolean {
    if (!this.fits(table, size)) return false;
    this.states[table] = { kind: "taken", party };
    if (by === "you") this.counts.seatedByYou += 1; else this.counts.seatedByStaff += 1;
    // Every seating hands out the next stub, so the count of seatings is the last stub given.
    this.stubs.set(party, this.counts.seatedByYou + this.counts.seatedByStaff);
    return true;
  }

  /** The party at this table finished; their plates stay until someone clears them. */
  leave(table: number, now: number): void {
    if (this.states[table]?.kind === "taken") this.states[table] = { kind: "dirty", since: now };
  }

  /** Gets up mid-meal (closing time, a rebuild): no dishes to clear. */
  release(table: number): void {
    if (this.states[table]?.kind === "taken") this.states[table] = FREE;
  }

  clear(table: number, by: Who): boolean {
    if (this.states[table]?.kind !== "dirty") return false;
    this.states[table] = FREE;
    if (by === "you") this.counts.clearedByYou += 1;
    return true;
  }

  /** The order stub a party got when it sat down, if it has sat down today. */
  stubOf(party: number): number | undefined { return this.stubs.get(party); }

  walkout(people: number): void { this.counts.walkedOut += people; }

  /** Taking an order, carrying out a plate or collecting the bill: only counts who did it. */
  record(step: "order" | "serve" | "bill", by: Who): void {
    if (by !== "you") return;
    if (step === "order") this.counts.orderedByYou += 1;
    else if (step === "serve") this.counts.servedByYou += 1;
    else this.counts.billedByYou += 1;
  }

  /** Dirty tables your staff get to on their own after `after` seconds. */
  dueForStaff(now: number, after: number): number[] {
    return this.states.flatMap((t, i) => (t.kind === "dirty" && now - t.since >= after ? [i] : []));
  }

  /** New furniture: keep what's happening at existing tables. */
  resize(capacities: ReadonlyArray<number>): void {
    this.capacities = capacities;
    this.states = capacities.map((_, i) => this.states[i] ?? FREE);
  }

  /**
   * A fresh morning: every table clean, counts and stubs back to zero. `stats` carries over the
   * tally of a day picked up after a reload, so stubs go on from the last one given.
   */
  reset(stats?: HostStats): void {
    this.states = this.capacities.map(() => FREE);
    this.stubs.clear();
    this.counts = stats ? { ...stats } : { seatedByYou: 0, seatedByStaff: 0, clearedByYou: 0, orderedByYou: 0, servedByYou: 0, billedByYou: 0, walkedOut: 0 };
  }
}
