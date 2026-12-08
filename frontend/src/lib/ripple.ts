import { COUNTRIES, GRID_RLE, LAT_BOTTOM, LAT_TOP, MAP_H, MAP_W } from "../components/ripple/worldGrid";

// Ripple (phase 18): the pure parts. The pixel map, where a country sits on
// it, and the share text. Scoring happens on the server (services/ripple.py).

export const SCENE_W = 320;
export const SCENE_H = 180;
export const MAP_Y = 20; // the map's top row in the scene

let decoded: Uint16Array | null = null;
// Each map pixel: 0 = sea, k = COUNTRIES[k - 1].
export function mapGrid(): Uint16Array {
  if (decoded) return decoded;
  const grid = new Uint16Array(MAP_W * MAP_H);
  let i = 0;
  for (const run of GRID_RLE.split(",")) {
    const [v, n] = run.split(".").map((x) => parseInt(x, 36));
    grid.fill(v, i, i + n);
    i += n;
  }
  decoded = grid;
  return grid;
}

const indexOf = new Map(COUNTRIES.map(([id], k) => [id, k + 1]));

export function countryIndex(id: string | null): number {
  return id ? indexOf.get(id) ?? 0 : 0;
}

export function countryAt(x: number, y: number): string | null {
  const my = y - MAP_Y;
  if (x < 0 || x >= MAP_W || my < 0 || my >= MAP_H) return null;
  const v = mapGrid()[my * MAP_W + Math.floor(x)];
  return v ? COUNTRIES[v - 1][0] : null;
}

export function countryName(id: string | null): string | null {
  const k = countryIndex(id);
  return k ? COUNTRIES[k - 1][1] : null;
}

// Scene pixel for a latitude and longitude.
export function toScene(lat: number, lon: number): [number, number] {
  const x = Math.round(((lon + 180) / 360) * MAP_W);
  const y = MAP_Y + Math.round(((LAT_TOP - lat) / (LAT_TOP - LAT_BOTTOM)) * MAP_H);
  return [Math.min(MAP_W - 1, Math.max(0, x)), Math.min(SCENE_H - 1, Math.max(0, y))];
}

const centres = new Map<string, [number, number]>();
// A country's centre in scene pixels: the middle of its biggest block of pixels.
export function countryCentre(id: string | null): [number, number] | null {
  if (!id) return null;
  const hit = centres.get(id);
  if (hit) return hit;
  const k = countryIndex(id);
  if (!k) return null;
  const grid = mapGrid();
  let sx = 0, sy = 0, n = 0;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === k) {
      sx += i % MAP_W;
      sy += Math.floor(i / MAP_W);
      n++;
    }
  }
  if (!n) return null;
  // Snap to the country's own pixel nearest that mean (so a far-flung
  // territory never puts the centre in the sea).
  const mx = sx / n, my = sy / n;
  let best = -1, bestD = Infinity;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== k) continue;
    const d = (i % MAP_W - mx) ** 2 + (Math.floor(i / MAP_W) - my) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const out: [number, number] = [best % MAP_W, MAP_Y + Math.floor(best / MAP_W)];
  centres.set(id, out);
  return out;
}

// ---------- Share text (the plan; emojis are allowed in share text only) ----------

export function forwardMark(points: number): string {
  return points >= 100 ? "🎯" : points > 0 ? "🟡" : "⚪";
}

export function shareText(n: number, cluesShown: number, forward: number[], total: number): string {
  const clues = cluesShown === 1 ? "1 clue" : `${cluesShown} clues`;
  return `Stackly Ripple #${n}\n🔎 found in ${clues}\n${forward.map(forwardMark).join("")}   ${total}\nstackslymetrics.com`;
}

// The detective half's points for a step count (mirrors the server, for the
// live "worth" line only; the server's number is the one that counts).
export const DETECTIVE = [200, 150, 100, 60, 30];
export function detectiveWorth(cluesShown: number, wrong: number): number {
  const steps = Math.max(0, cluesShown - 1) + wrong;
  return steps < DETECTIVE.length ? DETECTIVE[steps] : 0;
}
