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

// Real city centres, nudged a few hundred metres inland where the simplified coastline would put them at sea.
export const CITIES: ReadonlyArray<City> = [
  { id: "mnl", name: "Manila", lat: 14.599, lon: 120.994, population: 1850, wealth: 1.2, rentLevel: 1.6, competition: 0.8, group: "Luzon" },
  { id: "qc", name: "Quezon City", lat: 14.676, lon: 121.044, population: 2900, wealth: 1.15, rentLevel: 1.4, competition: 0.75, group: "Luzon" },
  { id: "mkt", name: "Makati", lat: 14.555, lon: 121.024, population: 630, wealth: 1.8, rentLevel: 2.2, competition: 0.85, group: "Luzon" },
  { id: "ang", name: "Angeles", lat: 15.145, lon: 120.588, population: 460, wealth: 1.0, rentLevel: 1.0, competition: 0.5, group: "Luzon" },
  { id: "bag", name: "Baguio", lat: 16.402, lon: 120.596, population: 370, wealth: 1.05, rentLevel: 1.1, competition: 0.55, group: "Luzon" },
  { id: "dag", name: "Dagupan", lat: 16.023, lon: 120.343, population: 175, wealth: 0.9, rentLevel: 0.8, competition: 0.35, group: "Luzon" },
  { id: "lao", name: "Laoag", lat: 18.198, lon: 120.593, population: 110, wealth: 0.85, rentLevel: 0.7, competition: 0.25, group: "Luzon" },
  { id: "tug", name: "Tuguegarao", lat: 17.613, lon: 121.729, population: 170, wealth: 0.85, rentLevel: 0.7, competition: 0.3, group: "Luzon" },
  { id: "bat", name: "Batangas", lat: 13.766, lon: 121.068, population: 350, wealth: 0.95, rentLevel: 0.9, competition: 0.4, group: "Luzon" },
  { id: "nag", name: "Naga", lat: 13.621, lon: 123.181, population: 210, wealth: 0.9, rentLevel: 0.8, competition: 0.35, group: "Luzon" },
  { id: "leg", name: "Legazpi", lat: 13.129, lon: 123.728, population: 210, wealth: 0.85, rentLevel: 0.8, competition: 0.35, group: "Luzon" },
  { id: "pps", name: "Puerto Princesa", lat: 9.719, lon: 118.675, population: 310, wealth: 0.95, rentLevel: 1.0, competition: 0.35, group: "Luzon" },
  { id: "ilo", name: "Iloilo", lat: 10.73, lon: 122.564, population: 460, wealth: 1.0, rentLevel: 1.0, competition: 0.5, group: "Visayas" },
  { id: "bcd", name: "Bacolod", lat: 10.667, lon: 122.981, population: 600, wealth: 1.0, rentLevel: 1.0, competition: 0.5, group: "Visayas" },
  { id: "ceb", name: "Cebu City", lat: 10.316, lon: 123.884, population: 960, wealth: 1.25, rentLevel: 1.4, competition: 0.7, group: "Visayas" },
  { id: "dgt", name: "Dumaguete", lat: 9.307, lon: 123.295, population: 135, wealth: 0.9, rentLevel: 0.8, competition: 0.3, group: "Visayas" },
  { id: "tac", name: "Tacloban", lat: 11.234, lon: 124.99, population: 250, wealth: 0.85, rentLevel: 0.8, competition: 0.35, group: "Visayas" },
  { id: "cdo", name: "Cagayan de Oro", lat: 8.454, lon: 124.622, population: 730, wealth: 1.0, rentLevel: 1.0, competition: 0.5, group: "Mindanao" },
  { id: "dvo", name: "Davao", lat: 7.093, lon: 125.593, population: 1780, wealth: 1.1, rentLevel: 1.1, competition: 0.6, group: "Mindanao" },
  { id: "zam", name: "Zamboanga", lat: 6.931, lon: 122.089, population: 980, wealth: 0.85, rentLevel: 0.8, competition: 0.45, group: "Mindanao" },
  { id: "gsc", name: "General Santos", lat: 6.136, lon: 125.172, population: 700, wealth: 0.9, rentLevel: 0.85, competition: 0.4, group: "Mindanao" },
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
