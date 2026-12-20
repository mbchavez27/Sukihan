/** Tiny synthesized sound effects (no audio files). Browsers only allow audio after a tap, so it starts on the first gesture. */
export type SoundName = "coin" | "buy" | "goal" | "grumble" | "drumroll" | "fanfare" | "tap" | "fail" | "bell";

type Note = { readonly f: number; readonly t: number; readonly d: number; readonly type?: OscillatorType; readonly v?: number };

const SOUNDS: Readonly<Record<SoundName, ReadonlyArray<Note>>> = {
  coin: [{ f: 1318, t: 0, d: 0.07, type: "square", v: 0.05 }, { f: 1760, t: 0.06, d: 0.12, type: "square", v: 0.05 }],
  buy: [{ f: 523, t: 0, d: 0.08, type: "triangle" }, { f: 784, t: 0.07, d: 0.14, type: "triangle" }],
  tap: [{ f: 660, t: 0, d: 0.05, type: "triangle", v: 0.06 }],
  goal: [523, 659, 784, 1047].map((f, i) => ({ f, t: i * 0.09, d: 0.18, type: "triangle" as const })),
  grumble: [{ f: 180, t: 0, d: 0.18, type: "sawtooth", v: 0.04 }, { f: 140, t: 0.12, d: 0.2, type: "sawtooth", v: 0.04 }],
  drumroll: Array.from({ length: 18 }, (_, i) => ({ f: 90 + (i % 2) * 10, t: i * 0.06, d: 0.05, type: "square" as const, v: 0.05 })),
  fanfare: [523, 659, 784, 1047, 784, 1047].map((f, i) => ({ f, t: i < 4 ? i * 0.12 : 0.5 + (i - 4) * 0.2, d: i < 4 ? 0.15 : 0.4, type: "square" as const, v: 0.06 })),
  // The kitchen bell that rings in a rush.
  bell: [{ f: 1568, t: 0, d: 0.6, type: "sine", v: 0.07 }, { f: 2349, t: 0, d: 0.45, type: "sine", v: 0.03 }, { f: 1568, t: 0.22, d: 0.6, type: "sine", v: 0.06 }],
  fail: [{ f: 392, t: 0, d: 0.2, type: "triangle" }, { f: 311, t: 0.2, d: 0.35, type: "triangle" }],
};

export class Sound {
  private ctx?: AudioContext;
  private lastCoin = 0;

  constructor(private muted: boolean) {
    const unlock = () => {
      try { this.ctx ??= new AudioContext(); void this.ctx.resume(); } catch { /* audio unavailable */ }
    };
    addEventListener("pointerdown", unlock, { once: false, passive: true });
  }

  setMuted(muted: boolean): void { this.muted = muted; }

  /** The audio context once the player has tapped (browsers block audio before that). */
  get context(): AudioContext | undefined { return this.ctx?.state === "running" ? this.ctx : undefined; }
  get isMuted(): boolean { return this.muted; }

  play(name: SoundName): void {
    const ctx = this.ctx;
    if (this.muted || !ctx || ctx.state !== "running") return;
    if (name === "coin") {
      // Busy days pay often; keep the jingle from turning into noise.
      if (ctx.currentTime - this.lastCoin < 0.12) return;
      this.lastCoin = ctx.currentTime;
    }
    for (const n of SOUNDS[name]) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = n.type ?? "sine";
      osc.frequency.value = n.f;
      const start = ctx.currentTime + n.t, v = n.v ?? 0.08;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(v, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n.d);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + n.d + 0.02);
    }
  }
}
