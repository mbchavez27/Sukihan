import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/rng";
import {
  ALL_CITIES, bookInspector, branchRoyalty, claimTrophies, closeDay, createGame, findItem, franchiseStatus, openFranchise, parseSave,
  planDay, spoonCheck, topProblem, trainFranchisees, type GameState,
} from "@/features/restaurant";
import { playBot } from "./playthrough";

/** A fully kitted-out big restaurant that should satisfy the first two spoons. */
function topRestaurant(): GameState {
  const s = createGame("T");
  Object.assign(s, {
    stage: 3, tables: 12, stoves: 6, gearLevel: 3, servers: 11, cleaners: 6, headChef: true, sommelier: true, premiumIngredients: true,
    fame: 120, rating: 4.8, cleanliness: 1, goalsDone: ["restaurant"],
    dishes: ["adobo", "silog", "pancit", "lumpia", "sinigang", "halohalo", "inasal", "sisig", "lechon", "karekare", "bulalo", "belly"],
    decor: ["plants", "parol", "signboard", "lights", "mural", "aircon", "aquarium", "chandelier"],
  });
  return s;
}

describe("Golden Spoons", () => {
  it("lists what's missing in plain words for a small place", () => {
    const s = createGame("T");
    closeDay(s, planDay(s, seededRng(1)));
    const check = spoonCheck(s);
    expect(check.spoon).toBe(1);
    expect(check.ready).toBe(false);
    expect(check.missing[0]).toBe("Move into a Restaurant");
  });

  it("won't book the inspector until everything is ready", () => {
    const s = createGame("T");
    expect(bookInspector(s).ok).toBe(false);
    expect(s.inspector.status).toBe("idle");
  });

  it("awards a spoon when the inspector's day goes well", () => {
    const s = topRestaurant();
    const rng = seededRng(2);
    closeDay(s, planDay(s, rng));
    expect(topProblem(s, s.history.at(-1))?.id).toBe("inspector-ready");
    expect(bookInspector(s).ok).toBe(true);
    const day = planDay(s, rng);
    expect(day.inspection).toEqual({ spoon: 1, passed: true });
    closeDay(s, day);
    expect(s.spoons).toBe(1);
    expect(s.inspector.status).toBe("idle");
  });

  it("sends the inspector home unimpressed when the place got dirty, and makes you wait", () => {
    const s = topRestaurant();
    const rng = seededRng(3);
    closeDay(s, planDay(s, rng));
    bookInspector(s);
    Object.assign(s, { cleaners: 0, cleanliness: 0, rating: 3 });
    const day = planDay(s, rng);
    expect(day.inspection?.passed).toBe(false);
    closeDay(s, day);
    expect(s.spoons).toBe(0);
    expect(bookInspector(s).ok).toBe(false);
  });

  it("only shows the signature steak after the first spoon, and sells it after the second", () => {
    const s = topRestaurant();
    expect(findItem(s, "dish:steak")).toBeUndefined();
    s.spoons = 1;
    expect(findItem(s, "dish:steak")?.status).toBe("locked");
    s.spoons = 2;
    expect(findItem(s, "dish:steak")?.status).toBe("available");
  });
});

describe("Franchise", () => {
  it("stays locked until you move into a Restaurant", () => {
    expect(franchiseStatus(createGame("T"), "qc")).toBe("locked");
  });

  it("opens Luzon first, then Visayas after 4 branches", () => {
    const s = topRestaurant();
    s.cash = 10_000_000;
    expect(franchiseStatus(s, "ceb")).toBe("region-locked");
    for (const c of ["qc", "mnl", "mkt", "ang"] as const) expect(openFranchise(s, c).ok).toBe(true);
    expect(franchiseStatus(s, "ceb")).toBe("available");
    expect(openFranchise(s, "qc").ok).toBe(false);
  });

  it("pays royalties every day, more when branches are happier", () => {
    const s = topRestaurant();
    s.cash = 1_000_000;
    openFranchise(s, "qc");
    const happy = branchRoyalty(s, "qc");
    s.brandHappiness = 2;
    expect(branchRoyalty(s, "qc")).toBeLessThan(happy);
    const day = planDay(s, seededRng(4));
    expect(day.royalties).toBeGreaterThan(0);
    expect(day.profit).toBe(day.revenue + day.royalties - day.ingredients - day.wages - day.rent);
  });

  it("dips brand happiness on each opening, and training lifts it", () => {
    const s = topRestaurant();
    s.cash = 10_000_000;
    openFranchise(s, "qc");
    const after = s.brandHappiness;
    expect(after).toBeLessThan(s.rating);
    trainFranchisees(s);
    expect(s.brandHappiness).toBeGreaterThan(after);
  });

  it("flags slipping branches and points at the map", () => {
    const s = topRestaurant();
    s.cash = 10_000_000;
    openFranchise(s, "qc");
    s.brandHappiness = 2.5;
    closeDay(s, planDay(s, seededRng(5)));
    expect(topProblem(s, s.history.at(-1))?.fix).toEqual({ kind: "map" });
  });
});

describe("trophies", () => {
  it("celebrates each trophy once, and both tracks unlock the top title", () => {
    const s = createGame("T");
    s.spoons = 3;
    expect(claimTrophies(s, ALL_CITIES).map((t) => t.id)).toEqual(["golden-spoons"]);
    expect(claimTrophies(s, ALL_CITIES)).toHaveLength(0);
    s.franchises = Array.from({ length: ALL_CITIES }, (_, i) => ({ city: "qc" as const, openedDay: i }));
    expect(claimTrophies(s, ALL_CITIES).map((t) => t.id)).toEqual(["national-chain", "pambansang-sukihan"]);
  });
});

describe("saves", () => {
  it("upgrades an Act 1 (v3) save with the new tracks switched off", () => {
    const { version: _v, premiumIngredients: _p, sommelier: _s, spoons: _sp, inspector: _i, franchises: _f, brandHappiness: _b, trainingLevel: _t, trophies: _tr, muted: _m, ...v3 } = createGame("Old");
    const loaded = parseSave({ ...v3, version: 3 });
    expect(loaded?.version).toBe(4);
    expect(loaded?.spoons).toBe(0);
    expect(loaded?.franchises).toEqual([]);
  });
});

describe("full game balance", () => {
  it("lets a sensible player win both tracks in under 330 days", () => {
    for (const seed of [1, 7]) {
      const run = playBot(330, seed);
      expect(run.spoonDays, `seed ${seed}`).toHaveLength(3);
      expect(run.allCitiesDay, `seed ${seed}`).toBeDefined();
      expect(run.lowestCash).toBeGreaterThan(-5000);
    }
  });
});

it("carries the old capstone trophy over to its Sukihan name", () => {
  const old = { ...createGame("T"), trophies: ["golden-spoons", "pambansang-kainan"] };
  expect(parseSave(old)?.trophies).toEqual(["golden-spoons", "pambansang-sukihan"]);
});
