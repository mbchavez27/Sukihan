import { CITIES, FORMATS, getCity, type CityId, type FormatId, type IslandGroup } from "@/features/game-data";
import type { GameState } from "@/features/simulation";
import { clamp } from "@/lib/format";

export const INFO_VIEWS = ["default", "awareness", "wealth", "competition", "profit"] as const;
export type InfoView = (typeof INFO_VIEWS)[number];
export const isInfoView = (v: string): v is InfoView => (INFO_VIEWS as ReadonlyArray<string>).includes(v);

export interface CityView {
  readonly id: CityId;
  readonly formats: ReadonlyArray<FormatId>;
  readonly awareness: number;
  /** 0..1 score for the active info view; drives the marker colour. */
  readonly heat: number;
  readonly profit: number;
}

/** Everything the 3D world needs to draw, derived from game state. */
export interface WorldView {
  readonly home: CityId;
  readonly selected?: CityId;
  readonly infoView: InfoView;
  readonly cities: ReadonlyArray<CityView>;
  readonly stormGroups: ReadonlyArray<IslandGroup>;
}

function heatFor(view: InfoView, id: CityId, awareness: number, profit: number, owned: boolean): number {
  const city = getCity(id);
  switch (view) {
    case "default": return owned ? 1 : 0;
    case "awareness": return awareness;
    case "wealth": return clamp((city.wealth - 0.8) / 1.0, 0, 1);
    case "competition": return clamp(city.competition, 0, 1);
    case "profit": return owned ? clamp(0.5 + profit / 80_000, 0, 1) : 0.5;
  }
}

export function toWorldView(s: GameState, selected: CityId | undefined, infoView: InfoView): WorldView {
  const cities = CITIES.map((c): CityView => {
    const here = s.branches.filter((b) => b.city === c.id);
    const formats = here.map((b) => b.format).toSorted((a, b) => FORMATS[b].buildCost - FORMATS[a].buildCost);
    const profit = here.reduce((sum, b) => sum + (b.yesterday?.profit ?? 0), 0);
    const awareness = s.awareness[c.id] ?? 0;
    return { id: c.id, formats, awareness, profit, heat: heatFor(infoView, c.id, awareness, profit, here.length > 0) };
  });
  const stormGroups = s.modifiers.filter((m) => m.kind === "demand" && m.factor < 1 && m.group && m.untilDay >= s.day).flatMap((m) => (m.group ? [m.group] : []));
  return { home: s.home, selected, infoView, cities, stormGroups };
}

/** Structural key so the scene rebuilds buildings only when the branch mix changes. */
export const buildingsKey = (c: CityView): string => c.formats.join(",");
