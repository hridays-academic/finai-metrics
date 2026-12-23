// Phase 27: what a village, a town and a city are made of. Every part is
// drawn from its front-left corner on the ground, facing +z, into a kit that
// becomes one mesh. Our own designs; shop boards carry pictures, never names.
import { Kit, S, litPane, type Tone } from "./kit";
import { PAT, type Surf } from "./mesher";
import type { P3, TreeKind } from "./props";

const WALLS = [0xf5efe0, 0xf3cfa0, 0xf2b8a6, 0xbfdce8, 0xcfe3c0, 0xf7e2a0, 0xe5d3ea, 0xffffff];
const ROOFS = [S.roofRed, S.roofBrown, S.roof, S.roofRed, S.roofBlue];
const PAINTS = [0xd8432f, 0x2f6fe0, 0xf0a52e, 0x2f9a78, 0x8a5cc4, 0xe2608c, 0x1f8fb0];
const wall = (c: number): Surf => ({ c, r: 0.7 });

/** A flat piece of ground, a little above the last. */
export const patch = (k: Kit, x0: number, z0: number, x1: number, z1: number, tone: Tone, y = 0.05) => {
  k.m.use(tone as Surf).ground(x0, z0, x1, z1, y);
};

/** A water tank on legs: ribs, a lid, a pipe down. */
export function tank(k: Kit, x: number, y: number, z: number, r = 0.9, tone: Tone = { c: 0x3a78c0, r: 0.5 }) {
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(x + a * r * 0.6 - 0.07, y, z + b * r * 0.6 - 0.07, 0.14, 0.6, 0.14, S.iron, { bev: 0 });
  k.cyl(x, y + 0.6, z, r, r * 1.7, tone, { seg: 14 });
  for (const q of [0.3, 0.85, 1.4]) k.cyl(x, y + 0.6 + q * r, z, r * 1.06, 0.12, tone, { seg: 14 });
  k.cyl(x, y + 0.6 + r * 1.7, z, r * 0.8, 0.26, tone, { seg: 12, top: r * 0.4 });
  k.rod([x + r * 0.9, y + 0.7, z + r * 0.4], [x + r * 0.9, y, z + r * 0.4], 0.06, S.steel, 5);
}

/** Painted shutters either side of a window. */
export function shutters(k: Kit, x: number, y: number, z: number, w: number, h: number, c: number) {
  for (const sx of [x - 0.72, x + w + 0.2]) {
    k.box(sx, y - 0.1, z - 0.02, 0.52, h + 0.2, 0.14, { c, r: 0.5, p: PAT.none }, { bev: 0 });
    for (let i = 0; i < 4; i++) k.box(sx + 0.07, y + 0.06 + i * (h / 4), z + 0.1, 0.38, h / 7, 0.06, { c, r: 0.5, p: PAT.none }, { bev: 0 });
  }
}

/** Ivy climbing a wall from the ground, wider at the bottom. */
export function ivy(k: Kit, x: number, z: number, w: number, h: number) {
  for (let y = 0; y < h; y += 0.55) {
    const q = 1 - y / h;
    const n = Math.max(1, Math.round((w * (0.35 + q * 0.65)) / 0.8));
    for (let i = 0; i < n; i++) k.m.use(i % 2 ? S.leaf : S.leafHi, 0.2).ball(x + (i - (n - 1) / 2) * 0.8 + (k.rnd() - 0.5) * 0.4, y + 0.3, z + 0.06, 0.52, 0.42, 0.2, 8, 5);
  }
}

/** A simple window: frame, pane, sill. Cheap enough for a whole town. */
export function pane(k: Kit, x: number, y: number, z: number, w: number, h: number, frame: Tone = S.white) {
  k.box(x - 0.16, y - 0.16, z - 0.05, w + 0.32, h + 0.32, 0.17, frame, { bev: 0 });
  k.m.use(litPane(0.3 + 0.5 * k.rnd())).quad([x, y, z + 0.14], [x + w, y, z + 0.14], [x + w, y + h, z + 0.14], [x, y + h, z + 0.14]);
  k.box(x + w / 2 - 0.05, y, z + 0.1, 0.1, h, 0.08, frame, { bev: 0 });
  k.box(x - 0.26, y - 0.3, z - 0.05, w + 0.52, 0.16, 0.4, frame, { bev: 0 });
}

export const hedgeRow = (k: Kit, x: number, z: number, w: number, d: number, h = 1) => k.box(x, 0, z, w, h, d, S.hedge, { bev: 0.16, studs: true });

/** A white picket fence along x. */
export function fence(k: Kit, x0: number, x1: number, z: number, tone: Tone = S.white) {
  const n = Math.round((x1 - x0) / 0.9);
  for (let i = 0; i <= n; i++) k.mid(x0 + ((x1 - x0) * i) / n, 0, z, 0.24, 1.15, 0.08, tone, { bev: 0 });
  for (const y of [0.35, 0.8]) k.box(x0, y, z - 0.08, x1 - x0, 0.12, 0.06, tone, { bev: 0 });
}

/** A tree for the middle distance: two or three soft balls. */
export function smallTree(k: Kit, x: number, z: number, s: number, kind: TreeKind) {
  k.m.use(kind === "birch" ? { c: 0xe9e6de, r: 0.7 } : S.trunk).cyl(x, 0, z, 0.4 * s, 3.4 * s, 6, 0.28 * s, false);
  if (kind === "pine") {
    for (let i = 0; i < 3; i++) k.m.use(i % 2 ? S.pine : S.leafDark, 0.1).cyl(x, (1.5 + i * 2) * s, z, (2.5 - i * 0.6) * s, 2.9 * s, 9, 0.25 * s);
    return;
  }
  if (kind === "tall") {
    k.m.use(S.leafDark, 0.1).ball(x, 5 * s, z, 1.3 * s, 4 * s, 1.3 * s, 9, 7);
    return;
  }
  const tone = kind === "blossom" ? { c: 0xf6a9c4, r: 0.8, p: PAT.leaf } : kind === "birch" ? S.leafLime : S.leaf;
  k.m.use(tone, 0.14).ball(x, 5 * s, z, 2.4 * s, 2.1 * s, 2.4 * s, 10, 7);
  k.m.use(kind === "round" ? S.leafHi : tone, 0.14).ball(x + 1.1 * s, 6.2 * s, z + 0.5 * s, 1.5 * s, 1.3 * s, 1.5 * s, 9, 6);
  k.m.use(tone, 0.14).ball(x - 1.3 * s, 5.8 * s, z + 0.7 * s, 1.4 * s, 1.2 * s, 1.4 * s, 9, 6);
}

/** A tree far away: one ball on a stick. */
export function dotTree(k: Kit, x: number, z: number, s: number, kind: TreeKind) {
  const tone = kind === "blossom" ? { c: 0xf6a9c4, r: 0.8, p: PAT.leaf } : kind === "birch" ? S.leafLime : kind === "round" ? S.leaf : S.leafDark;
  const thin = kind === "tall" || kind === "pine";
  k.box(x - 0.2 * s, 0, z - 0.2 * s, 0.4 * s, 3 * s, 0.4 * s, S.trunk, { bev: 0 });
  k.m.use(tone, 0.14).ball(x, 5 * s, z, (thin ? 1.6 : 2.5) * s, (thin ? 3.6 : 2.4) * s, (thin ? 1.6 : 2.5) * s, 7, 5);
}

/** A house with a tiled roof, a porch, a chimney and a painted door. About w wide and d deep. */
export function house(k: Kit, w: number, d: number, floors: number, v: number) {
  const h = 3.3 * floors + 0.4;
  const tone = wall(WALLS[v % WALLS.length]);
  const roof = ROOFS[(v * 3 + 1) % ROOFS.length];
  k.box(-0.15, 0, -d - 0.15, w + 0.3, 0.45, d + 0.3, S.stone, { bev: 0 });
  k.box(0, 0.4, -d, w, h - 0.4, d, tone, { bev: 0.05 });
  if (v % 4 === 3) {
    // A flat roof with a rail, a water tank and washing on the line.
    k.box(-0.2, h, -d - 0.2, w + 0.4, 0.3, d + 0.4, S.white);
    k.studsOn(0.4, h + 0.3, -d + 0.4, w - 0.8, d - 0.8, S.white);
    for (const s of [0, 1]) k.box(-0.2 + s * (w + 0.1), h + 0.3, -d, 0.3, 0.8, d, tone, { bev: 0 });
    k.box(0, h + 0.3, -d - 0.1, w, 0.8, 0.3, tone, { bev: 0 });
    k.box(0, h + 0.3, -0.2, w, 0.8, 0.3, tone, { bev: 0 });
    tank(k, w - 1.9, h + 0.3, -d + 1.9, 0.85, [{ c: 0x3a78c0, r: 0.5 }, { c: 0xe8e2d0, r: 0.6 }][v % 2]);
    for (const s of [0.8, w * 0.6]) k.cyl(s, h + 0.3, -d * 0.5, 0.07, 2.2, S.iron, { seg: 5 });
    k.rod([0.8, h + 2.4, -d * 0.5], [w * 0.6, h + 2.4, -d * 0.5], 0.03, S.iron, 4);
    for (let i = 0; i < 4; i++) k.box(1.1 + i * ((w * 0.6 - 1.4) / 4), h + 1.3, -d * 0.5, (w * 0.6 - 2) / 4.6, 1.1, 0.04, { c: [0xffffff, 0xf2b632, 0x2f6fe0, 0xe2608c][i], r: 0.8 }, { bev: 0 });
  } else {
    k.pitched(0, h, -d, w, 2.1 + d * 0.12, d, roof, tone, 0.6);
    k.studsOn(-0.4, h + 2.1 + d * 0.12 + 0.39, -d / 2 - 0.5, w + 0.8, 1, roof);
    // Gutters, and a pipe down the corner.
    k.box(-0.6, h - 0.18, 0.5, w + 1.2, 0.2, 0.24, S.white, { bev: 0 });
    k.box(w - 0.1, 0.4, 0.02, 0.18, h - 0.5, 0.18, S.white, { bev: 0 });
    const cx = v % 2 ? w * 0.72 : w * 0.2;
    k.box(cx, h + 0.6, -d * 0.62, 1.0, 3.1, 1.0, S.brick, { bev: 0.04 });
    k.box(cx - 0.12, h + 3.7, -d * 0.62 - 0.12, 1.24, 0.24, 1.24, S.stoneHi, { bev: 0 });
    k.cyl(cx + 0.5, h + 3.94, -d * 0.62 + 0.5, 0.24, 0.5, S.pot, { seg: 8 });
  }
  const door = v % 2 ? w * 0.24 : w * 0.62;
  k.box(door - 0.2, 0.4, -0.05, 1.9, 2.75, 0.18, S.white, { bev: 0 });
  k.box(door, 0.4, 0.04, 1.5, 2.55, 0.14, { c: PAINTS[v % PAINTS.length], r: 0.4 }, { bev: 0 });
  k.ball(door + 1.25, 1.6, 0.26, 0.09, S.brass);
  k.box(door - 0.4, 0, 0, 2.3, 0.4, 1.0, S.stone, { bev: 0 });
  // Corner stones, a line between the floors, a number lamp by the door.
  for (let y = 0.45, i = 0; y < h - 0.6; y += 0.8, i++) for (const cx of [-0.07, w - (i % 2 ? 0.8 : 0.5) + 0.07]) k.box(cx, y, -0.4, i % 2 ? 0.8 : 0.5, 0.72, 0.47, S.stoneHi, { bev: 0 });
  if (floors > 1) k.box(-0.1, 3.5, -d - 0.1, w + 0.2, 0.24, d + 0.2, S.white, { bev: 0 });
  k.m.use({ c: 0xfff4d6, r: 0.3, g: 0xffce7a, at: 0.2, p: PAT.none }).ball(door - 0.55, 2.5, 0.16, 0.14, 0.2, 0.14, 8, 6);
  if (v % 3 === 0) ivy(k, door > w / 2 ? 0.7 : w - 0.8, 0, 1.3, h * 0.8);
  // The porch.
  k.m.use(roof).push(door - 0.7, 3.35, 0).tilt(0.32).box(0, 0, 0, 2.9, 0.16, 1.7, 0).pop();
  for (const s of [door - 0.5, door + 1.9]) k.cyl(s, 0, 1.35, 0.09, 2.95, S.white, { seg: 6 });
  for (let f = 0; f < floors; f++) {
    const y = 1.35 + f * 3.3;
    const n = Math.max(2, Math.floor(w / 3.2));
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * w) / n - 0.65;
      if (f === 0 && x + 1.6 > door - 0.5 && x < door + 2) continue;
      pane(k, x, y, 0, 1.3, 1.4);
      if (w / n > 2.9) shutters(k, x, y, 0, 1.3, 1.4, PAINTS[v % PAINTS.length]);
      if (f === 0 || v % 2) {
        // A window box.
        k.box(x - 0.1, y - 0.62, 0, 1.5, 0.36, 0.42, S.wood, { bev: 0 });
        for (let q = 0; q < 3; q++) k.ball(x + 0.2 + q * 0.45, y - 0.2, 0.22, 0.19, [0xff5c7a, 0xffcf3f, 0xffffff][(q + v) % 3]);
      }
    }
    // Both ends: you see the left one of houses on the right, and the other way round.
    for (const s of [0, 1]) {
      if (s) k.push(w, 0, 0, Math.PI / 2);
      else k.push(0, 0, -d, -Math.PI / 2);
      pane(k, d * 0.3 - 0.6, y, 0, 1.3, 1.4);
      if (d > 6) pane(k, d * 0.72 - 0.6, y, 0, 1.3, 1.4);
      k.pop();
    }
  }
  k.pad(0, -d, w, 0, { spread: 1.1, k: 0.5 });
}

/** A house in its garden: a path, a hedge with a gate, a tree, flowers. The plot is w wide and d deep. */
export function homeAndGarden(k: Kit, w: number, d: number, v: number, near = true) {
  patch(k, 0, -d, w, 0, { ...S.grass, c: [0x8bc168, 0x76ad58, 0x93bf63][v % 3] });
  const hw = Math.min(w - 4, 8 + (v % 3));
  const hd = Math.min(d - 7, 6.5);
  const hx = v % 2 ? w - hw - 1 : 1.2;
  k.push(hx, 0, -d + hd + 1.4);
  house(k, hw, hd, 1 + ((v >> 1) % 2), v);
  k.pop();
  const gate = hx + (v % 2 ? hw * 0.24 : hw * 0.62) + 0.75;
  patch(k, gate - 0.6, -d + hd + 2, gate + 0.6, 0, S.gravel, 0.07);
  if (v % 3 === 2) {
    fence(k, 0.3, gate - 0.9, -0.4);
    fence(k, gate + 0.9, w - 0.3, -0.4);
  } else {
    hedgeRow(k, 0.2, -0.9, gate - 1.2, 0.7);
    hedgeRow(k, gate + 1, -0.9, w - gate - 1.2, 0.7);
  }
  hedgeRow(k, w - 0.6, -d, 0.6, d - 1, 1.1);
  const kinds: TreeKind[] = ["round", "birch", "blossom", "pine"];
  smallTree(k, v % 2 ? 1.6 : w - 2, -3.4, 0.62 + (v % 3) * 0.1, kinds[v % 4]);
  if (near) k.flowers(v % 2 ? 2 : 1, 0.05, -2.2, 3.4, 0.9, 9);
  else k.box(1, 0.02, -2.2, 3.4, 0.35, 0.8, { c: PAINTS[(v + 5) % 7], r: 0.8, p: PAT.leaf }, { bev: 0.08 });
}

/** One small shop: glass front, painted door, board with a picture, striped awning, goods outside. */
export function shop(k: Kit, w: number, d: number, floors: number, v: number, near = true) {
  const c = PAINTS[v % PAINTS.length];
  const tone = wall(WALLS[(v * 5 + 2) % WALLS.length]);
  const h = 4.3 + (floors - 1) * 3.3;
  k.box(0, 0, -d, w, h, d, tone, { bev: 0.05 });
  k.box(-0.12, h, -d - 0.12, w + 0.24, 0.4, d + 0.24, S.white);
  k.studsOn(0.3, h + 0.4, -d + 0.2, w - 0.6, d - 1, S.white);
  // Ends: a poster, a small window up high, a pipe.
  for (const s of [0, 1]) {
    if (s) k.push(w, 0, 0, Math.PI / 2);
    else k.push(0, 0, -d, -Math.PI / 2);
    k.box(d * 0.22 - 0.1, 1.2, 0, 1.9, 2.3, 0.06, S.woodDark, { bev: 0 });
    k.m.use({ c: 0xffffff, r: 0.8, p: PAT.poster }).quad([d * 0.22, 1.3, 0.08], [d * 0.22 + 1.7, 1.3, 0.08], [d * 0.22 + 1.7, 3.4, 0.08], [d * 0.22, 3.4, 0.08]);
    k.box(d * 0.62, 0.1, 0.02, 0.2, h, 0.2, S.steel, { bev: 0 });
    for (let f = 0; f < floors; f++) pane(k, d * 0.74, 1.6 + f * 3.3, 0, 1.1, 1.3);
    k.pop();
  }
  k.box(0, h + 0.4, -0.35, w, 0.7, 0.35, tone, { bev: 0.04 });
  k.box(0.1, 0.1, -0.02, w - 0.2, 3.1, 0.14, { c, r: 0.4 }, { bev: 0 });
  const dw = 1.5;
  const dx = v % 2 ? 0.5 : w - dw - 0.5;
  const gx = v % 2 ? dw + 1 : 0.5;
  k.box(dx, 0.1, 0.1, dw, 2.8, 0.1, S.white, { bev: 0 });
  k.m.use(litPane(0.28)).quad([dx + 0.22, 1.1, 0.24], [dx + dw - 0.22, 1.1, 0.24], [dx + dw - 0.22, 2.7, 0.24], [dx + 0.22, 2.7, 0.24]);
  k.box(gx - 0.08, 0.7, 0.1, w - dw - 1.35, 2.16, 0.08, S.white, { bev: 0 });
  k.m.use({ c: 0xffffff, r: 0.4, p: PAT.goods, g: 0xffb45a, at: 0.25 }).quad([gx, 0.8, 0.22], [gx + w - dw - 1.5, 0.8, 0.22], [gx + w - dw - 1.5, 2.8, 0.22], [gx, 2.8, 0.22]);
  k.box(gx + (w - dw - 1.5) / 2 - 0.05, 0.8, 0.2, 0.1, 2, 0.1, S.white, { bev: 0 });
  // The board and its picture.
  k.box(0.15, 3.25, 0, w - 0.3, 0.95, 0.24, { c, r: 0.4 });
  k.m.use(S.white).push(w / 2, 3.72, 0.22).tilt(Math.PI / 2).cyl(0, 0, 0, 0.36, 0.08, 14).pop();
  k.m.use({ c: PAINTS[(v + 3) % 7], r: 0.5 }).push(w / 2, 3.72, 0.28).tilt(Math.PI / 2).cyl(0, 0, 0, 0.2, 0.06, 10).pop();
  if (near) k.awning(0.1, 3.2, 0.12, w - 0.2, 1.7, 0.75, c, S.white, 0.9);
  else k.m.use({ c, r: 0.7 }).push(0.1, 3.2, 0.12).tilt(0.42).box(0, -0.1, 0, w - 0.2, 0.14, 1.8, 0).pop();
  for (let f = 1; f < floors; f++) for (let i = 0; i < 2; i++) {
    pane(k, w * (0.27 + i * 0.46) - 0.6, 5.1 + (f - 1) * 3.3, 0, 1.2, 1.6);
    if (w > 5.6) shutters(k, w * (0.27 + i * 0.46) - 0.6, 5.1 + (f - 1) * 3.3, 0, 1.2, 1.6, c);
  }
  if (near) {
    k.box(gx + 0.1, 0, 0.5, 1.3, 0.7, 0.9, S.woodHi);
    k.box(gx + 1.6, 0, 0.5, 1.3, 0.7, 0.9, S.woodHi);
    for (let i = 0; i < 6; i++) k.ball(gx + 0.35 + (i % 3) * 0.4, 0.78, 0.75 + Math.floor(i / 3) * 0.4, 0.2, PAINTS[(v + 2) % 7]);
    for (let i = 0; i < 6; i++) k.ball(gx + 1.85 + (i % 3) * 0.4, 0.78, 0.75 + Math.floor(i / 3) * 0.4, 0.2, 0xf2a03a);
  }
  tank(k, w - 1.5, h + 0.4, -d + 1.9, 0.7, { c: [0x3a78c0, 0xe8e2d0, 0xd06a4a][v % 3], r: 0.5 });
  k.pad(0, -d, w, 0, { spread: 0.8, k: 0.5 });
}

/** Flats: three to eight floors of windows and balconies, tanks on the roof. */
export function flats(k: Kit, w: number, d: number, floors: number, v: number, near = true) {
  const h = floors * 3.3 + 0.6;
  const c = [0xf0e4cf, 0xe8c9a4, 0xe6b4a0, 0xc9dbe2, 0xf4f1ea, 0xd7dfc4][v % 6];
  k.box(0, 0, -d, w, h, d, { c, r: 0.72, p: PAT.homes, k: 0.5 }, { bev: 0.04 });
  k.box(-0.25, h, -d - 0.25, w + 0.5, 0.45, d + 0.5, S.white, { bev: 0 });
  k.box(-0.1, 0, -0.1, w + 0.2, 0.6, 0.4, S.stone, { bev: 0 });
  if (near) {
    const n = Math.max(1, Math.floor(w / 5.8));
    for (let f = 1; f < floors; f++)
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) * w) / n - 1.4;
        k.box(x, f * 3.3, 0, 2.8, 0.2, 1.1, S.white, { bev: 0 });
        k.box(x, f * 3.3 + 0.2, 1.0, 2.8, 0.85, 0.1, { c: PAINTS[(v + 1) % 7], r: 0.5 }, { bev: 0 });
      }
    k.box(w / 2 - 1.1, 0, 0, 2.2, 2.9, 0.25, S.white, { bev: 0 });
    k.box(w / 2 - 0.85, 0, 0.16, 1.7, 2.6, 0.14, { c: PAINTS[(v + 1) % 7], r: 0.4 }, { bev: 0 });
  }
  k.box(w * 0.2, h + 0.4, -d * 0.7, 3, 2.5, 3, { c, r: 0.72 }, { bev: 0 });
  tank(k, w * 0.74, h + 0.4, -d * 0.4, 0.95, { c: [0x3a78c0, 0xe8e2d0, 0xd06a4a][v % 3], r: 0.5 });
  k.m.use(litPane(0.4)).quad([w * 0.2 + 0.9, h + 1.0, -d * 0.7 + 3.03], [w * 0.2 + 2.1, h + 1.0, -d * 0.7 + 3.03], [w * 0.2 + 2.1, h + 2.2, -d * 0.7 + 3.03], [w * 0.2 + 0.9, h + 2.2, -d * 0.7 + 3.03]);
  k.box(w * 0.2 - 0.15, h + 2.9, -d * 0.7 - 0.15, 3.3, 0.24, 3.3, S.white, { bev: 0 });
  if (near) k.studsOn(0.2, h + 0.45, -d + 0.2, w - 0.4, d - 0.4, S.white);
  k.pad(0, -d, w, 0, { spread: 1.2, k: 0.5 });
}

const STONES = [0xe9e2d2, 0xd8c3a2, 0xc98f6c, 0xb7c3cc, 0xf3f3ef, 0x8d98a8, 0xa8583f];
const GLASS = [0x2e76b0, 0x3d95a8, 0x4a63a8, 0x2a5f86, 0x5aa39a, 0x6b7fa6];

/** An office block or tower, up to any height, in one of eight shapes. */
export function tower(k: Kit, w: number, d: number, h: number, v: number, near = true) {
  const stone: Surf = { c: STONES[v % STONES.length], r: 0.6, p: PAT.office, k: 0.45 + (v % 3) * 0.08 };
  const glass: Surf = { c: GLASS[v % GLASS.length], r: 0.05, p: PAT.curtain, k: 0.5 + (v % 2) * 0.12 };
  const crown = (x: number, y: number, z: number, cw: number, cd: number) => {
    k.box(x + cw * 0.2, y, z + cd * 0.2, cw * 0.6, 2.4, cd * 0.6, S.concrete, { bev: 0 });
    if (v % 3 === 0) {
      k.cyl(x + cw / 2, y + 2, z + cd / 2, 0.24, Math.max(7, h * 0.16), S.steel, { seg: 6, top: 0.08 });
      k.m.use({ c: 0xff4a3a, r: 0.4, g: 0xff2a1a, at: 0.2 }).ball(x + cw / 2, y + 2 + Math.max(7, h * 0.16), z + cd / 2, 0.4, 0.4, 0.4, 7, 5);
    }
  };
  const base = Math.min(5, h * 0.2);
  k.box(-0.4, 0, -d - 0.4, w + 0.8, 0.5, d + 0.8, S.concrete, { bev: 0 });
  switch (v % 8) {
    case 0: {
      // Three steps back, stone.
      k.box(0, 0, -d, w, h * 0.55, d, stone, { bev: 0 });
      k.box(w * 0.12, h * 0.55, -d * 0.88, w * 0.76, h * 0.27, d * 0.76, stone, { bev: 0 });
      k.box(w * 0.25, h * 0.82, -d * 0.75, w * 0.5, h * 0.18, d * 0.5, stone, { bev: 0 });
      for (const [y, a] of [[0.55, 0], [0.82, 0.12]] as const) k.box(w * a - 0.3, h * y - 0.2, -d * (1 - a) - 0.3, w * (1 - 2 * a) + 0.6, 0.6, d * (1 - 2 * a) + 0.6, S.white, { bev: 0 });
      crown(w * 0.25, h, -d * 0.75, w * 0.5, d * 0.5);
      break;
    }
    case 1:
      // A glass slab with white edges.
      k.box(0, 0, -d, w, h, d, glass, { bev: 0 });
      for (const x of [-0.35, w - 0.35]) k.box(x, 0, -d - 0.3, 0.7, h + 2.2, d + 0.6, S.white, { bev: 0 });
      k.box(0, h, -d, w, 0.6, d, S.white, { bev: 0 });
      crown(0, h + 0.6, -d, w, d);
      break;
    case 2:
      // Two slabs side by side, one taller.
      k.box(0, 0, -d, w * 0.52, h, d * 0.9, glass, { bev: 0 });
      k.box(w * 0.5, 0, -d * 0.85, w * 0.5, h * 0.76, d * 0.85, stone, { bev: 0 });
      k.box(-0.2, h, -d - 0.2, w * 0.52 + 0.4, 0.8, d * 0.9 + 0.4, S.steel, { bev: 0 });
      for (let i = 0; i < 3; i++) k.ball(w * (0.6 + i * 0.14), h * 0.76 + 0.8, -d * 0.4, 1.1, S.leaf);
      crown(0, h + 0.8, -d, w * 0.52, d * 0.9);
      break;
    case 3: {
      // An eight-sided glass tower with a lit crown.
      const c = Math.min(w, d) * 0.28;
      k.m.use(glass).push(0, 0, 0).tilt(-Math.PI / 2).prism([[c, 0], [w - c, 0], [w, c], [w, d - c], [w - c, d], [c, d], [0, d - c], [0, c]], 0, h).pop();
      k.m.use({ c: 0xfff1cf, r: 0.4, g: 0xffc56a, at: 0.3 }).cyl(w / 2, h, -d / 2, Math.min(w, d) * 0.42, 1.2, 8);
      k.m.use(S.steel).cyl(w / 2, h + 1.2, -d / 2, Math.min(w, d) * 0.36, h * 0.12, 8, 0.2);
      break;
    }
    case 4: {
      // Stacked blocks, each turned aside a little, with gardens between.
      const n = Math.max(2, Math.min(5, Math.round(h / 16)));
      for (let i = 0; i < n; i++) {
        const o = (i % 2) * w * 0.14;
        k.box(o, (h * i) / n, -d + (i % 2 ? 0 : d * 0.08), w * 0.86, h / n - 1.2, d * 0.9, i % 2 ? glass : stone, { bev: 0 });
        k.box(w * 0.08, (h * (i + 1)) / n - 1.2, -d * 0.94, w * 0.84, 1.2, d * 0.88, S.white, { bev: 0 });
        k.box(i % 2 ? 0.2 : w * 0.87, (h * (i + 1)) / n - 0.1, -d * 0.8, w * 0.12, 1.1, d * 0.6, S.leaf, { bev: 0.2 });
      }
      break;
    }
    case 5:
      // Stone piers with glass between.
      k.box(0.3, 0, -d + 0.3, w - 0.6, h, d - 0.6, glass, { bev: 0 });
      for (let i = 0; i <= 3; i++) for (const z of [-d, -0.6]) k.box((i * (w - 0.8)) / 3, 0, z, 0.8, h + 1, 0.6, { c: STONES[v % 7], r: 0.6 }, { bev: 0 });
      for (let i = 1; i < 3; i++) for (const x of [0, w - 0.6]) k.box(x, 0, -d + (i * d) / 3, 0.6, h + 1, 0.8, { c: STONES[v % 7], r: 0.6 }, { bev: 0 });
      k.box(-0.1, h, -d - 0.1, w + 0.2, 1.2, d + 0.2, { c: STONES[v % 7], r: 0.6 }, { bev: 0 });
      crown(0, h + 1.2, -d, w, d);
      break;
    case 6: {
      // A tower that narrows to a slanting top.
      k.m.use(glass).prism([[0, 0], [w, 0], [w * 0.94, h * 0.86], [w * 0.1, h]], -d, d);
      k.m.use(S.white).prism([[w * 0.94, h * 0.86], [w * 0.97, h * 0.88], [w * 0.1, h + 1.2], [w * 0.07, h]], -d - 0.2, d + 0.4);
      break;
    }
    default:
      // Plain offices with a sign frame and a roof garden.
      k.box(0, 0, -d, w, h, d, stone, { bev: 0 });
      k.box(-0.3, h, -d - 0.3, w + 0.6, 0.9, d + 0.6, S.white, { bev: 0 });
      k.box(0.8, h + 0.7, -d + 0.8, w - 1.6, 0.5, d - 1.6, S.leafHi, { bev: 0 });
      for (let i = 0; i < 3; i++) k.ball(w * (0.25 + i * 0.25), h + 1.9, -d * 0.4, 1.1, S.leaf);
  }
  if (near) {
    // The ground floor: glass, a canopy, a door people could use.
    k.box(0.4, 0.4, -0.2, w - 0.8, base - 0.8, 0.45, S.dark, { bev: 0 });
    k.m.use({ c: 0xffe2ae, r: 0.1, g: 0xffbe6a, at: 0.24, p: PAT.room }).quad([0.8, 0.5, 0.28], [w - 0.8, 0.5, 0.28], [w - 0.8, base - 0.9, 0.28], [0.8, base - 0.9, 0.28]);
    for (let i = 1; i < 6; i++) k.box((i * w) / 6 - 0.08, 0.4, 0.2, 0.16, base - 1, 0.14, S.dark, { bev: 0 });
    k.box(w * 0.3, base - 0.7, 0, w * 0.4, 0.3, 2.4, S.white, { bev: 0 });
  }
  k.pad(0, -d, w, 0, { spread: 1.8, k: 0.55 });
}

// ---------- Landmarks ----------

/** The windmill's body; its sails are a moving piece at `hub`. */
export function windmill(k: Kit, x: number, y: number, z: number, s = 1): P3 {
  k.push(x, y, z, 0, s);
  k.m.use(S.white).cyl(0, 0, 0, 4.2, 13, 12, 2.7);
  k.m.use(S.roofRed).cyl(0, 13, 0, 3.3, 3.6, 12, 0.3);
  k.cyl(0, 5.6, 0, 4.4, 0.3, S.wood, { seg: 12 });
  k.box(-0.9, 0, 3.5, 1.8, 3, 0.7, S.blue);
  pane(k, -0.6, 7.6, 3.3, 1.2, 1.5);
  k.rod([0, 12.4, 2], [0, 12.4, 4.2], 0.35, S.woodDark, 8);
  k.pop();
  return [x, y + 12.4 * s, z + 4.2 * s];
}
export function sails(k: Kit, s = 1) {
  k.push(0, 0, 0, 0, s);
  k.ball(0, 0, 0.1, 0.55, S.woodDark);
  for (let i = 0; i < 4; i++) {
    k.m.push(0, 0, 0).tilt(0, (i * Math.PI) / 2);
    k.box(-0.14, 0, 0, 0.28, 9.4, 0.22, S.woodDark, { bev: 0 });
    k.box(0.14, 2, 0.03, 1.7, 7.2, 0.08, { c: 0xfdf8ec, r: 0.8 }, { bev: 0 });
    for (let j = 0; j < 5; j++) k.box(0.1, 2.2 + j * 1.65, 0.06, 1.8, 0.1, 0.12, S.wood, { bev: 0 });
    k.m.pop();
  }
  k.pop();
}

/** A telephone pole: a cross bar with three insulators. Wires are strung by `wires`. */
export function phonePole(k: Kit, x: number, z: number, h = 9) {
  k.cyl(x, 0, z, 0.2, h, S.wood, { seg: 7, top: 0.14 });
  k.box(x - 0.08, h - 1, z - 1.1, 0.16, 0.18, 2.2, S.woodDark, { bev: 0 });
  for (const d of [-0.95, 0, 0.95]) k.cyl(x, h - 0.82, z + d, 0.09, 0.22, S.white, { seg: 6 });
}
export function wires(k: Kit, at: [number, number][], h = 9) {
  for (let i = 0; i + 1 < at.length; i++)
    for (const d of [-0.95, 0.95]) {
      const p = (t: number): P3 => [at[i][0] + (at[i + 1][0] - at[i][0]) * t, h - 0.6 - Math.sin(t * Math.PI) * 0.8, at[i][1] + d + (at[i + 1][1] - at[i][1]) * t];
      for (let j = 0; j < 5; j++) k.rod(p(j / 5), p((j + 1) / 5), 0.025, S.dark, 3);
    }
}

/** A tall street light with an arm over the road. Returns where its light is. */
export function roadLight(k: Kit, x: number, z: number, toward: 1 | -1, h = 8): P3 {
  k.cyl(x, 0, z, 0.24, 0.8, S.steel, { seg: 8 });
  k.cyl(x, 0.8, z, 0.12, h - 0.8, S.steel, { seg: 7, top: 0.08 });
  k.rod([x, h - 0.1, z], [x, h + 0.25, z + toward * 1.9], 0.07, S.steel, 6);
  k.box(x - 0.24, h + 0.12, z + (toward > 0 ? 1.5 : -2.5), 0.48, 0.18, 1, S.steel, { bev: 0 });
  k.m.use({ c: 0xfff4d6, r: 0.3, g: 0xffce7a, at: 0.16 }).box(x - 0.18, h + 0.04, z + (toward > 0 ? 1.6 : -2.4), 0.36, 0.1, 0.8, 0);
  return [x, h, z + toward * 2];
}

/** A low arched stone bridge along z, over water from z0 to z1. */
export function stoneBridge(k: Kit, x: number, z0: number, z1: number, w = 4.2, rise = 1.5) {
  const n = 12;
  const L = z1 - z0;
  const y = (t: number) => 0.12 + Math.sin(t * Math.PI) * rise;
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    const m = k.m.use(S.paving);
    m.quad([x - w / 2, y(t1), z0 + L * t1], [x + w / 2, y(t1), z0 + L * t1], [x + w / 2, y(t0), z0 + L * t0], [x - w / 2, y(t0), z0 + L * t0]);
    for (const s of [-1, 1]) {
      const px = x + s * (w / 2);
      k.push(px, 0, z0 + L * t0, 0);
      const h0 = Math.max(0, Math.sin(t0 * Math.PI) * rise * 0.9 - 0.5);
      k.box(-0.22, h0, 0, 0.44, y((t0 + t1) / 2) + 0.85 - h0, L / n + 0.02, S.stoneHi, { bev: 0 });
      k.pop();
    }
  }
  for (const s of [-1, 1]) for (const z of [z0, z1]) k.box(x + s * (w / 2) - 0.42, 0, z - 0.42, 0.84, 1.5, 0.84, S.stoneHi);
}

/** A road bridge on cables between two tall towers, along z. */
export function cableBridge(k: Kit, x: number, z0: number, z1: number, w = 9, h = 26) {
  const L = z1 - z0;
  k.box(x - w / 2, 2.2, z0 - 6, w, 0.8, L + 12, S.concrete, { bev: 0 });
  patch(k, x - w / 2 + 0.6, z0 - 6, x + w / 2 - 0.6, z1 + 6, S.asphalt, 3.03);
  for (const e of [[z0 - 14, z0 - 6], [z1 + 6, z1 + 14]] as const) {
    const up = e[0] > z0;
    k.m.use(S.asphalt).quad([x - w / 2, up ? 0.06 : 3, e[1]], [x + w / 2, up ? 0.06 : 3, e[1]], [x + w / 2, up ? 3 : 0.06, e[0]], [x - w / 2, up ? 3 : 0.06, e[0]]);
  }
  for (const s of [-1, 1]) {
    const px = x + s * (w / 2 + 0.3);
    k.box(px - 0.12, 3, z0 - 6, 0.24, 0.9, L + 12, S.white, { bev: 0 });
    for (const t of [0.24, 0.76]) {
      const z = z0 + L * t;
      k.box(px - 0.7, 0, z - 0.8, 1.4, h, 1.6, S.white, { bev: 0.1 });
      k.m.use({ c: 0xff4a3a, r: 0.4, g: 0xff2a1a, at: 0.2 }).ball(px, h + 0.3, z, 0.35, 0.35, 0.35, 7, 5);
      for (let i = 1; i <= 5; i++) for (const dir of [-1, 1]) k.rod([px, h - 0.6 - i * 0.5, z], [px, 3.5, z + dir * i * L * 0.045], 0.08, S.white, 4);
    }
  }
  for (const t of [0.24, 0.76]) k.box(x - w / 2 - 0.4, h - 4, z0 + L * t - 0.6, w + 0.8, 1.1, 1.2, S.white, { bev: 0 });
}

/** A market stall under a striped cover. */
export function marketStall(k: Kit, x: number, z: number, v: number) {
  const c = PAINTS[v % 7];
  k.push(x, 0, z);
  for (const a of [0, 3.4]) for (const b of [0, 2]) k.cyl(a, 0, b, 0.08, b ? 2.5 : 3, S.wood, { seg: 5 });
  for (let i = 0; i < 5; i++) k.m.use({ c: i % 2 ? 0xffffff : c, r: 0.7 }).push(-0.2 + i * 0.76, 3.05, -0.3).tilt(0.22).box(0, 0, 0, 0.76, 0.1, 2.8, 0).pop();
  k.box(0, 0, 0.6, 3.4, 1, 1.5, S.woodHi, { bev: 0 });
  for (let i = 0; i < 5; i++) k.box(0.1 + i * 0.66, 1, 0.8, 0.56, 0.3, 1.1, { c: PAINTS[(v + i * 2) % 7], r: 0.6, p: PAT.leaf }, { bev: 0.1 });
  k.pad(0, 0, 3.4, 2, { spread: 0.5, k: 0.45 });
  k.pop();
}

/** A clock tower for the market square. */
export function clockTower(k: Kit, x: number, z: number) {
  k.push(x, 0, z);
  k.box(-2.4, 0, -2.4, 4.8, 0.9, 4.8, S.stone);
  k.box(-1.7, 0.9, -1.7, 3.4, 11, 3.4, { c: 0xc7694e, r: 0.62, p: PAT.brick, k: 0.31 });
  for (const y of [4.4, 8.4, 11.7]) k.box(-1.95, y, -1.95, 3.9, 0.4, 3.9, S.stoneHi, { bev: 0 });
  for (let i = 0; i < 4; i++) {
    k.push(0, 0, 0, (i * Math.PI) / 2);
    k.m.use({ c: 0xfffdf4, r: 0.4, g: 0xffe2a4, at: 0.2 }).push(0, 10.1, 1.72).tilt(Math.PI / 2).cyl(0, 0, 0, 1.2, 0.12, 20).pop();
    k.box(-0.07, 10.1, 1.86, 0.14, 0.9, 0.05, S.black, { bev: 0 });
    k.box(-0.06, 10.04, 1.86, 0.7, 0.12, 0.05, S.black, { bev: 0 });
    pane(k, -0.45, 5.6, 1.72, 0.9, 1.7);
    k.pop();
  }
  k.hipped(-1.7, 12.1, -1.7, 3.4, 3.4, 3.4, S.roofBlue, 0.5);
  k.cyl(0, 15.4, 0, 0.08, 1.6, S.gold, { seg: 6 });
  k.pad(-2.4, -2.4, 2.4, 2.4, { spread: 1, k: 0.5 });
  k.pop();
}

/** A station: a long platform with a roof on posts, seats and a clock. */
export function station(k: Kit, x: number, z: number, w: number) {
  k.push(x, 0, z);
  k.box(0, 0, 0, w, 1.1, 4.5, S.concrete, { bev: 0.04 });
  k.box(0, 1.1, 0, w, 0.04, 0.4, { c: 0xf2c230, r: 0.6 }, { bev: 0 });
  for (let i = 0; i <= 5; i++) k.cyl(1.5 + (i * (w - 3)) / 5, 1.1, 2.6, 0.14, 4, S.blueDark, { seg: 7 });
  k.m.use(S.tin).push(0.4, 5.3, 0.2).tilt(0.12).box(0, 0, 0, w - 0.8, 0.2, 4.6, 0).pop();
  k.box(w * 0.35, 1.1, 4.5, w * 0.3, 4.4, 5, S.brickHi);
  k.pitched(w * 0.35, 5.5, 4.5, w * 0.3, 2, 5, S.roof, S.brickHi, 0.5);
  k.pop();
}

/** A small boat, front toward +x. */
export function boat(k: Kit, x: number, z: number, c: number, ry = 0) {
  k.push(x, 0.1, z, ry);
  k.m.use({ c, r: 0.4 }).push(0, 0, 1).tilt(-Math.PI / 2).prism([[-2.6, 0], [2, 0], [3.6, 1], [2, 2], [-2.6, 2]], 0, 0.7).pop();
  k.box(-2.2, 0.7, -0.7, 3.8, 0.08, 1.4, S.woodHi, { bev: 0 });
  k.box(-1.6, 0.7, -0.6, 1.6, 1.3, 1.2, S.white);
  k.pop();
}
