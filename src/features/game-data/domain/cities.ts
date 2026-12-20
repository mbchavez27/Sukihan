export const ISLAND_GROUPS = ["Luzon", "Visayas", "Mindanao"] as const;
export type IslandGroup = (typeof ISLAND_GROUPS)[number];

export type CityId =
  | "mnl" | "qc" | "mkt" | "ang" | "bag" | "dag" | "lao" | "tug" | "bat" | "nag" | "leg" | "pps"
  | "ilo" | "bcd" | "ceb" | "dgt" | "tac" | "cdo" | "dvo" | "zam" | "gsc";

export interface City {
  readonly id: CityId;
  readonly name: string;
  readonly lat: number;
  readonly lon: number;
  /** Market size in thousands of residents. */
  readonly population: number;
  /** 1.0 = national average; drives price tolerance and fine-dining demand. */
  readonly wealth: number;
  readonly rentLevel: number;
  /** 0..1 share of diners locked up by rivals. */
  readonly competition: number;
  readonly group: IslandGroup;
}

// Metro Manila cities are nudged apart so they stay tappable on the map.
export const CITIES: ReadonlyArray<City> = [
  { id: "mnl", name: "Manila", lat: 14.55, lon: 120.9, population: 1850, wealth: 1.2, rentLevel: 1.6, competition: 0.8, group: "Luzon" },
  { id: "qc", name: "Quezon City", lat: 14.78, lon: 121.25, population: 2900, wealth: 1.15, rentLevel: 1.4, competition: 0.75, group: "Luzon" },
  { id: "mkt", name: "Makati", lat: 14.3, lon: 121.15, population: 630, wealth: 1.8, rentLevel: 2.2, competition: 0.85, group: "Luzon" },
  { id: "ang", name: "Angeles", lat: 15.15, lon: 120.59, population: 460, wealth: 1.0, rentLevel: 1.0, competition: 0.5, group: "Luzon" },
  { id: "bag", name: "Baguio", lat: 16.41, lon: 120.6, population: 370, wealth: 1.05, rentLevel: 1.1, competition: 0.55, group: "Luzon" },
  { id: "dag", name: "Dagupan", lat: 16.04, lon: 120.33, population: 175, wealth: 0.9, rentLevel: 0.8, competition: 0.35, group: "Luzon" },
  { id: "lao", name: "Laoag", lat: 18.2, lon: 120.59, population: 110, wealth: 0.85, rentLevel: 0.7, competition: 0.25, group: "Luzon" },
  { id: "tug", name: "Tuguegarao", lat: 17.61, lon: 121.73, population: 170, wealth: 0.85, rentLevel: 0.7, competition: 0.3, group: "Luzon" },
  { id: "bat", name: "Batangas", lat: 13.76, lon: 121.06, population: 350, wealth: 0.95, rentLevel: 0.9, competition: 0.4, group: "Luzon" },
  { id: "nag", name: "Naga", lat: 13.62, lon: 123.19, population: 210, wealth: 0.9, rentLevel: 0.8, competition: 0.35, group: "Luzon" },
  { id: "leg", name: "Legazpi", lat: 13.14, lon: 123.73, population: 210, wealth: 0.85, rentLevel: 0.8, competition: 0.35, group: "Luzon" },
  { id: "pps", name: "Puerto Princesa", lat: 9.74, lon: 118.74, population: 310, wealth: 0.95, rentLevel: 1.0, competition: 0.35, group: "Luzon" },
  { id: "ilo", name: "Iloilo", lat: 10.72, lon: 122.56, population: 460, wealth: 1.0, rentLevel: 1.0, competition: 0.5, group: "Visayas" },
  { id: "bcd", name: "Bacolod", lat: 10.68, lon: 122.95, population: 600, wealth: 1.0, rentLevel: 1.0, competition: 0.5, group: "Visayas" },
  { id: "ceb", name: "Cebu City", lat: 10.31, lon: 123.89, population: 960, wealth: 1.25, rentLevel: 1.4, competition: 0.7, group: "Visayas" },
  { id: "dgt", name: "Dumaguete", lat: 9.31, lon: 123.31, population: 135, wealth: 0.9, rentLevel: 0.8, competition: 0.3, group: "Visayas" },
  { id: "tac", name: "Tacloban", lat: 11.24, lon: 125.0, population: 250, wealth: 0.85, rentLevel: 0.8, competition: 0.35, group: "Visayas" },
  { id: "cdo", name: "Cagayan de Oro", lat: 8.48, lon: 124.65, population: 730, wealth: 1.0, rentLevel: 1.0, competition: 0.5, group: "Mindanao" },
  { id: "dvo", name: "Davao", lat: 7.07, lon: 125.61, population: 1780, wealth: 1.1, rentLevel: 1.1, competition: 0.6, group: "Mindanao" },
  { id: "zam", name: "Zamboanga", lat: 6.92, lon: 122.08, population: 980, wealth: 0.85, rentLevel: 0.8, competition: 0.45, group: "Mindanao" },
  { id: "gsc", name: "General Santos", lat: 6.11, lon: 125.17, population: 700, wealth: 0.9, rentLevel: 0.85, competition: 0.4, group: "Mindanao" },
];

const BY_ID = new Map<string, City>(CITIES.map((c) => [c.id, c]));

export function isCityId(id: string): id is CityId {
  return BY_ID.has(id);
}

export function getCity(id: CityId): City {
  const city = BY_ID.get(id);
  if (!city) throw new Error(`Unknown city id: ${id}`);
  return city;
}

/** The price an average diner in this city considers fair for a basic plate. */
export const idealPlatePrice = (city: City): number => 125 * city.wealth;

export type MarketSize = "big" | "medium" | "small";
export const marketSize = (city: City): MarketSize =>
  city.population >= 900 ? "big" : city.population >= 400 ? "medium" : "small";
