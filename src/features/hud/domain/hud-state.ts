import type { CityId } from "@/features/game-data";
import type { InfoView } from "@/features/world";

export const TOOL_PANELS = ["branches", "expand", "menu", "research", "finance", "milestones", "news"] as const;
export type ToolPanel = (typeof TOOL_PANELS)[number];
export const isToolPanel = (v: string): v is ToolPanel => (TOOL_PANELS as ReadonlyArray<string>).includes(v);

/** Exactly one panel is open at a time, so the open panel and its subject live in one union. */
export type OpenPanel =
  | { readonly kind: "none" }
  | { readonly kind: "tool"; readonly tool: ToolPanel }
  | { readonly kind: "city"; readonly city: CityId }
  | { readonly kind: "branch"; readonly branchId: number };

export interface HudState {
  readonly open: OpenPanel;
  readonly infoView: InfoView;
}

export const selectedCity = (s: HudState): CityId | undefined => (s.open.kind === "city" ? s.open.city : undefined);
