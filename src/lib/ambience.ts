import type { Sound } from "./sound";

/** What the street and the restaurant sound like right now. */
export interface AmbienceState {
  /** The restaurant is on screen and open (quieter on the map or when closed). */
  readonly open: boolean;
  /** 0 (empty) to 1 (packed). */
  readonly busy: number;
  /** 0 at 10 AM, 1 at 10 PM. */
  readonly progress: number;
  readonly rain: boolean;
}

/**
 * The city around your kainan, synthesized from noise: traffic rumble, the murmur of diners, the kitchen's sizzle,
 * rain in a typhoon, plus little events: jeepney horns, a tricycle putt-putting by, morning birds, evening crickets,
 * a pan clanging. Nothing to download; it starts after the first tap like the other sounds.
 */
export class Ambience {
  private ctx?: AudioContext;
  private master?: GainNode;
  private layers?: { traffic: GainNode; crowd: GainNode; sizzle: GainNode; rain: GainNode };
  private nextEvent = 0;
  private lastJitter = 0;

  constructor(private readonly sound: Sound) {}

  update(state: AmbienceState): void {
    const ctx = this.sound.context;
    if (!ctx) return;
    if (!this.layers || this.ctx !== ctx) this.build(ctx);
    const l = this.layers, master = this.master;
    if (!l || !master) return;
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(this.sound.isMuted ? 0 : state.open ? 1 : 0.35, now, 0.4);
    const evening = Math.max(0, state.progress - 0.65) / 0.35;
    l.traffic.gain.setTargetAtTime(0.05 - evening * 0.02, now, 1);
    l.rain.gain.setTargetAtTime(state.rain ? 0.06 : 0, now, 1);
    // The murmur wobbles like real chatter, louder when the place is full.
    if (now - this.lastJitter > 0.25) {
      this.lastJitter = now;
      l.crowd.gain.setTargetAtTime((0.006 + state.busy * 0.05) * (0.7 + Math.random() * 0.6), now, 0.15);
      l.sizzle.gain.setTargetAtTime(state.open ? (0.003 + state.busy * 0.012) * (0.6 + Math.random() * 0.8) : 0, now, 0.1);
    }
    if (now >= this.nextEvent && !this.sound.isMuted) {
      this.nextEvent = now + 2.5 + Math.random() * 5;
      this.randomEvent(ctx, state);
    }
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.master = master;
    // Two seconds of white noise, looped, feeds every layer through a different filter.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const layer = (type: BiquadFilterType, freq: number, q = 0.7): GainNode => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = Math.random();
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(master);
      src.start(0, Math.random() * 1.5);
      return gain;
    };
    this.layers = { traffic: layer("lowpass", 220), crowd: layer("bandpass", 650, 0.9), sizzle: layer("highpass", 5200), rain: layer("lowpass", 2600) };
  }

  private randomEvent(ctx: AudioContext, s: AmbienceState): void {
    const r = Math.random();
    if (r < 0.28) this.horn(ctx);
    else if (r < 0.48) this.tricycle(ctx);
    else if (r < 0.7 && s.progress < 0.35) this.birds(ctx);
    else if (r < 0.7 && s.progress > 0.72) this.crickets(ctx);
    else if (r < 0.88 && s.open && s.busy > 0.1) this.clank(ctx);
  }

  private tone(ctx: AudioContext, f: number, at: number, dur: number, type: OscillatorType, v: number, f2?: number): void {
    const master = this.master;
    if (!master) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, at);
    if (f2) osc.frequency.exponentialRampToValueAtTime(f2, at + dur);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  /** A jeepney's two-note "beep-beep" down the road. */
  private horn(ctx: AudioContext): void {
    const t = ctx.currentTime, v = 0.012 + Math.random() * 0.01;
    for (const [k, dt] of [[0, 0], [1, 0.2]] as const) {
      this.tone(ctx, 415 + k * 0, t + dt, 0.14, "square", v);
      this.tone(ctx, 523, t + dt, 0.14, "square", v * 0.7);
    }
  }

  /** A tricycle putt-putting past, getting louder then fading. */
  private tricycle(ctx: AudioContext): void {
    const t = ctx.currentTime;
    for (let i = 0; i < 26; i++) {
      const swell = Math.sin((i / 25) * Math.PI);
      this.tone(ctx, 70 + Math.random() * 12, t + i * 0.075, 0.06, "square", 0.004 + swell * 0.012);
    }
  }

  private birds(ctx: AudioContext): void {
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) this.tone(ctx, 2600 + Math.random() * 900, t + i * 0.14, 0.09, "sine", 0.008, 3600 + Math.random() * 900);
  }

  private crickets(ctx: AudioContext): void {
    const t = ctx.currentTime;
    for (let i = 0; i < 10; i++) this.tone(ctx, 4600, t + i * 0.05 + (i > 4 ? 0.3 : 0), 0.03, "sine", 0.005);
  }

  /** A pan or ladle knocking in the kitchen. */
  private clank(ctx: AudioContext): void {
    const t = ctx.currentTime;
    this.tone(ctx, 1180, t, 0.25, "triangle", 0.01);
    this.tone(ctx, 1790, t, 0.18, "triangle", 0.006);
  }
}
