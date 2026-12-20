// Extracts the Philippines from Natural Earth (world-atlas, 1:10m) into a small JSON of lon/lat rings.
// Run with `npm run geo`. Output is committed so the game needs no network or big dataset at runtime.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve("world-atlas/countries-10m.json"), "utf8"));
const countries = feature(topo, topo.objects.countries);
const ph = countries.features.find((f) => f.properties.name === "Philippines");
if (!ph) throw new Error("Philippines not found in world-atlas");

const MIN_AREA = 0.0015; // square degrees; drops specks smaller than about 18 km²
const TOLERANCE = 0.008; // degrees (~900 m) for Douglas–Peucker simplification

const area = (ring) => Math.abs(ring.reduce((a, [x1, y1], i) => { const [x2, y2] = ring[(i + 1) % ring.length]; return a + x1 * y2 - x2 * y1; }, 0) / 2);

function simplify(points, tol) {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a], [bx, by] = points[b];
    let maxD = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      const d = Math.abs((by - ay) * px - (bx - ax) * py + bx * ay - by * ax) / (Math.hypot(by - ay, bx - ax) || 1);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

const polygons = ph.geometry.type === "MultiPolygon" ? ph.geometry.coordinates : [ph.geometry.coordinates];
const rings = polygons
  .map((poly) => poly[0]) // outer ring only; holes are tiny lakes handled separately
  .filter((ring) => area(ring) >= MIN_AREA)
  .map((ring) => simplify(ring.slice(0, -1), TOLERANCE).map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]))
  .filter((ring) => ring.length >= 4)
  .sort((a, b) => area(b) - area(a));

const points = rings.reduce((n, r) => n + r.length, 0);
writeFileSync("src/features/game-data/generated/philippines.json", JSON.stringify({ source: "Natural Earth 1:10m via world-atlas@2 (public domain)", rings }));
console.log(`Philippines: ${polygons.length} islands in source, kept ${rings.length} with ${points} points`);
