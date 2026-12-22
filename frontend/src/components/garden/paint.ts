// The garden behind the site (phase 24): one pixel garden, lit by day or by
// night. Drawn small (a few CSS pixels per garden pixel) and scaled up with
// crisp edges. The parts that never move (hills, the studded lawn, the path,
// the fence, the trees, the lamp posts) are baked once per size, in a day
// and a night colouring of the same shapes; each frame draws the sky, the
// sun or moon, the clouds, the two baked layers mixed by p, shadows from
// the sun or moon, swaying flowers, the lamps' light and a few fireflies.
// Original art, made in code for Stackly.
import { bodies, dusk, type Daylight } from "../../lib/daylight";

type RGB = [number, number, number];
const rgb = (h: number): RGB => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, a = 1) => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`);
const mixHex = (a: number, b: number, t: number) => mixRGB(rgb(a), rgb(b), t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

interface Palette {
  hillFar: number; hillFarHi: number; hillNear: number; hillNearHi: number;
  lawn: number; lawn2: number; seam: number; stud: number; studLo: number;
  path: number; pathLo: number; fence: number; fenceLo: number;
  trunk: number; leaf: number; leafHi: number; leafLo: number;
  post: number; stem: number;
}
// Same shapes, two lights: warm green by day; blue-tinted, moonlit by night (never black).
const DAY: Palette = {
  hillFar: 0x93c493, hillFarHi: 0xaad6a5, hillNear: 0x62a85a, hillNearHi: 0x7dc26e,
  lawn: 0x6dbd4e, lawn2: 0x64b347, seam: 0x4e993a, stud: 0x93d873, studLo: 0x4b8c36,
  path: 0xe4ddca, pathLo: 0xb7ad95, fence: 0xf4eddb, fenceLo: 0xc6bba0,
  trunk: 0x7b5436, leaf: 0x3f9046, leafHi: 0x5cb058, leafLo: 0x2d7136,
  post: 0x4b505e, stem: 0x3c8a3a,
};
const NIGHT: Palette = {
  hillFar: 0x26406a, hillFarHi: 0x34558a, hillNear: 0x1d3c5a, hillNearHi: 0x2b5478,
  lawn: 0x24554f, lawn2: 0x214e4b, seam: 0x183d3e, stud: 0x3f8379, studLo: 0x163737,
  path: 0x76809f, pathLo: 0x4e5677, fence: 0x8f98b8, fenceLo: 0x5f6788,
  trunk: 0x3d3346, leaf: 0x1e4d4d, leafHi: 0x2f6a66, leafLo: 0x15393c,
  post: 0x2b3042, stem: 0x235a4c,
};
const SKY_DAY: [number, number, number] = [0x3d8de0, 0x78b8ef, 0xbde3f8];
const SKY_NIGHT: [number, number, number] = [0x0b1534, 0x18245e, 0x333a7d];
const SKY_DUSK: [number, number, number] = [0x4d4c95, 0xd9759a, 0xf7a862];

// A fixed pseudo-random sequence, so the garden is the same every visit.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface Layout {
  W: number;
  H: number;
  full: boolean;
  horizon: number;
  s: number; // object scale
  rows: [number, number][]; // lawn rows: y, height
  trees: { x: number; y: number; h: number; w: number }[];
  bush: { x: number; y: number; w: number; h: number } | null;
  lamps: { x: number; y: number; h: number }[];
  fence: [number, number][]; // x ranges
  stones: { x: number; y: number; w: number; h: number }[];
  flowers: { x: number; y: number; c: number; stem: number; ph: number; per: number }[];
  clouds: { x: number; y: number; w: number; bumps: [number, number, number][]; speed: number }[];
  stars: { x: number; y: number; big: boolean; tw: number }[];
  flies: { x: number; y: number; rx: number; ry: number; ph: number }[];
  hillFar: number[];
  hillNear: number[];
}

export function layout(W: number, H: number, full: boolean): Layout {
  const r = rng(24);
  // On a tall screen the scene is the top half (the panel is below it), so the lawn starts higher.
  const horizon = Math.round(H * (full ? (W > H ? 0.62 : 0.4) : 0.86));
  const lawnH = H - horizon;
  const s = full ? Math.max(0.7, Math.min(1.4, Math.min(W, H * 1.6) / 300)) : 0.6;
  // Lawn rows grow taller towards you, so the studded tiles read as a ground plane.
  const rows: [number, number][] = [];
  let y = horizon;
  let h = 2;
  const hMax = full ? Math.max(5, Math.round(lawnH / 9)) : 4;
  while (y < H) {
    const hh = Math.max(2, Math.round(h));
    rows.push([y, hh]);
    y += hh;
    h = Math.min(hMax, h + (hMax - 2) / 9);
  }
  const at = (fx: number, fy: number) => [Math.round(W * fx), Math.round(horizon + lawnH * fy)] as const;
  const trees = full
    ? [
        { x: Math.round(W * 0.07), y: horizon + Math.round(lawnH * 0.12), h: Math.round(30 * s), w: Math.round(22 * s) },
        { x: Math.round(W * 0.93), y: horizon + Math.round(lawnH * 0.08), h: Math.round(24 * s), w: Math.round(18 * s) },
      ]
    : [
        { x: Math.round(W * 0.05), y: horizon + 2, h: Math.round(30 * s), w: Math.round(22 * s) },
        { x: Math.round(W * 0.95), y: horizon + 1, h: Math.round(24 * s), w: Math.round(18 * s) },
      ];
  const [bx, by] = at(0.8, full ? 0.2 : 0.3);
  const bush = { x: bx, y: by, w: Math.round(14 * s), h: Math.round(8 * s) };
  const lamps = full
    ? [
        { x: Math.round(W * 0.19), y: horizon + Math.round(lawnH * 0.36), h: Math.round(16 * s) },
        { x: Math.round(W * 0.86), y: horizon + Math.round(lawnH * 0.5), h: Math.round(18 * s) },
      ]
    : [{ x: Math.round(W * 0.14), y: horizon + Math.round(lawnH * 0.4), h: Math.round(12 * s) }];
  const fence: [number, number][] = [
    [0, Math.round(W * 0.2)],
    [Math.round(W * 0.78), W],
  ];
  // Stepping stones: from the bottom left, curving away to the left.
  const stones: Layout["stones"] = [];
  if (full) {
    for (let i = 0; i < 7; i++) {
      const k = i / 6;
      const sy = Math.round(H - lawnH * (0.06 + 0.82 * k));
      const row = rows.find(([ry, rh]) => sy >= ry && sy < ry + rh) ?? rows[rows.length - 1];
      const rh = row[1];
      stones.push({ x: Math.round(W * (0.31 - 0.08 * Math.sin(k * 2.2))), y: sy, w: Math.max(3, Math.round(rh * 2.4)), h: Math.max(2, Math.round(rh * 1.1)) });
    }
  }
  const flowers: Layout["flowers"] = [];
  const COLS = [0xe55a4f, 0xf2c14e, 0xf7f3ea, 0xe98bb5, 0x9a7be0];
  const patch = (fx: number, fy: number, n: number, spread: number) => {
    const [px, py] = at(fx, fy);
    for (let i = 0; i < n; i++) {
      flowers.push({
        x: Math.round(px + (r() - 0.5) * spread * s),
        y: Math.round(py + (r() - 0.5) * spread * 0.4 * s),
        c: COLS[Math.floor(r() * COLS.length)],
        stem: Math.max(2, Math.round((2 + r() * 2) * s)),
        ph: r() * Math.PI * 2,
        per: 5 + r() * 3,
      });
    }
  };
  if (full) {
    patch(0.1, 0.78, 9, 26);
    patch(0.9, 0.72, 8, 22);
    patch(0.68, 0.14, 5, 14);
  } else {
    patch(0.22, 0.55, 5, 16);
    patch(0.88, 0.6, 5, 16);
  }
  // Clouds: block clouds at a few heights, drifting slowly to the right.
  const clouds: Layout["clouds"] = [];
  const nC = full ? 5 : 4;
  for (let i = 0; i < nC; i++) {
    const w = Math.round((28 + r() * 26) * s);
    const bumps: [number, number, number][] = [];
    const nb = 2 + Math.floor(r() * 2);
    for (let j = 0; j < nb; j++) bumps.push([Math.round(w * (0.12 + (j / nb) * 0.6 + r() * 0.08)), Math.round(w * (0.22 + r() * 0.16)), Math.round((4 + r() * 5) * s)]);
    clouds.push({ x: r() * W, y: Math.round(horizon * (0.12 + r() * 0.5)), w, bumps, speed: (full ? 0.55 : 0.3) * (0.7 + r() * 0.6) });
  }
  const stars: Layout["stars"] = [];
  const nS = Math.round((W * horizon) / 260);
  for (let i = 0; i < nS; i++) stars.push({ x: Math.floor(r() * W), y: Math.floor(r() * horizon * 0.85), big: r() < 0.08, tw: r() < 0.14 ? r() * Math.PI * 2 : -1 });
  const flies: Layout["flies"] = [];
  const nF = full ? 6 : 3;
  for (let i = 0; i < nF; i++) {
    const side = i % 2 ? 0.75 + r() * 0.2 : 0.05 + r() * 0.2;
    flies.push({ x: W * side, y: horizon + lawnH * (0.1 + r() * 0.5), rx: 6 + r() * 10, ry: 3 + r() * 5, ph: r() * Math.PI * 2 });
  }
  // Low hills: two layers, the near one greener; a gentle line, never busy.
  const hillFar: number[] = [];
  const hillNear: number[] = [];
  const aF = Math.max(6, Math.round(horizon * (full ? 0.13 : 0.08)));
  const aN = Math.max(4, Math.round(horizon * (full ? 0.07 : 0.05)));
  for (let x = 0; x < W; x++) {
    const u = x / W;
    hillFar.push(Math.round(horizon - aF * (0.55 + 0.3 * Math.sin(u * 5.1 + 0.8) + 0.15 * Math.sin(u * 11.3 + 2.1))));
    hillNear.push(Math.round(horizon - aN * (0.5 + 0.35 * Math.sin(u * 7.3 + 3.9) + 0.15 * Math.sin(u * 15.7))));
  }
  return { W, H, full, horizon, s, rows, trees, bush, lamps, fence, stones, flowers, clouds, stars, flies, hillFar, hillNear };
}

function canvas(W: number, H: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  return [c, c.getContext("2d")!];
}

function disc(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  for (let y = -r; y <= r; y++) {
    const w = Math.round(Math.sqrt(Math.max(0, r * r - y * y)));
    g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}

/** The ground: hills, the studded lawn and the path. */
export function bakeGround(L: Layout, pal: Palette): HTMLCanvasElement {
  const [c, g] = canvas(L.W, L.H);
  const col = (h: number) => css(rgb(h));
  // Far hills, then near hills, each with a lit rim.
  for (let x = 0; x < L.W; x++) {
    g.fillStyle = col(pal.hillFar);
    g.fillRect(x, L.hillFar[x], 1, L.horizon - L.hillFar[x] + 1);
    g.fillStyle = col(pal.hillFarHi);
    g.fillRect(x, L.hillFar[x], 1, 1);
    g.fillStyle = col(pal.hillNear);
    g.fillRect(x, L.hillNear[x], 1, L.horizon - L.hillNear[x] + 1);
    g.fillStyle = col(pal.hillNearHi);
    g.fillRect(x, L.hillNear[x], 1, 1);
  }
  // The lawn: studded tiles, offset like bricks, with thin seams.
  const r = rng(7);
  L.rows.forEach(([y, h], i) => {
    const tw = Math.max(3, Math.round(h * 1.9));
    const off = i % 2 ? Math.round(tw / 2) : 0;
    for (let x = -off, j = 0; x < L.W; x += tw, j++) {
      const base = (i + j) % 2 ? pal.lawn : pal.lawn2;
      const v = (r() - 0.5) * 0.06;
      g.fillStyle = css(mixRGB(rgb(base), v > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(v)));
      g.fillRect(x, y, tw, h);
      if (h >= 3) {
        g.fillStyle = col(pal.seam);
        g.fillRect(x, y, 1, h);
        g.fillRect(x, y + h - 1, tw, 1);
      }
      // The stud: a lit top and a shaded foot, bigger nearer to you.
      const sw = h >= 7 ? 3 : h >= 4 ? 2 : 1;
      const sx = x + Math.floor(tw / 2) - Math.floor(sw / 2);
      const sy = y + Math.max(0, Math.floor(h / 2) - 1);
      g.fillStyle = col(pal.stud);
      g.fillRect(sx, sy, sw, h >= 6 ? 2 : 1);
      if (h >= 4) {
        g.fillStyle = col(pal.studLo);
        g.fillRect(sx, sy + (h >= 6 ? 2 : 1), sw, 1);
      }
    }
  });
  // Stepping stones, each with its own stud.
  for (const st of L.stones) {
    g.fillStyle = col(pal.pathLo);
    g.fillRect(st.x - Math.floor(st.w / 2), st.y + 1, st.w, st.h);
    g.fillStyle = col(pal.path);
    g.fillRect(st.x - Math.floor(st.w / 2), st.y, st.w, st.h);
    g.fillStyle = css(mixRGB(rgb(pal.path), [255, 255, 255], 0.35));
    g.fillRect(st.x - 1, st.y + Math.floor(st.h / 3), Math.max(1, Math.round(st.w / 5)), 1);
  }
  return c;
}

/** Things standing on the lawn: the fence, the trees, the bush, the lamp posts. */
export function bakeObjects(L: Layout, pal: Palette): HTMLCanvasElement {
  const [c, g] = canvas(L.W, L.H);
  const col = (h: number) => css(rgb(h));
  // A low fence behind the lawn, at both sides, leaving the middle open.
  const fy = L.horizon + 1;
  const ph = Math.max(3, Math.round(6 * L.s));
  for (const [a, b] of L.fence) {
    g.fillStyle = col(pal.fenceLo);
    g.fillRect(a, fy - Math.round(ph * 0.4), b - a, 1);
    g.fillStyle = col(pal.fence);
    g.fillRect(a, fy - Math.round(ph * 0.75), b - a, 1);
    for (let x = a + 1; x < b; x += Math.max(3, Math.round(5 * L.s))) {
      g.fillStyle = col(pal.fence);
      g.fillRect(x, fy - ph, 2, ph);
      g.fillStyle = col(pal.fenceLo);
      g.fillRect(x + 1, fy - ph + 1, 1, ph - 1);
      g.fillStyle = css(mixRGB(rgb(pal.fence), [255, 255, 255], 0.5));
      g.fillRect(x, fy - ph - 1, 2, 1); // a stud on each post
    }
  }
  // Trees: a trunk and a stepped canopy with studs along each step.
  for (const t of L.trees) {
    const tw = Math.max(2, Math.round(t.w * 0.16));
    const th = Math.round(t.h * 0.4);
    g.fillStyle = col(pal.trunk);
    g.fillRect(t.x - Math.floor(tw / 2), t.y - th, tw, th);
    const tiers = [
      [1, 0.34],
      [0.78, 0.3],
      [0.5, 0.28],
    ];
    let top = t.y - th;
    tiers.forEach(([wf, hf], i) => {
      const w = Math.round(t.w * wf);
      const h = Math.max(3, Math.round(t.h * hf));
      const x0 = t.x - Math.floor(w / 2);
      const y0 = top - h + (i ? Math.round(h * 0.25) : 0);
      g.fillStyle = col(pal.leafLo);
      g.fillRect(x0, y0 + 1, w, h);
      g.fillStyle = col(pal.leaf);
      g.fillRect(x0, y0, w, h - 1);
      g.fillStyle = col(pal.leafHi);
      g.fillRect(x0, y0, w, 1);
      for (let x = x0 + 1; x < x0 + w - 1; x += 3) g.fillRect(x, y0 - 1, 2, 1);
      top = y0;
    });
  }
  if (L.bush) {
    const b = L.bush;
    const x0 = b.x - Math.floor(b.w / 2);
    g.fillStyle = col(pal.leafLo);
    g.fillRect(x0, b.y - b.h + 1, b.w, b.h);
    g.fillStyle = col(pal.leaf);
    g.fillRect(x0 + 1, b.y - b.h, b.w - 2, b.h - 1);
    g.fillStyle = col(pal.leafHi);
    for (let x = x0 + 2; x < x0 + b.w - 2; x += 3) g.fillRect(x, b.y - b.h - 1, 2, 1);
  }
  for (const l of L.lamps) {
    g.fillStyle = col(pal.post);
    g.fillRect(l.x, l.y - l.h, 1, l.h);
    g.fillRect(l.x - 1, l.y - 1, 3, 1);
    g.fillRect(l.x - 1, l.y - l.h - 1, 3, 1);
  }
  return c;
}

export interface Baked {
  ground: [HTMLCanvasElement, HTMLCanvasElement]; // day, night
  objects: [HTMLCanvasElement, HTMLCanvasElement];
}

export function bake(L: Layout): Baked {
  return { ground: [bakeGround(L, DAY), bakeGround(L, NIGHT)], objects: [bakeObjects(L, DAY), bakeObjects(L, NIGHT)] };
}

/** One frame. t in seconds; detail 2 = everything, 1 = no fireflies, twinkle or sway. */
export function drawFrame(g: CanvasRenderingContext2D, L: Layout, B: Baked, d: Daylight, t: number, detail: number) {
  const { W, H, horizon } = L;
  const p = d.p;
  const du = dusk(p);
  // 1. The sky, in stepped bands: blue by day, navy to indigo by night, orange and pink between.
  const bands = 10;
  const skyBottom = horizon;
  for (let i = 0; i < bands; i++) {
    const k = i / (bands - 1);
    const y0 = Math.round((skyBottom * i) / bands);
    const y1 = Math.round((skyBottom * (i + 1)) / bands);
    const pick = (s: [number, number, number]) => (k < 0.5 ? mixHex(s[0], s[1], k * 2) : mixHex(s[1], s[2], (k - 0.5) * 2));
    let c = mixRGB(pick(SKY_DAY), pick(SKY_NIGHT), p);
    c = mixRGB(c, pick(SKY_DUSK), du * (0.35 + 0.65 * k));
    g.fillStyle = css(c);
    g.fillRect(0, y0, W, y1 - y0 + 1);
  }
  // 2. Stars, as the sky darkens; a few twinkle slowly.
  const starA = clamp01((p - 0.55) / 0.35);
  if (starA > 0) {
    for (const s of L.stars) {
      let a = starA * (s.big ? 1 : 0.7);
      if (s.tw >= 0 && detail >= 2) a *= 0.55 + 0.45 * Math.sin(t * 1.1 + s.tw);
      g.fillStyle = `rgba(240,244,255,${a.toFixed(3)})`;
      g.fillRect(s.x, s.y, 1, 1);
      if (s.big) {
        g.fillStyle = `rgba(240,244,255,${(a * 0.45).toFixed(3)})`;
        g.fillRect(s.x - 1, s.y, 3, 1);
        g.fillRect(s.x, s.y - 1, 1, 3);
      }
    }
  }
  // 3. The sun and the moon, behind the hills when they set.
  const { sun, moon } = bodies(d);
  const R = Math.max(4, Math.round(Math.min(W, H * 1.4) * 0.036));
  // The arc runs from a sky top below the top bar (and the HUD on tall screens) to the horizon.
  const skyTop = H * (H > W ? 0.185 : 0.2);
  const arcY = (v: number) => skyTop + ((v - 0.16) / 0.84) * (horizon - skyTop);
  const sx = sun[0] * W, sy = arcY(sun[1]);
  if (sun[1] < 1.3) {
    const breathe = Math.sin(t * 0.6) * (detail >= 2 ? 1 : 0);
    g.fillStyle = `rgba(255,214,120,${(0.1 + 0.08 * du).toFixed(3)})`;
    disc(g, sx, sy, R + 7 + breathe);
    g.fillStyle = "rgba(255,224,140,0.18)";
    disc(g, sx, sy, R + 3 + breathe * 0.5);
    g.fillStyle = css(mixHex(0xffd45a, 0xff9a4a, du * 0.8));
    disc(g, sx, sy, R);
    g.fillStyle = css(mixHex(0xfff2b0, 0xffc58a, du));
    g.fillRect(Math.round(sx - R * 0.5), Math.round(sy - R * 0.55), Math.max(1, Math.round(R * 0.45)), Math.max(1, Math.round(R * 0.3)));
  }
  const mx = moon[0] * W, my = arcY(moon[1]);
  if (moon[1] < 1.3) {
    const glow = 0.1 + 0.05 * Math.sin(t * 0.5) * (detail >= 2 ? 1 : 0);
    g.fillStyle = `rgba(190,205,255,${glow.toFixed(3)})`;
    disc(g, mx, my, R + 6);
    g.fillStyle = "#ece9dc";
    disc(g, mx, my, R);
    g.fillStyle = "#cfcabb";
    disc(g, mx + R * 0.3, my - R * 0.25, Math.max(1, Math.round(R * 0.22)));
    disc(g, mx - R * 0.35, my + R * 0.3, Math.max(1, Math.round(R * 0.16)));
    disc(g, mx + R * 0.1, my + R * 0.45, Math.max(1, Math.round(R * 0.12)));
    g.fillStyle = "rgba(160,170,200,0.35)";
    g.fillRect(Math.round(mx + R * 0.35), Math.round(my - R * 0.6), Math.max(1, Math.round(R * 0.45)), Math.round(R * 1.3));
  }
  // 4. Clouds: white blocks with soft shaded undersides; moonlit edges at night.
  const body = mixRGB(mixHex(0xf7f9fc, 0x4a5580, p), rgb(0xf3c1b8), du * 0.4);
  const top = mixRGB(mixHex(0xffffff, 0xa8b6e8, p), rgb(0xffe2c8), du * 0.5);
  const under = mixRGB(mixHex(0xd3ddec, 0x343c63, p), rgb(0xd98fa0), du * 0.55);
  const under2 = mixRGB(mixHex(0xbcc9dd, 0x2a3156, p), rgb(0xb8708a), du * 0.55);
  const unit = Math.max(2, Math.round(3 * L.s));
  for (const c of L.clouds) {
    const x = Math.round(((c.x + t * c.speed) % (W + c.w * 2)) - c.w);
    const ch = unit * 2;
    for (const [bx, bw, bh] of c.bumps) {
      g.fillStyle = css(body);
      g.fillRect(x + bx, c.y - bh, bw, bh);
      g.fillStyle = css(top);
      g.fillRect(x + bx + 1, c.y - bh, bw - 2, 1);
    }
    g.fillStyle = css(body);
    g.fillRect(x, c.y, c.w, ch);
    g.fillStyle = css(top);
    g.fillRect(x + 1, c.y, Math.round(c.w * 0.2), 1);
    g.fillStyle = css(under);
    g.fillRect(x + 1, c.y + ch, c.w - 2, unit);
    g.fillStyle = css(under2);
    g.fillRect(x + 3, c.y + ch + unit, c.w - 6, 1);
  }
  // 5. The ground: day and night colourings of the same garden, mixed by p.
  g.globalAlpha = 1;
  g.drawImage(B.ground[0], 0, 0);
  if (p > 0) {
    g.globalAlpha = p;
    g.drawImage(B.ground[1], 0, 0);
    g.globalAlpha = 1;
  }
  // 6. Shadows from the sun (clear) or the moon (faint), longer as it sinks.
  const light = sun[1] < 0.98 ? { x: sx, e: 1 - sun[1], a: 0.24 * (1 - p) } : moon[1] < 0.98 ? { x: mx, e: 1 - moon[1], a: 0.12 * p } : null;
  if (light && light.a > 0.01) {
    g.fillStyle = `rgba(16,24,48,${light.a.toFixed(3)})`;
    const cast = (x: number, y: number, h: number, w: number) => {
      const len = Math.min(h * 3, h * (0.3 + 1.7 * (1 - light.e)));
      const dir = x >= light.x ? 1 : -1;
      const x0 = dir > 0 ? x - Math.floor(w / 2) : x + Math.floor(w / 2) - Math.round(len) - w;
      g.fillRect(Math.round(x0), y - 1, Math.round(len) + w, Math.max(1, Math.round(h * 0.07)));
    };
    for (const tr of L.trees) cast(tr.x, tr.y, tr.h, Math.round(tr.w * 0.6));
    if (L.bush) cast(L.bush.x, L.bush.y, L.bush.h, L.bush.w);
    for (const l of L.lamps) cast(l.x, l.y, l.h, 2);
  }
  g.drawImage(B.objects[0], 0, 0);
  if (p > 0) {
    g.globalAlpha = p;
    g.drawImage(B.objects[1], 0, 0);
    g.globalAlpha = 1;
  }
  // 7. Flowers, swaying a pixel now and then.
  const stem = css(mixHex(DAY.stem, NIGHT.stem, p));
  for (const f of L.flowers) {
    const sway = detail >= 2 ? Math.round(Math.sin((t / f.per) * Math.PI * 2 + f.ph) * 0.9) : 0;
    g.fillStyle = stem;
    g.fillRect(f.x, f.y - f.stem, 1, f.stem);
    g.fillStyle = css(mixRGB(rgb(f.c), [60, 70, 120], p * 0.55));
    g.fillRect(f.x - 1 + sway, f.y - f.stem - 2, 2 + (L.s > 1 ? 1 : 0), 2);
  }
  // 8. Dusk and dawn warm the ground a little.
  if (du > 0.02) {
    g.fillStyle = `rgba(255,140,90,${(0.14 * du).toFixed(3)})`;
    g.fillRect(0, Math.min(...L.hillFar), W, H);
  }
  // 9. The garden lamps come on after the stars; then the fireflies.
  const lampOn = clamp01((p - 0.8) / 0.15);
  for (const l of L.lamps) {
    if (lampOn > 0) {
      g.fillStyle = `rgba(255,206,120,${(0.1 * lampOn).toFixed(3)})`;
      disc(g, l.x, l.y - l.h - 2, Math.round(7 * L.s) + 2);
      g.fillStyle = `rgba(255,214,140,${(0.16 * lampOn).toFixed(3)})`;
      disc(g, l.x, l.y - l.h - 2, Math.round(3 * L.s) + 1);
    }
    g.fillStyle = css(mixHex(0xdcd6c4, 0xffd27a, lampOn));
    g.fillRect(l.x - 1, l.y - l.h - 4, 3, 3);
  }
  const flyA = detail >= 2 ? clamp01((p - 0.72) / 0.25) : 0;
  if (flyA > 0) {
    for (const f of L.flies) {
      const x = Math.round(f.x + Math.sin(t * 0.21 + f.ph) * f.rx);
      const y = Math.round(f.y + Math.sin(t * 0.33 + f.ph * 1.7) * f.ry);
      const glow = flyA * (0.55 + 0.45 * Math.sin(t * 1.6 + f.ph));
      g.fillStyle = `rgba(214,255,140,${(glow * 0.25).toFixed(3)})`;
      g.fillRect(x - 1, y - 1, 3, 3);
      g.fillStyle = `rgba(236,255,170,${glow.toFixed(3)})`;
      g.fillRect(x, y, 1, 1);
    }
  }
}

/** The sky's colour at the top and the horizon, for the page behind the garden before it draws. */
export function skyEdge(p: number): [string, string] {
  return [css(mixHex(SKY_DAY[0], SKY_NIGHT[0], p)), css(mixHex(SKY_DAY[2], SKY_NIGHT[2], p))];
}
