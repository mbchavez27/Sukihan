import type { QualityLevel } from "@/lib/graphics-settings";

export interface QualitySpec {
  /** Highest device pixel ratio the 3D scene renders at. */
  readonly pixelRatio: number;
  readonly shadowSize: number;
  /** Shadows are redrawn every this many frames. */
  readonly shadowEvery: number;
  /** Segments in a rounded box corner; 0 keeps sharp boxes. */
  readonly corner: 0 | 1 | 2;
  /** Multiplies the segment count of round shapes. */
  readonly roundness: number;
  /** Small parts: buttons, cutlery, trims, grain. */
  readonly extras: boolean;
  /** Metal reflects a soft studio light. */
  readonly reflections: boolean;
}

export const QUALITY: Readonly<Record<QualityLevel, QualitySpec>> = {
  low: { pixelRatio: 1, shadowSize: 512, shadowEvery: 4, corner: 0, roundness: 0.6, extras: false, reflections: false },
  medium: { pixelRatio: 1.5, shadowSize: 1024, shadowEvery: 2, corner: 1, roundness: 1, extras: true, reflections: true },
  high: { pixelRatio: 2, shadowSize: 2048, shadowEvery: 1, corner: 2, roundness: 1.8, extras: true, reflections: true },
};

export interface DeviceInfo {
  /** Main input is a finger: phones and tablets. */
  readonly touch: boolean;
  readonly cores?: number;
  /** GB, reported by some browsers only. */
  readonly memory?: number;
  /** What draws the 3D, as the browser names it. */
  readonly gpu?: string;
}

/** Names of renderers that draw on the processor because there is no usable graphics card. */
const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** Where Auto starts. Phones never start on High; weak devices start on Low. */
export function startingLevel({ touch, cores = 4, memory = 4, gpu = "" }: DeviceInfo): QualityLevel {
  if (SOFTWARE_GPU.test(gpu) || cores <= 2 || memory <= 2) return "low";
  if (touch || cores < 8) return "medium";
  return "high";
}

const LOWER: Readonly<Record<QualityLevel, QualityLevel | undefined>> = { high: "medium", medium: "low", low: undefined };
const SLOW_FPS = 40;
const WINDOW_MS = 4000;
const WARM_UP_MS = 2500;
/** One frame this long is a hidden tab or a sleeping laptop. Several in a row are a game that can barely draw. */
const GAP_MS = 1000;
const STUCK_FRAMES = 3;

/** Watches frame times and steps the quality down when the game stays slow. It never steps up, so the look can't flicker. */
export class AutoQuality {
  private warmUp = WARM_UP_MS;
  private elapsed = 0;
  private frames = 0;
  private longInARow = 0;

  constructor(private current: QualityLevel) {}

  get level(): QualityLevel { return this.current; }

  /** Adds one frame. Returns the new level when it just stepped down. */
  sample(frameMs: number): QualityLevel | undefined {
    if (!(frameMs > 0)) return undefined;
    if (frameMs >= GAP_MS) {
      this.restart();
      return ++this.longInARow >= STUCK_FRAMES ? this.stepDown() : undefined;
    }
    this.longInARow = 0;
    if (this.warmUp > 0) { this.warmUp -= frameMs; return undefined; }
    this.elapsed += frameMs;
    this.frames++;
    if (this.elapsed < WINDOW_MS) return undefined;
    const fps = (this.frames * 1000) / this.elapsed;
    this.elapsed = this.frames = 0;
    return fps < SLOW_FPS ? this.stepDown() : undefined;
  }

  private stepDown(): QualityLevel | undefined {
    const lower = LOWER[this.current];
    if (!lower) return undefined;
    this.current = lower;
    this.longInARow = 0;
    this.restart();
    return lower;
  }

  private restart(): void {
    this.warmUp = WARM_UP_MS;
    this.elapsed = this.frames = 0;
  }
}
