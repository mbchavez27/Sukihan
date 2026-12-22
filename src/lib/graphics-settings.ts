import { z } from "zod";
import { GRAPHICS_KEY } from "@/config/constants";
import { readJson, writeJson } from "./storage";

export const QUALITY_LEVELS = ["low", "medium", "high"] as const;
export type QualityLevel = (typeof QUALITY_LEVELS)[number];
/** What the player picked. Auto finds a level for the device and lowers it if the game runs slowly. */
export type QualityChoice = "auto" | QualityLevel;
export const QUALITY_CHOICES = ["auto", ...QUALITY_LEVELS] as const satisfies ReadonlyArray<QualityChoice>;

export const isQualityChoice = (v: unknown): v is QualityChoice => QUALITY_CHOICES.some((c) => c === v);

export interface GraphicsSettings {
  readonly choice: QualityChoice;
  /** The level Auto last stepped down to, so a slow device doesn't stutter again on every visit. */
  readonly autoLevel?: QualityLevel;
}

const schema = z.object({ choice: z.enum(QUALITY_CHOICES), autoLevel: z.enum(QUALITY_LEVELS).optional().catch(undefined) });

/** Parses untrusted saved JSON; anything odd means Auto. */
export function parseGraphics(raw: unknown): GraphicsSettings {
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : { choice: "auto" };
}

/** Graphics belong to the device, not the save, so a new game keeps them. */
export const loadGraphics = (): GraphicsSettings => parseGraphics(readJson(GRAPHICS_KEY));
export const saveGraphics = (g: GraphicsSettings): boolean => writeJson(GRAPHICS_KEY, g);
