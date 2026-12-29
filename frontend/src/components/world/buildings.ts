// The nine buildings of the hidden level (phase 26; rebuilt in phase 27).
// Each is clearly bigger than the last, with its own outline, materials and
// one moving detail, and each arrives in sections from the ground up. Every
// one has a sign for the cloth.
import { Box3, Group, Vector3, type Object3D } from "three";
import { BRICK, Kit, S, lampGlass, litPane, piece, surf, type Tap, type Tone } from "./kit";
import { PAT, type Surf } from "./mesher";
import { People, Puffs, barrel, bench, bicycle, bush, carInto, CAR_COLOURS, crate, emblem, flag, fountain, heap, packet, sack, tree, van, weeds, type P3 } from "./props";

export { BUILDING_LOW, BUILDING_NAMES, buildingFor } from "../../lib/skyline";

export type StallVersion = 1 | 2 | 3;

export interface Built {
  group: Group;
  /** Bottom to top: how it arrives. */
  sections: Group[];
  taps: Tap[];
  lamps: Vector3[];
  door: Vector3; // where the path arrives
  /** The footprint on the ground (x0, z0, x1, z1), kept clear of everything else. */
  foot: [number, number, number, number];
  height: number;
  /** How wide the view should be, half of it (for framing). */
  radius: number;
  /** How far the camera looks down, in degrees. */
  pitch: number;
  /** The sign board (covered by a cloth until the end): centre x, bottom y, front z, size. */
  sign: { x: number; y: number; z: number; w: number; h: number };
  /** The roof upgrade stands here. */
  roof: Vector3;
  /** There are boards on the roof for it. */
  deck?: boolean;
  tick?: (t: number) => void;
  /** The shed's crooked sign: any answer on the first question straightens it. */
  crooked?: Object3D;
  /** The shed only: what each question's answer mends (shown), and what it replaces (hidden). */
  repairs?: { good: Object3D; bad?: Object3D }[];
  /** Where people walk, if not just along the front. */
  doorPivot?: Group;
  /** Real water in its grounds: the middle, half its width and depth (depth 0: a round one) and how high it lies. */
  pools?: { x: number; z: number; w: number; d: number; y: number }[];
  person?: People;
}

type Hole = [number, number, number, number]; // x0, x1, y0, y1

/** A wall facing +z (its face at z + depth), with openings. Runs along x. */
export function wall(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, depth: number, tone: Tone, holes: Hole[] = []) {
  const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h[0], h[1]])])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b);
  k.m.use(surf(tone));
  let run: { x: number; w: number; cuts: string; ys: [number, number][] } | null = null;
  const flush = () => {
    if (run) for (const [a, b] of run.ys) k.m.box(run.x, a, z, run.w, b - a, depth, 0);
    run = null;
  };
  for (let i = 0; i < xs.length - 1; i++) {
    const mid = (xs[i] + xs[i + 1]) / 2;
    const gaps = holes.filter((h) => mid > h[0] && mid < h[1]).sort((a, b) => a[2] - b[2]);
    const ys: [number, number][] = [];
    let y = y0;
    for (const g of gaps) {
      if (g[2] > y) ys.push([y, g[2]]);
      y = g[3];
    }
    if (y < y1) ys.push([y, y1]);
    const cuts = JSON.stringify(ys);
    if (run && (run as { cuts: string }).cuts === cuts) (run as { w: number }).w = xs[i + 1] - (run as { x: number }).x;
    else {
      flush();
      run = { x: xs[i], w: xs[i + 1] - xs[i], cuts, ys };
    }
  }
  flush();
}

/** The sign: a board in a frame with small lamps leaning over it. The cloth or the name goes on its face. */
function signBoard(k: Kit, s: Built["sign"], lamps = 2) {
  const x = s.x - s.w / 2;
  k.box(x - 0.18, s.y - 0.18, s.z - 0.34, s.w + 0.36, s.h + 0.36, 0.26, S.blueDark, { bev: 0.08 });
  k.box(x, s.y, s.z - 0.12, s.w, s.h, 0.12, S.white, { bev: 0.03 });
  const e = Math.min(1.1, s.h * 0.62);
  emblem(k, x + e * 0.35, s.y + s.h + 0.16, s.z - 0.2, e);
  for (let i = 0; i < lamps; i++) {
    const lx = x + (s.w * (i + 0.5)) / lamps;
    k.rod([lx, s.y + s.h + 0.1, s.z - 0.2], [lx, s.y + s.h + 0.62, s.z + 0.35], 0.05, S.iron, 6);
    k.rod([lx, s.y + s.h + 0.62, s.z + 0.35], [lx, s.y + s.h + 0.45, s.z + 0.62], 0.05, S.iron, 6);
    k.cyl(lx, s.y + s.h + 0.24, s.z + 0.66, 0.24, 0.24, S.iron, { seg: 10, top: 0.09 });
    k.m.use(lampGlass()).cyl(lx, s.y + s.h + 0.16, s.z + 0.66, 0.17, 0.1, 10);
  }
}

function done(k: Kit, names: string[], rest: Omit<Built, "group" | "sections" | "taps" | "lamps">): Built {
  const { group, sections } = k.finish();
  return { group, sections: names.map((n) => sections.get(n)).filter((g): g is Group => !!g), taps: k.taps, lamps: k.lamps, ...rest };
}

/** A gutter along the eaves with a pipe down one end. */
/** A framed picture on a wall facing the front: a poster, or shelves of goods. */
function picture(k: Kit, x: number, y: number, z: number, w: number, h: number, kind: "poster" | "goods" = "poster", frame: Tone = S.woodDark) {
  k.box(x - 0.1, y - 0.1, z, w + 0.2, h + 0.2, 0.08, frame, { bev: 0 });
  k.m.use(kind === "poster" ? { c: 0xffffff, r: 0.8, p: PAT.poster } : { c: 0xffffff, r: 0.5, p: PAT.goods, g: 0xffb45a, at: 0.26 }).quad([x, y, z + 0.1], [x + w, y, z + 0.1], [x + w, y + h, z + 0.1], [x, y + h, z + 0.1]);
}

/** Roof machines: a grey box with a fan and louvres, on two rails. */
function aircon(k: Kit, x: number, y: number, z: number, w = 2.2, d = 1.8) {
  for (const q of [0.15, d - 0.35]) k.box(x - 0.1, y, z + q, w + 0.2, 0.18, 0.2, S.iron, { bev: 0 });
  k.box(x, y + 0.18, z, w, 1.3, d, S.steel, { bev: 0.05 });
  for (let i = 0; i < 4; i++) k.box(x + 0.15, y + 0.4 + i * 0.25, z + d, w - 0.3, 0.1, 0.06, S.dark, { bev: 0 });
  k.cyl(x + w / 2, y + 1.48, z + d / 2, Math.min(w, d) * 0.36, 0.1, S.dark, { seg: 16 });
}

function gutter(k: Kit, x0: number, x1: number, y: number, z: number, pipe: "left" | "right" | "none" = "right", foot = 0) {
  k.rod([x0, y, z], [x1, y, z], 0.14, S.steel, 8);
  if (pipe === "none") return;
  const x = pipe === "right" ? x1 - 0.25 : x0 + 0.25;
  k.rod([x, y, z], [x, y - 0.7, z - 0.32], 0.1, S.steel, 8);
  k.rod([x, y - 0.7, z - 0.32], [x, foot + 0.3, z - 0.32], 0.1, S.steel, 8);
  k.rod([x, foot + 0.3, z - 0.32], [x, foot + 0.1, z], 0.1, S.steel, 8);
}

// ---------- 0: the broken-down shed ----------

function shed(): Built {
  const k = new Kit(41);
  const W = 9;
  const D = 6.6;
  const x0 = -W / 2;
  const x1 = W / 2;
  const z1 = 1.6;
  const z0 = z1 - D;
  k.layer("a");
  k.pad(x0, z0, x1, z1, { spread: 1.8, k: 0.6 });
  // It stands on old bricks and a rotten sill, over bare trodden earth.
  k.m.use(S.soil).cyl(0.4, 0.012, z1 + 1.6, 4.3, 0.03, 20);
  for (const x of [x0 + 0.2, -1.6, 1.4, x1 - 1.1]) k.box(x, 0, z1 - 0.75, 1.0, 0.4, 0.7, S.brick);
  k.box(x0 - 0.1, 0.36, z1 - 0.7, W + 0.2, 0.3, 0.7, S.woodDark);
  // Upright planks: each its own width, height and lean. One is missing.
  const plank = (x: number, w: number, y: number, h: number, z: number, i: number) => {
    k.m.use(i % 3 === 0 ? S.woodOld : i % 3 === 1 ? S.wood : { ...S.woodOld, c: 0x8d7359 }, 0.12);
    k.m.push(x + w / 2, y, z).tilt(0, ((i * 37) % 7 - 3) * 0.006).box(-w / 2 + 0.025, 0, -0.14, w - 0.05, h, 0.28, 0.035).pop();
  };
  let x = x0;
  let i = 0;
  while (x < x1 - 0.1) {
    const w = Math.min(0.72 + ((i * 53) % 5) * 0.07, x1 - x);
    const mid = x + w / 2;
    const door = mid > -1.25 && mid < 1.1;
    const win = mid > 2.0 && mid < 3.5;
    const gone = i === 1;
    if (!door && !gone) {
      if (win) {
        plank(x, w, 0.6, 1.5, z1 - 0.2, i);
        plank(x, w, 3.7, 1.15, z1 - 0.2, i);
      } else plank(x, w, 0.55, 4.25 - ((i * 29) % 4) * 0.08, z1 - 0.2, i);
    }
    if (gone) plank(x + 0.05, w, 2.6, 2.2, z1 - 0.2, i);
    x += w;
    i++;
  }
  k.box(x0 + 0.15, 0.6, z1 - 0.9, W - 0.3, 4.1, 0.1, S.black, { bev: 0 }); // the dark inside
  for (let z = z0, j = 0; z < z1 - 0.5; z += 0.8, j++) {
    k.m.use(j % 2 ? S.woodOld : S.wood, 0.14).box(x1 - 0.28, 0.5, z + 0.02, 0.28, 4.2 - (j % 3) * 0.07, 0.76, 0.035);
    k.m.use(j % 2 ? S.wood : S.woodOld, 0.14).box(x0, 0.5, z + 0.02, 0.28, 4.2, 0.76, 0.035);
  }
  k.box(x0, 0.5, z0, W, 4.4, 0.28, S.woodOld);
  for (const px of [x0 - 0.06, x1 - 0.34]) k.box(px, 0.3, z1 - 0.42, 0.4, 4.6, 0.46, S.woodDark);
  // The window (its crack and the board nailed over it are a repair, below).
  k.window(2.0, 2.15, z1 - 0.02, 1.5, 1.5, S.woodOld, { bars: 0, rows: 0, head: false, at: 0.2 });
  // A low door of four boards with a Z of battens, hanging a little open.
  k.box(-1.35, 0.5, z1 - 0.35, 0.2, 3.7, 0.42, S.woodDark);
  k.box(1.1, 0.5, z1 - 0.35, 0.2, 3.7, 0.42, S.woodDark);
  k.box(-1.35, 4.05, z1 - 0.35, 2.65, 0.26, 0.42, S.woodDark);
  k.layer("b");
  // The roof: two bent sheets of tin on rafters, a rusty patch and a hole.
  const ry = 4.75;
  for (let q = 0; q < 5; q++) k.m.use(S.woodDark).push(x0 + 0.2 + q * 2.1, ry + 0.02, z1 + 0.55).tilt(0.21).box(0, -0.12, -D - 1.3, 0.2, 0.24, D + 1.6, 0.02).pop();
  const sheet = (sx: number, w: number, dy: number, lean: number, tone: Surf, len = D + 1.7) =>
    k.m.use(tone).push(sx, ry + 0.24 + dy, z1 + 0.75).tilt(0.21, lean).box(0, -0.05, -len, w, 0.1, len, 0.02).pop();
  sheet(x0 - 0.55, 3.5, 0, 0.012, S.tin);
  sheet(x0 + 2.8, 3.4, 0.09, -0.02, { ...S.tin, c: 0x7d828a });
  sheet(x0 + 6.0, 3.6, 0.02, 0.022, S.tin);
  sheet(x0 + 4.1, 1.9, 0.24, -0.09, S.rust, 2.6);
  k.box(x0 + 7.0, ry + 1.2, z1 - 3.4, 0.9, 0.42, 0.7, S.brick, { studs: true }); // a brick holding the tin down
  k.m.use(S.tyre).push(x0 + 2.2, ry + 1.05, z1 - 3.0).tilt(Math.PI / 2 + 0.21).torus(0, 0, 0, 0.5, 0.2, 18, 8).pop();
  // A gutter along the front edge, tied up with wire, running into the barrel.
  k.box(x0 - 0.5, ry - 0.06, z1 + 0.78, 9.6, 0.2, 0.26, S.rust, { bev: 0 });
  for (let i = 0; i < 5; i++) k.box(x0 + 0.1 + i * 2.1, ry - 0.1, z1 + 0.74, 0.08, 0.34, 0.34, S.iron, { bev: 0 });
  // The long side: old notices, a shelf of tins, a saw, stacked firewood.
  k.onWall(1, x0, x1, z0, z1, (len) => {
    picture(k, 0.75, 1.9, 0.06, 1.25, 1.6);
    picture(k, 2.2, 2.2, 0.06, 0.95, 1.2);
    k.box(len - 2.6, 2.7, 0, 1.9, 0.12, 0.5, S.wood, { bev: 0 });
    for (let i = 0; i < 4; i++) k.cyl(len - 2.35 + i * 0.44, 2.82, 0.26, 0.16, 0.4, { c: [0xd8432f, 0x2f6fe0, 0xf0c040, 0x9aa3ad][i], r: 0.4 }, { seg: 10 });
    for (let y = 0; y < 3; y++) for (let i = 0; i < 6 - y; i++) k.m.use(i % 2 ? S.wood : S.trunk).push(len - 2.9 + i * 0.42 + y * 0.21, 0.24 + y * 0.36, 0.1).tilt(Math.PI / 2).cyl(0, 0, 0, 0.2, 0.9, 8).pop();
  });
  // Its bits and pieces.
  k.layer("c");
  barrel(k, x0 - 1.1, z1 - 0.6);
  crate(k, x1 + 0.5, 0, z1 - 1.8, 1.7, 1.2, 1.5);
  k.cyl(x1 + 1.0, 0, z1 + 0.4, 0.4, 0.75, S.rust, { seg: 14, top: 0.5 });
  k.rod([x1 + 0.52, 0.75, z1 + 0.4], [x1 + 1.0, 1.25, z1 + 0.4], 0.03, S.iron, 5);
  k.rod([x1 + 1.0, 1.25, z1 + 0.4], [x1 + 1.48, 0.75, z1 + 0.4], 0.03, S.iron, 5);
  k.rod([x0 + 0.4, 0, z1 + 1.0], [x0 + 0.1, 4.1, z1 + 0.16], 0.075, S.woodHi, 7); // a broom against the wall
  k.box(x0 + 0.02, 0, z1 + 0.72, 0.85, 0.5, 0.42, { c: 0xc9a24a, r: 0.95 });
  k.box(1.75, 4.0, z1, 0.12, 0.35, 0.3, S.iron); // the lamp's bracket
  k.rod([1.81, 4.2, z1 + 0.1], [1.81, 4.3, z1 + 0.75], 0.045, S.iron, 5);
  k.cyl(1.81, 3.92, z1 + 0.75, 0.36, 0.28, S.iron, { seg: 12, top: 0.08 });
  k.lampBulb(1.81, 3.86, z1 + 0.75, 0.19);
  k.tap("door", [-1.2, 0.5, z1 - 0.3, 1.1, 4.1, z1 + 0.6]);
  k.tap("crate", [x1 + 0.5, 0, z1 - 1.8, x1 + 2.2, 1.3, z1 - 0.3]);
  const sign = { x: -0.5, y: 4.55, z: z1 + 1.0, w: 4.6, h: 1.35 };
  const out = done(k, ["a", "b", "c"], { door: new Vector3(0, 0, z1 + 0.6), foot: [x0 - 2, z0 - 0.5, x1 + 2.6, z1 + 0.6], radius: 11, height: 7.8, pitch: 8, roof: new Vector3(1.6, 5.9, -1.6), sign });
  const pivot = new Group();
  pivot.position.set(-1.12, 0.55, z1 - 0.02);
  pivot.add(
    piece((p) => {
      for (let b = 0; b < 4; b++) p.m.use(b % 2 ? S.woodOld : S.wood, 0.1).box(b * 0.55 + 0.015, 0.02 + (b % 2) * 0.05, -0.09, 0.52, 3.38 - (b % 2) * 0.08, 0.18, 0.03);
      p.box(0.05, 0.5, 0.09, 2.1, 0.32, 0.1, S.woodDark, { bev: 0.02 });
      p.box(0.05, 2.6, 0.09, 2.1, 0.32, 0.1, S.woodDark, { bev: 0.02 });
      p.m.use(S.woodDark).push(1.1, 1.7, 0.09).tilt(0, 0.78).box(-1.35, -0.14, 0, 2.7, 0.28, 0.09, 0.02).pop();
      p.box(1.86, 1.55, 0.09, 0.16, 0.5, 0.12, S.rust, { bev: 0 });
      p.box(-0.08, 0.58, 0.18, 0.6, 0.12, 0.05, S.rust, { bev: 0 });
      p.box(-0.08, 2.68, 0.18, 0.6, 0.12, 0.05, S.rust, { bev: 0 });
    })
  );
  pivot.rotation.y = -0.22;
  const board = piece((p) => {
    p.box(-sign.w / 2 - 0.12, -0.1, -0.2, sign.w + 0.24, sign.h + 0.2, 0.16, S.woodDark, { bev: 0.04 });
    for (let b = 0; b < 3; b++) p.m.use({ c: 0xe9e2d0, r: 0.8, p: PAT.wood }, 0.05).box(-sign.w / 2, (b * sign.h) / 3 + 0.02, -0.05, sign.w, sign.h / 3 - 0.04, 0.06, 0.02);
    p.rod([-1.7, sign.h, -0.1], [-1.5, sign.h + 0.6, -0.2], 0.03, S.iron, 5);
    p.rod([1.7, sign.h, -0.1], [1.5, sign.h + 0.6, -0.2], 0.03, S.iron, 5);
  });
  board.position.set(sign.x, sign.y, sign.z);
  board.rotation.z = -0.12;
  out.group.add(pivot, board);
  // Five small jobs, one for each question: a 25 mends one and changes nothing
  // else. New wood is pale and new tin is bright, so each mend can be seen.
  const fresh: Surf = { c: 0xe0ab66, r: 0.75, p: PAT.wood };
  const nail = (p: Kit, x: number, y: number, z: number) => p.ball(x, y, z, 0.05, S.steel);
  const bad = [
    piece((p) => p.m.use(S.rust).push(x0 + 0.6, ry + 0.75, z1 - 2.0).tilt(0.24, 0.05).box(0, 0, -1.6, 1.4, 0.07, 1.7, 0.01).pop()),
    undefined,
    piece((p) => {
      p.rod([2.2, 2.4, z1 + 0.05], [2.9, 3.1, z1 + 0.05], 0.018, S.white, 4);
      p.rod([2.9, 3.1, z1 + 0.05], [3.25, 2.7, z1 + 0.05], 0.018, S.white, 4);
      p.m.use(S.woodOld).push(2.75, 2.9, z1 + 0.22).tilt(0, 0.5).box(-1.15, -0.16, 0, 2.3, 0.32, 0.12, 0.03).pop();
    }),
    undefined,
    piece((p) => {
      for (const [wx, wz, q] of [[x0 - 0.4, z1 + 0.5, 1.1], [x0 + 2.0, z1 + 0.35, 0.8], [x1 - 0.8, z1 + 0.4, 1], [x1 + 0.4, z1 - 3, 1.3], [x0 - 0.5, z1 - 3.4, 1.4], [x1 + 2.6, z1 - 0.6, 0.9], [-2.4, z1 + 2.8, 0.7], [3.1, z1 + 3.0, 0.7]]) weeds(p, wx, wz, q);
    }),
  ];
  const good = [
    piece((p) => {
      // A new sheet of tin over the rust.
      p.m.use({ c: 0xd6dde4, r: 0.32, m: 0.7 }).push(x0 + 0.3, ry + 0.8, z1 - 0.9).tilt(0.21, 0.012).box(0, 0, -2.6, 2.2, 0.08, 2.7, 0.015);
      for (const nx of [0.2, 1.1, 2.0]) for (const nz of [-2.4, -0.1]) p.m.use(S.brass).ball(nx, 0.1, nz, 0.07, 0.05, 0.07, 8, 6);
      p.m.pop();
    }),
    piece((p) => {
      // The missing plank, replaced.
      p.box(x0 + 0.62, 0.55, z1 - 0.3, 0.82, 4.15, 0.3, fresh, { bev: 0.035 });
      for (const y of [0.9, 2.6, 4.3]) for (const dx of [0.85, 1.22]) nail(p, x0 + dx, y, z1 + 0.02);
    }),
    piece((p) => {
      // The window: a new pane in a painted frame, and a pot on the sill.
      for (const [bx, by, bw, bh] of [[1.94, 2.08, 1.62, 0.14], [1.94, 3.56, 1.62, 0.14], [1.94, 2.08, 0.14, 1.62], [3.42, 2.08, 0.14, 1.62], [2.69, 2.1, 0.1, 1.56], [1.98, 2.84, 1.54, 0.1]]) p.box(bx, by, z1 + 0.02, bw, bh, 0.14, S.white, { bev: 0.02 });
      p.cyl(2.35, 2.2, z1 + 0.32, 0.16, 0.28, { c: 0xb8532f, r: 0.8 }, { seg: 12, top: 0.2 });
      p.m.use(S.leaf).ball(2.35, 2.66, z1 + 0.32, 0.24, 0.24, 0.24, 10, 8).use({ c: 0xe8432e, r: 0.7 }).ball(2.42, 2.86, z1 + 0.38, 0.12, 0.12, 0.12, 8, 6);
    }),
    piece((p) => {
      // The door: one new board, two hinges and a handle.
      p.box(0.56, 0.02, 0.0, 0.54, 3.4, 0.13, fresh, { bev: 0.03 });
      for (const y of [0.6, 2.72]) p.box(-0.06, y, 0.2, 0.95, 0.14, 0.06, S.brass, { bev: 0.01 });
      p.rod([1.94, 1.5, 0.3], [1.94, 2.05, 0.3], 0.05, S.brass, 8);
    }),
    piece((p) => {
      // The yard: weeds gone, three stepping stones and a tub of flowers.
      for (const [sx, sz, r] of [[0.1, z1 + 1.3, 0.62], [0.5, z1 + 2.7, 0.56], [0.1, z1 + 4.0, 0.6]]) p.m.use({ c: 0xc9cdd2, r: 0.9 }).cyl(sx, 0.02, sz, r, 0.1, 12);
      p.planter(x1 - 1.9, z1 + 0.75, 1.7, 0.7, S.woodHi);
    }),
  ];
  good.forEach((g, q) => (q === 3 ? pivot : out.group).add(g));
  for (const g of bad) if (g) out.group.add(g);
  out.repairs = good.map((g, q) => ({ good: g, bad: bad[q] }));
  out.crooked = board;
  out.doorPivot = pivot;
  return out;
}

// ---------- 1: the market stall and its bicycle ----------

function stall(): Built {
  const k = new Kit(12);
  const W = 10;
  const x0 = -W / 2;
  const x1 = W / 2;
  const top = 3.1;
  k.layer("a");
  k.pad(x0, -1.8, x1, 2.4, { spread: 1.6, k: 0.6 });
  k.m.use(S.paving).box(x0 - 1.0, 0, -2.6, W + 2, 0.14, 6.4, 0.04);
  // The counter: framed planks, a thick worn top, a blue skirt.
  k.box(x0 + 0.2, 0.14, -0.9, W - 0.4, top - 0.2, 2.9, S.woodDark);
  for (let i = 0; i < 12; i++) k.m.use(i % 2 ? S.wood : { ...S.wood, c: 0xa87244 }, 0.08).box(x0 + 0.24 + i * 0.793, 0.3, 1.98, 0.77, top - 0.55, 0.12, 0.03);
  k.box(x0 + 0.1, 0.14, 1.95, W - 0.2, 0.32, 0.26, S.woodDark);
  k.box(x0 - 0.3, top, -1.3, W + 0.6, 0.3, 3.9, S.woodHi, { bev: 0.09 });
  k.box(x0 - 0.3, top - 0.22, 2.44, W + 0.6, 0.22, 0.16, S.blue);
  // Four posts and a rail at the back with hanging bunches.
  for (const px of [x0 + 0.1, x1 - 0.5]) {
    k.box(px, 0.14, -1.5, 0.4, 9.2, 0.4, S.wood);
    k.box(px, top + 0.3, 2.0, 0.34, 4.9, 0.34, S.wood);
    k.m.use(S.wood).push(px + 0.17, top + 4.0, 2.17).tilt(-0.72).box(-0.1, 0, -0.1, 0.2, 1.5, 0.2, 0.02).pop();
  }
  k.box(x0 + 0.1, 7.9, -1.42, W - 0.2, 0.3, 0.26, S.wood);
  k.layer("b");
  // What it sells: washing powder first, fruit and jars beside it.
  const t = top + 0.3;
  for (const [sx, n] of [[-4.5, 3], [-3.2, 3], [-1.9, 2]] as const)
    for (let i = 0; i < n; i++) packet(k, sx + (i % 2) * 0.05, t + i * 1.36, -0.5 + (n - i) * 0.02, 1.15, 1.34, 0.8);
  packet(k, -2.5, t, 0.9, 1.15, 1.34, 0.75);
  crate(k, -0.6, t, 0.5, 2.0, 0.62, 1.7);
  heap(k, -0.48, t + 0.62, 0.62, 1.76, 1.46, 0xe8542f, 0.23);
  crate(k, 1.55, t, 0.5, 2.0, 0.62, 1.7);
  heap(k, 1.67, t + 0.62, 0.62, 1.76, 1.46, 0xf2b93a, 0.23);
  for (let i = 0; i < 3; i++) {
    k.m.use({ c: [0xf5a83c, 0xa8d25a, 0xe05a4a][i], r: 0.25 }).cyl(0.0 + i * 0.95, t, -0.55, 0.36, 0.85, 14);
    k.cyl(0.0 + i * 0.95, t + 0.85, -0.55, 0.3, 0.2, S.white, { seg: 14 });
  }
  // A weighing scale with two brass pans.
  k.box(3.65, t, 0.2, 1.1, 0.22, 0.7, S.iron);
  k.cyl(4.2, t + 0.2, 0.55, 0.09, 1.25, S.brass, { seg: 10 });
  k.rod([3.5, t + 1.35, 0.55], [4.9, t + 1.35, 0.55], 0.05, S.brass, 6);
  for (const px of [3.5, 4.9]) {
    for (const d of [-0.28, 0.28]) k.rod([px, t + 1.35, 0.55], [px + d, t + 0.62, 0.55], 0.016, S.brass, 4);
    k.cyl(px, t + 0.54, 0.55, 0.2, 0.12, S.brass, { seg: 14, top: 0.4 });
  }
  for (let i = 0; i < 4; i++) {
    const hx = 1.0 + i * 1.0;
    k.rod([hx, 7.9, -1.25], [hx, 7.3, -1.25], 0.025, S.wood, 4);
    for (let j = 0; j < 5; j++) k.m.use({ c: i % 2 ? 0xf4efe6 : 0xc7463a, r: 0.5 }).ball(hx + (j % 2 ? 0.12 : -0.12), 7.25 - j * 0.23, -1.25, 0.17, 0.17, 0.17, 8, 6);
  }
  k.layer("c");
  k.awning(x0 - 0.7, 8.6, -1.6, W + 1.4, 5.1, 1.9, S.blue, S.white, 1.1);
  const sign = { x: 0, y: 8.85, z: -0.55, w: 7.4, h: 2.0 };
  for (const px of [-2.8, 2.6]) k.box(px, 8.4, -1.2, 0.24, 1.2, 0.24, S.woodDark);
  // A studded rail over the awning, price cards, and bills pasted on the counter.
  k.box(x0 - 0.7, 8.55, -1.75, W + 1.4, 0.3, 0.7, S.woodHi, { studs: true });
  for (const [px, c] of [[0.35, 0xfff3c4], [2.5, 0xfff3c4], [-2.0, 0xffffff]] as const) {
    k.box(px - 0.32, t + 0.5, 2.28, 0.64, 0.46, 0.05, { c, r: 0.8, p: PAT.none }, { bev: 0 });
    k.box(px - 0.2, t + 0.72, 2.33, 0.4, 0.07, 0.02, { c: 0xc7332a, r: 0.8, p: PAT.none }, { bev: 0 });
    k.box(px - 0.2, t + 0.59, 2.33, 0.26, 0.06, 0.02, S.dark, { bev: 0 });
  }
  picture(k, x0 + 0.95, 0.75, 2.1, 1.3, 1.7);
  picture(k, x1 - 3.7, 0.95, 2.1, 1.05, 1.4);
  signBoard(k, sign, 2);
  // A lantern under the awning's front edge.
  k.rod([0, 6.75, 2.6], [0, 6.1, 2.6], 0.03, S.iron, 5);
  k.cyl(0, 5.95, 2.6, 0.42, 0.26, S.iron, { seg: 8, top: 0.12 });
  k.lampBulb(0, 5.62, 2.6, 0.28);
  k.cyl(0, 5.15, 2.6, 0.3, 0.14, S.iron, { seg: 8 });
  for (let i = 0; i < 4; i++) k.rod([Math.cos(i * 1.57 + 0.78) * 0.33, 5.2, 2.6 + Math.sin(i * 1.57 + 0.78) * 0.33], [Math.cos(i * 1.57 + 0.78) * 0.36, 6.0, 2.6 + Math.sin(i * 1.57 + 0.78) * 0.36], 0.028, S.iron, 4);
  k.layer("d");
  sack(k, x1 + 1.3, 1.3);
  sack(k, x1 + 2.3, 0.7, 0, 0.9);
  k.m.use({ c: 0xf0dfae, r: 0.95 }).ball(x1 + 1.3, 1.2, 1.3, 0.26, 0.12, 0.26, 9, 5);
  k.cyl(x1 + 1.9, 0, 3.2, 0.68, 1.15, S.pot, { seg: 18, top: 0.86 });
  bush(k, x1 + 1.9, 3.2, 0.01);
  k.ball(x1 + 1.9, 2.0, 3.2, 1.0, S.leaf, 1.05);
  k.flowers(x1 + 1.3, 2.3, 2.7, 1.2, 1.0, 7);
  crate(k, x1 + 1.0, 0, -1.6, 1.8, 1.15, 1.6);
  crate(k, x1 + 1.15, 1.15, -1.5, 1.5, 1.0, 1.4);
  k.tap("awning", [x0 - 0.7, 6.6, 0, x1 + 0.7, 8.9, 3.6]);
  k.tap("packets", [-4.6, t, -0.6, -0.8, t + 4.1, 1.7]);
  k.tap("crate", [-0.6, t, 0.4, 3.6, t + 1.2, 2.3]);
  k.tap("plant", [x1 + 0.9, 0, 2.2, x1 + 2.9, 3.4, 4.2]);
  k.tap("crate", [x1 + 0.7, 0, -1.6, x1 + 2.9, 2.2, 1.9]);
  const out = done(k, ["a", "b", "c", "d"], { door: new Vector3(0, 0, 2.8), foot: [x0 - 7.4, -2.6, x1 + 3.2, 4], radius: 12.6, height: 11.6, pitch: 7.5, roof: new Vector3(0, 11, -1.1), sign });
  const bike = bicycle();
  bike.group.position.set(x0 - 6.6, 0, 1.7);
  bike.group.rotation.y = 0.12;
  out.group.add(bike.group);
  out.taps.push({ kind: "bell", obj: bike.bell, box: new Box3(new Vector3(x0 - 8.2, 0, 1), new Vector3(x0 - 0.6, 5, 2.4)) });
  return out;
}

// ---------- 2: the brick corner shop, with its van ----------

function cornerShop(): Built {
  const k = new Kit(23);
  const W = 14;
  const D = 8.4;
  const H = 10.8;
  const x0 = -W / 2;
  const x1 = W / 2;
  const z1 = 2;
  const z0 = z1 - D;
  k.layer("a");
  k.pad(x0, z0, x1, z1, { spread: 2, k: 0.6 });
  k.box(x0 - 0.35, 0, z0 - 0.35, W + 0.7, 0.42, D + 1.15, S.stone, { bev: 0.08 });
  const door: Hole = [-1.35, 1.35, 0.42, 4.9];
  const wl: Hole = [x0 + 0.95, -2.15, 1.55, 5.2];
  const wr: Hole = [2.15, x1 - 0.95, 1.55, 5.2];
  wall(k, x0, x1, 0.42, 6.0, z1 - 0.8, 0.8, S.brick, [door, wl, wr]);
  wall(k, x0, x1, 0.42, 6.0, z0, 0.6, S.brick);
  k.box(x0, 0.42, z0 + 0.6, 0.8, 5.58, D - 1.4, S.brick, { bev: 0 });
  k.box(x1 - 0.8, 0.42, z0 + 0.6, 0.8, 5.58, D - 1.4, S.brick, { bev: 0 });
  // Stone corners, a plinth and lintels.
  for (let i = 0; i < 5; i++) for (const cx of [x0 - 0.1, x1 - (i % 2 ? 1.1 : 0.75) + 0.1]) k.box(cx, 0.42 + i * 1.12, z1 - 0.7, i % 2 ? 1.1 : 0.75, 0.98, 0.82, S.stoneHi, { bev: 0.05 });
  // Inside, seen through the glass: a warm room, shelves and stacked packets.
  k.box(x0 + 0.8, 0.42, z0 + 0.6, W - 1.6, 0.1, D - 1.4, S.woodHi, { bev: 0 });
  k.box(x0 + 0.8, 0.5, z1 - 4.2, W - 1.6, 5.4, 0.2, { c: 0xf0d9ae, r: 0.8, g: 0x5a3c14, at: 0.3 }, { bev: 0 });
  for (const w of [wl, wr]) {
    k.box(w[0], 1.3, z1 - 2.3, w[1] - w[0], 0.16, 1.7, S.woodHi, { bev: 0 });
    let px = w[0] + 0.25;
    let n = 0;
    while (px < w[1] - 1.1) {
      packet(k, px, 1.46, z1 - 1.75, 1.0, 1.2, 0.6);
      if (n % 2 === 0) packet(k, px + 0.3, 2.66, z1 - 1.8, 1.0, 1.2, 0.6);
      px += 1.12;
      n++;
    }
    for (const sy of [2.6, 3.9]) {
      k.box(w[0], sy, z1 - 4.0, w[1] - w[0], 0.12, 0.7, S.wood, { bev: 0 });
      for (let q = 0; q < 6; q++) k.m.use({ c: [0xe05a4a, 0xf2b93a, 0x5aa9e6, 0x67b85a][(q + (sy > 3 ? 1 : 0)) % 4], r: 0.3 }).cyl(w[0] + 0.4 + q * 0.6, sy + 0.12, z1 - 3.65, 0.2, 0.62, 10);
    }
    k.window(w[0], w[2], z1 - 0.3, w[1] - w[0], w[3] - w[2], S.white, { bars: 2, rows: 0, clear: true, at: 0.3, glow: 0xffb45a });
    k.box(w[0] - 0.25, w[3], z1 - 0.1, w[1] - w[0] + 0.5, 0.5, 0.32, S.stoneHi);
    // A planted window box.
    k.box(w[0] + 0.1, 0.85, z1, w[1] - w[0] - 0.2, 0.56, 0.62, S.blueDark);
    k.flowers(w[0] + 0.3, 1.4, z1 + 0.12, w[1] - w[0] - 0.6, 0.35, 11);
    for (let q = 0; q < 5; q++) k.ball(w[0] + 0.55 + q * 0.75, 1.42, z1 + 0.3, 0.26, S.leaf, 0.7);
    k.tap("window", [w[0], w[2], z1 - 0.4, w[1], w[3], z1 + 0.2]);
  }
  k.box(door[0] - 0.3, 0.42, z1 - 0.45, 0.3, 4.75, 0.6, S.white);
  k.box(door[1], 0.42, z1 - 0.45, 0.3, 4.75, 0.6, S.white);
  k.box(door[0], 4.62, z1 - 0.45, 2.7, 0.55, 0.6, S.white);
  k.m.use(litPane(0.3)).box(door[0] + 0.15, 4.72, z1 - 0.1, 2.4, 0.34, 0.27, 0);
  k.box(-1.9, 0.0, z1 + 0.65, 3.8, 0.26, 1.0, S.stoneHi, { bev: 0.06 });
  k.layer("b");
  // Upstairs: three sash windows, a string course, the sign between.
  wall(k, x0, x1, 6.0, H, z1 - 0.8, 0.8, S.brick, []);
  k.box(x0, 6.0, z0, W, H - 6.0, D - 0.8, S.brick, { bev: 0 });
  for (const wx of [-5.4, -1.0, 3.4]) k.window(wx, 8.35, z1, 2.0, 2.15, S.white, { bars: 1, rows: 1 });
  k.onWall(1, x0, x1, z0, z1, (len) => {
    for (let i = 0; i < 2; i++) k.window(1.2 + i * 3.8, 8.35, 0, 1.9, 2.15, S.white, { bars: 1, rows: 1 });
    k.window(len - 3.6, 2.0, 0, 2.2, 2.4, S.white, { bars: 1, rows: 1 });
  });
  const sign = { x: 0, y: 5.85, z: z1 + 0.42, w: 9.6, h: 1.7 };
  signBoard(k, sign, 3);
  k.layer("c");
  // The cornice, parapet, chimney, gutter and an aerial.
  k.box(x0 - 0.45, H, z0 - 0.45, W + 0.9, 0.42, D + 0.9, S.stoneHi, { bev: 0.1 });
  for (let q = 0; q < 17; q++) k.box(x0 - 0.1 + q * 0.87, H - 0.36, z1, 0.38, 0.36, 0.34, S.stoneHi);
  k.box(x0 - 0.2, H + 0.42, z1 - 0.6, W + 0.4, 1.0, 0.8, S.brick, { bev: 0.04 });
  k.box(x0 - 0.35, H + 1.42, z1 - 0.72, W + 0.7, 0.26, 1.04, S.stoneHi, { studs: true });
  for (const sx of [x0 - 0.2, x1 - 0.4]) {
    k.box(sx, H + 0.42, z0 - 0.2, 0.6, 1.0, D - 0.4, S.brick, { bev: 0 });
    k.box(sx - 0.12, H + 1.42, z0 - 0.3, 0.84, 0.24, D - 0.3, S.stoneHi);
  }
  k.box(x0, H + 0.42, z0, W, 0.12, D - 0.6, S.dark, { bev: 0 });
  k.box(x1 - 4.2, H + 0.42, z0 + 1.2, 1.8, 3.4, 1.8, S.brick);
  k.box(x1 - 4.4, H + 3.82, z0 + 1.0, 2.2, 0.34, 2.2, S.stoneHi);
  for (const cx of [x1 - 3.75, x1 - 2.85]) k.cyl(cx, H + 4.1, z0 + 2.1, 0.32, 0.8, S.pot, { seg: 12, top: 0.26 });
  gutter(k, x1 + 0.28, x1 + 0.28, H, z1 - 1, "none");
  k.rod([x1 + 0.18, H, z1 - 0.95], [x1 + 0.18, 0.4, z1 - 0.95], 0.11, S.steel, 8);
  k.awning(x0 + 0.35, 5.72, z1 + 0.02, 4.9, 2.3, 1.0, S.blue, S.white, 0.95);
  k.awning(x1 - 5.25, 5.72, z1 + 0.02, 4.9, 2.3, 1.0, S.blue, S.white, 0.95);
  k.layer("d");
  k.streetLamp(x0 - 2.4, z1 + 3.4, 6.6);
  crate(k, x1 - 4.4, 0.0, z1 + 1.4, 1.8, 1.2, 1.4);
  heap(k, x1 - 4.28, 1.2, z1 + 1.52, 1.56, 1.16, 0x7dbb3c, 0.2);
  crate(k, x1 - 2.4, 0.0, z1 + 1.4, 1.8, 1.2, 1.4);
  heap(k, x1 - 2.28, 1.2, z1 + 1.52, 1.56, 1.16, 0xe8542f, 0.2);
  k.topiary(-2.3, z1 + 1.35, 0.95);
  // A chalk board on the pavement.
  k.m.use(S.woodHi).push(-4.2, 0, z1 + 2.2, 0.25).tilt(-0.16).box(-0.7, 0, 0, 1.4, 2.0, 0.1, 0.03).pop();
  k.m.use({ c: 0x23303a, r: 0.9 }).push(-4.2, 0, z1 + 2.2, 0.25).tilt(-0.16).box(-0.58, 0.3, 0.08, 1.16, 1.55, 0.05, 0).pop();
  for (let q = 0; q < 3; q++) k.m.use(S.white).push(-4.2, 0, z1 + 2.2, 0.25).tilt(-0.16).box(-0.4, 1.45 - q * 0.36, 0.135, 0.8 - q * 0.2, 0.07, 0.02, 0).pop();
  k.tap("awning", [x0 + 0.3, 4.6, z1, x1 - 0.3, 5.9, z1 + 2.4]);
  k.tap("door", [door[0], 0.42, z1 - 0.6, door[1], 4.6, z1 + 0.3]);
  k.tap("crate", [x1 - 4.4, 0, z1 + 1.3, x1 - 0.6, 1.8, z1 + 2.9]);
  k.tap("plant", [-3.1, 0, z1 + 0.6, -1.5, 3, z1 + 2.2]);
  const out = done(k, ["a", "b", "c", "d"], { door: new Vector3(0, 0, z1 + 1.8), foot: [x0 - 3, z0 - 0.5, x1 + 5.6, z1 + 3], radius: 14, height: H + 4.6, pitch: 7.5, roof: new Vector3(-1.5, H + 0.5, z0 + 3), sign });
  const pivot = new Group();
  pivot.position.set(door[0] + 0.04, 0.44, z1 - 0.16);
  pivot.add(
    piece((p) => {
      p.box(0, 0, -0.1, 2.6, 4.12, 0.22, S.blue, { bev: 0.04 });
      p.box(0.35, 1.9, 0.1, 1.9, 1.85, 0.06, S.white, { bev: 0.02 });
      p.m.use(litPane(0.3)).box(0.47, 2.02, 0.13, 1.66, 1.61, 0.05, 0);
      p.box(1.24, 2.0, 0.16, 0.1, 1.65, 0.05, S.white, { bev: 0 });
      p.box(0.35, 0.35, 0.1, 1.9, 1.2, 0.06, S.blueDark, { bev: 0.03 });
      p.ball(2.3, 1.75, 0.24, 0.13, S.brass);
      p.box(1.0, 1.66, 0.12, 0.6, 0.12, 0.06, S.brass, { bev: 0 });
    })
  );
  out.group.add(pivot);
  out.doorPivot = pivot;
  const v = van();
  v.position.set(x1 + 3.4, 0, z1 - 3.4);
  v.rotation.y = -Math.PI / 2;
  v.scale.setScalar(1.12);
  out.group.add(v);
  out.taps.push({ kind: "car", obj: v, box: new Box3(new Vector3(x1 + 1.9, 0, z1 - 7), new Vector3(x1 + 4.9, 4.2, z1 + 0.2)) });
  out.tick = (t) => (v.position.y = Math.abs(Math.sin(t * 9)) * 0.02);
  return out;
}

// ---------- 3: the three-floor store ----------

function store(): Built {
  const k = new Kit(53);
  const W = 21;
  const D = 11.5;
  const fh = 4.5;
  const g0 = 0.5;
  const x0 = -W / 2;
  const x1 = W / 2;
  const z1 = 2;
  const z0 = z1 - D;
  const names = ["f0", "f1", "f2", "top", "out"];
  k.layer("f0");
  k.pad(x0, z0, x1, z1 + 1, { spread: 2.2, k: 0.6 });
  k.box(x0 - 0.5, 0, z0 - 0.5, W + 1, g0, D + 1.6, S.stone, { bev: 0.08 });
  // The ground floor: stone piers, tall show windows with goods on stands.
  const openings: Hole[] = [];
  for (const wx of [x0 + 0.9, x0 + 4.7, x1 - 8.2 + 0.0, x1 - 4.4]) openings.push([wx, wx + 3.5, g0 + 0.55, g0 + 4.0]);
  const doorHole: Hole = [-2.0, 2.0, g0, g0 + 4.1];
  wall(k, x0, x1, g0, g0 + 5.0, z1 - 0.7, 0.7, S.stoneHi, [...openings, doorHole]);
  k.box(x0, g0, z0, W, 5.0, 0.6, S.stoneHi, { bev: 0 });
  for (const sx of [x0, x1 - 0.7]) k.box(sx, g0, z0 + 0.6, 0.7, 5.0, D - 1.3, S.stoneHi, { bev: 0 });
  k.box(x0 + 0.7, g0, z1 - 4.2, W - 1.4, 4.8, 0.2, { c: 0xf6e3bd, r: 0.8, g: 0x6a4818, at: 0.28 }, { bev: 0 });
  k.box(x0 + 0.7, g0, z1 - 4.0, W - 1.4, 0.1, 3.4, S.woodHi, { bev: 0 });
  openings.forEach((o, i) => {
    const cx = (o[0] + o[1]) / 2;
    k.box(o[0] + 0.1, g0 + 0.1, z1 - 2.6, 3.3, 0.5, 1.8, S.blueDark, { bev: 0 });
    picture(k, o[0] + 0.1, g0 + 0.9, z1 - 3.95, 3.3, 3.2, "goods", S.woodHi);
    if (i % 2 === 0) {
      for (let q = 0; q < 3; q++) packet(k, cx - 1.6 + q * 1.1, g0 + 0.6, z1 - 1.9, 1.0, 1.25, 0.6);
      for (let q = 0; q < 2; q++) packet(k, cx - 1.05 + q * 1.1, g0 + 1.85, z1 - 1.95, 1.0, 1.25, 0.6);
    } else {
      // A dressmaker's dummy and a lamp.
      for (const q of [-0.75, 0.75]) {
        k.cyl(cx + q, g0 + 0.6, z1 - 1.6, 0.34, 0.08, S.brass, { seg: 14 });
        k.cyl(cx + q, g0 + 0.66, z1 - 1.6, 0.05, 0.8, S.brass, { seg: 6 });
        k.m.use({ c: q < 0 ? 0xe0584a : 0x2f6fe0, r: 0.7 }).cyl(cx + q, g0 + 1.3, z1 - 1.6, 0.5, 0.75, 14, 0.24);
        k.m.use({ c: q < 0 ? 0xe0584a : 0x2f6fe0, r: 0.7 }).cyl(cx + q, g0 + 2.02, z1 - 1.6, 0.25, 0.62, 14, 0.36);
        k.ball(cx + q, g0 + 2.72, z1 - 1.6, 0.13, S.woodHi);
      }
    }
    k.window(o[0], o[2], z1 - 0.28, 3.5, o[3] - o[2], S.dark, { bars: 1, rows: 0, clear: true, sill: false, head: false, at: 0.26 });
    k.box(o[0] - 0.1, g0 + 0.2, z1 - 0.05, 3.7, 0.35, 0.3, S.stone);
    k.tap("window", [o[0], o[2], z1 - 0.4, o[1], o[3], z1 + 0.2]);
    k.awning(o[0] - 0.12, g0 + 4.55, z1 + 0.04, 3.74, 1.7, 0.75, i % 2 ? S.white : S.blue, i % 2 ? S.blue : S.white, 0.75);
  });
  for (const px of [x0 - 0.05, x0 + 4.35, x1 - 4.65, x1 - 0.65]) k.box(px, g0, z1 - 0.05, 0.42, 4.7, 0.25, S.white, { bev: 0.05 });
  // The entrance: bronze double doors under a glass canopy on two columns.
  k.box(-2.0, g0, z1 - 1.1, 4.0, 4.1, 0.15, S.dark, { bev: 0 });
  k.door(-1.6, g0, z1 - 0.7, 3.2, 3.5, S.blue, { frame: S.brass, glass: true, double: true, step: false });
  k.box(-3.2, 0, z1 + 1.05, 6.4, 0.25, 1.4, S.stoneHi, { bev: 0.06 });
  k.box(-2.9, 0, z1 + 0.85, 5.8, g0, 0.9, S.stoneHi, { bev: 0.06 });
  for (const cx of [-2.75, 2.75]) {
    k.cyl(cx, 0.25, z1 + 1.7, 0.48, 0.4, S.white, { seg: 18, top: 0.36 });
    k.cyl(cx, 0.6, z1 + 1.7, 0.3, 4.3, S.white, { seg: 18, top: 0.26 });
    k.cyl(cx, 4.85, z1 + 1.7, 0.28, 0.34, S.white, { seg: 18, top: 0.46 });
  }
  k.box(-3.5, 5.15, z1 - 0.05, 7.0, 0.42, 2.5, S.white, { studs: true, bev: 0.07 });
  k.box(-3.55, 5.02, z1 - 0.05, 7.1, 0.16, 2.56, S.brass, { bev: 0.03 });
  for (let f = 1; f < 3; f++) {
    k.layer(`f${f}`);
    const y = g0 + 5.0 + (f - 1) * fh;
    k.box(x0, y, z0, W, fh, D, S.stoneHi, { bev: 0 });
    k.box(x0 - 0.28, y - 0.08, z0 - 0.28, W + 0.56, 0.4, D + 0.56, S.white, { bev: 0.09 });
    const n = 6;
    for (let i = 0; i < n; i++) {
      const wx = x0 + 0.95 + i * ((W - 1.9) / n) + 0.35;
      k.window(wx, y + 0.85, z1, 2.45, 2.9, S.white, { bars: 1, rows: 1 });
      if (f === 2) k.gable(wx - 0.2, y + 4.02, z1 - 0.05, 2.85, 0.55, 0.42, S.white);
      if (f === 1 && (i === 0 || i === n - 1 || i === 2 || i === 3)) {
        k.box(wx - 0.35, y + 0.35, z1, 3.15, 0.24, 1.05, S.white, { bev: 0.05 });
        k.push(0, 0, z1 + 0.92);
        k.railing(wx - 0.25, y + 0.58, 0, wx + 2.7, S.iron, { h: 0.95, gap: 0.33 });
        k.pop();
        for (let q = 0; q < 3; q++) k.ball(wx + 0.2 + q * 0.95, y + 0.85, z1 + 0.6, 0.28, q % 2 ? S.leafHi : { c: 0xf0587a, r: 0.8 }, 0.8);
      }
    }
    k.onWall(1, x0, x1, z0, z1, () => {
      for (let i = 0; i < 3; i++) k.window(1.2 + i * 3.45, y + 0.85, 0, 2.3, 2.9, S.white, { bars: 1, rows: 1 });
    });
  }
  k.layer("f0");
  k.onWall(1, x0, x1, z0, z1, () => {
    for (let i = 0; i < 3; i++) k.window(1.2 + i * 3.45, g0 + 1.0, 0, 2.3, 2.6, S.dark, { bars: 1, rows: 0 });
  });
  // Corner stones up the whole front, and two long banners between the windows.
  for (let i = 0; i < 9; i++) for (const cx of [x0 - 0.1, x1 - (i % 2 ? 0.95 : 0.6) + 0.1]) k.box(cx, g0 + 5.35 + i * 0.96, z1 - 0.7, i % 2 ? 0.95 : 0.6, 0.84, 0.82, S.white, { bev: 0.05 });
  for (const s of [-1, 1]) {
    const bx = s * 3.18;
    k.box(bx - 0.5, g0 + 5.0 + fh * 2 - 0.75, z1 + 0.1, 1.0, 0.1, 0.5, S.brass, { bev: 0 });
    k.box(bx - 0.42, g0 + 5.0 + fh + 0.7, z1 + 0.42, 0.84, 3.05, 0.06, { c: S.blue.c, r: 0.8, p: PAT.none }, { bev: 0 });
    k.box(bx - 0.42, g0 + 5.0 + fh + 1.1, z1 + 0.44, 0.84, 0.22, 0.07, { c: 0xffffff, r: 0.8, p: PAT.none }, { bev: 0 });
    k.box(bx - 0.2, g0 + 5.0 + fh + 2.2, z1 + 0.44, 0.4, 0.4, 0.07, { c: 0xffffff, r: 0.8, p: PAT.none }, { bev: 0 });
  }
  k.layer("top");
  const ty = g0 + 5.0 + 2 * fh;
  k.box(x0 - 0.65, ty, z0 - 0.65, W + 1.3, 0.55, D + 1.3, S.white, { bev: 0.12 });
  for (let i = 0; i < 25; i++) k.box(x0 - 0.15 + i * 0.87, ty - 0.42, z1, 0.42, 0.42, 0.45, S.white);
  // A balustrade with urns round the roof, and a raised middle.
  for (let i = 0; i < 27; i++) {
    const bx = x0 + 0.2 + i * 0.79;
    if (Math.abs(bx) > 4) k.cyl(bx, ty + 0.55, z1 + 0.1, 0.17, 0.85, S.white, { seg: 8, top: 0.13 });
  }
  k.box(x0 - 0.35, ty + 1.38, z1 - 0.25, W + 0.7, 0.24, 0.75, S.white, { bev: 0.06 });
  k.box(x1 - 0.2, ty + 0.55, z0 - 0.2, 0.5, 1.05, D, S.white);
  k.box(x0 - 0.3, ty + 0.55, z0 - 0.2, 0.5, 1.05, D, S.white);
  for (const ux of [x0 + 0.1, x1 - 0.1]) {
    k.cyl(ux, ty + 1.6, z1 + 0.1, 0.24, 0.4, S.white, { seg: 12, top: 0.44 });
    k.ball(ux, ty + 2.2, z1 + 0.1, 0.5, S.leaf);
  }
  k.box(-4.2, ty + 0.55, z1 - 0.5, 8.4, 2.35, 0.8, S.stoneHi);
  k.gable(-4.5, ty + 2.9, z1 - 0.6, 9.0, 1.3, 1.0, S.white);
  k.box(x0 + 0.4, ty + 0.55, z0 + 0.4, W - 0.8, 0.1, D - 1.6, { c: 0x7c828e, r: 0.9 }, { bev: 0 });
  k.box(x0 + 2, ty + 0.6, z0 + 1.5, 3.4, 1.4, 2.6, S.steel, { bev: 0.08 });
  k.cyl(x0 + 3.7, ty + 2.0, z0 + 2.8, 0.85, 0.14, S.dark, { seg: 18 });
  // The roof is used: a stair house, a water tank on legs, machines, pipes, a skylight.
  k.box(x1 - 7.6, ty + 0.65, z0 + 1.2, 3.6, 2.7, 3.2, S.stoneHi, { bev: 0.04 });
  k.box(x1 - 7.8, ty + 3.35, z0 + 1.0, 4.0, 0.3, 3.6, S.white, { studs: true });
  k.box(x1 - 6.5, ty + 0.65, z0 + 4.4, 1.2, 2.0, 0.1, S.blue, { bev: 0 });
  for (const [a, b] of [[0, 0], [1.5, 0], [0, 1.5], [1.5, 1.5]]) k.box(x1 - 3.1 + a, ty + 0.65, z0 + 1.3 + b, 0.16, 1.3, 0.16, S.iron, { bev: 0 });
  k.cyl(x1 - 2.27, ty + 1.95, z0 + 2.13, 1.15, 1.9, S.wood, { seg: 16 });
  for (const q of [0.3, 1.0, 1.6]) k.cyl(x1 - 2.27, ty + 1.95 + q, z0 + 2.13, 1.2, 0.1, S.iron, { seg: 16 });
  k.cyl(x1 - 2.27, ty + 3.85, z0 + 2.13, 1.28, 0.9, S.blueDark, { seg: 16, top: 0.1 });
  aircon(k, x0 + 6.6, ty + 0.65, z0 + 1.6);
  aircon(k, x1 - 5.6, ty + 0.65, z0 + 6.6, 1.9, 1.5);
  k.box(x0 + 1.4, ty + 0.65, z0 + 6.0, 4.2, 0.5, 2.0, S.white, { bev: 0 });
  k.m.use(litPane(0.3)).box(x0 + 1.6, ty + 1.1, z0 + 6.2, 3.8, 0.14, 1.6, 0);
  k.rod([x0 + 5.4, ty + 0.9, z0 + 2.6], [x0 + 6.6, ty + 0.9, z0 + 2.6], 0.12, S.steel, 8);
  k.studsOn(x0 - 0.35, ty + 1.62, z1 - 0.25, W + 0.7, 0.75, S.white);
  k.studsOn(x1 - 0.2, ty + 1.6, z0, 0.5, D - 0.6, S.white);
  // The side wall: a painted panel, a pipe, a lamp over the side door.
  k.onWall(1, x0, x1, z0, z1, (len) => {
    k.box(len - 0.75, 0.5, 0, 0.24, ty - 0.4, 0.24, S.steel, { bev: 0 });
    for (let q = 0; q < 4; q++) k.box(len - 0.82, 1.6 + q * 3.4, 0, 0.38, 0.16, 0.32, S.iron, { bev: 0 });
  });
  const sign = { x: 0, y: ty + 0.85, z: z1 + 0.66, w: 7.4, h: 1.75 };
  signBoard(k, sign, 3);
  k.layer("out");
  k.streetLamp(x0 - 2.3, z1 + 3.4, 7.2);
  k.streetLamp(x1 + 2.3, z1 + 3.4, 7.2);
  for (const px of [x0 + 0.4, x1 - 4.4]) k.planter(px, z1 + 2.1, 4.0, 1.0, S.blueDark);
  for (const px of [-4.0, 4.0]) k.topiary(px, z1 + 2.3, 1.1);
  k.tap("door", [-1.8, g0, z1 - 0.9, 1.8, g0 + 3.7, z1 + 0.2]);
  k.tap("plant", [-4.9, 0, z1 + 1.4, -3.1, 3.5, z1 + 3.2]);
  k.tap("plant", [3.1, 0, z1 + 1.4, 4.9, 3.5, z1 + 3.2]);
  const out = done(k, names, { door: new Vector3(0, 0, z1 + 2.8), foot: [x0 - 3, z0 - 0.8, x1 + 3, z1 + 4], radius: 17, height: ty + 6.6, pitch: 7, roof: new Vector3(3.4, ty + 0.65, z0 + 4), sign });
  const f = flag(5.4, 2.8, S.blue.c, 0xffffff);
  f.group.position.set(-3.2, ty + 0.65, z0 + 5.2);
  out.group.add(f.group);
  out.tick = f.tick;
  return out;
}

// ---------- 4: the factory ----------

function factory(): Built {
  const k = new Kit(61);
  const W = 27;
  const D = 14;
  const H = 8.6;
  const x0 = -W / 2;
  const x1 = W / 2;
  const z1 = 1;
  const z0 = z1 - D;
  const names = ["a", "b", "c", "d"];
  k.layer("a");
  k.pad(x0 - 4, z0, x1, z1, { spread: 2.4, k: 0.6 });
  k.box(x0 - 5.6, 0, z0 - 1, W + 6.8, 0.16, D + 5.5, S.concrete, { bev: 0.04 });
  k.box(x0 - 0.3, 0.1, z0 - 0.3, W + 0.6, 0.9, D + 0.6, S.stone, { bev: 0.06 });
  k.box(x0, 1.0, z0, W, H - 1.0, D, S.brick, { bev: 0 });
  // Pilasters and tall windows of many small panes.
  const bays = 8;
  const bw = W / bays;
  for (let i = 0; i <= bays; i++) k.box(x0 + i * bw - 0.38, 0.9, z1 - 0.1, 0.76, H - 0.7, 0.42, S.brickHi, { bev: 0.04 });
  for (let i = 0; i < bays; i++) {
    const wx = x0 + i * bw + 0.72;
    if (i < 3) {
      // Loading doors: ribbed shutters, striped bumpers and a dock.
      k.box(wx - 0.05, 1.0, z1 - 0.02, bw - 1.34, 4.4, 0.14, { c: 0xb9c0cb, r: 0.45, m: 0.4 }, { bev: 0 });
      for (let q = 0; q < 10; q++) k.box(wx - 0.05, 1.05 + q * 0.43, z1 + 0.1, bw - 1.34, 0.34, 0.08, S.steel, { bev: 0.02 });
      k.box(wx - 0.15, 5.4, z1, bw - 1.14, 0.4, 0.5, { c: 0xf2b632, r: 0.5 });
      k.window(wx, 6.15, z1, bw - 1.44, 1.5, S.dark, { bars: 2, rows: 0 });
    } else {
      k.window(wx, 2.0, z1, bw - 1.44, 5.4, S.dark, { bars: 2, rows: 4 });
    }
  }
  k.box(x0 - 0.15, 0, z1, 3 * bw, 1.0, 2.1, S.concrete, { bev: 0.05 });
  for (let q = 0; q < 14; q++) k.m.use(q % 2 ? S.black : { c: 0xf2b632, r: 0.5 }).box(x0 - 0.1 + q * ((3 * bw - 0.1) / 14), 0.62, z1 + 2.1, (3 * bw - 0.1) / 14, 0.34, 0.06, 0);
  k.onWall(1, x0, x1, z0, z1, () => {
    for (let i = 0; i < 4; i++) k.window(1.0 + i * 3.3, 2.0, 0, 2.2, 5.0, S.dark, { bars: 2, rows: 4 });
  });
  k.layer("b");
  k.box(x0 - 0.35, H, z0 - 0.35, W + 0.7, 0.5, D + 0.7, S.stoneHi, { bev: 0.08 });
  // The saw-tooth roof: tiled backs, bright glass on the steep sides (facing right).
  const teeth = 5;
  const tw = W / teeth;
  for (let i = 0; i < teeth; i++) {
    const tx = x0 + i * tw;
    k.m.use(S.brick).prism([[tx, H + 0.5], [tx + tw, H + 0.5], [tx + tw, H + 3.5]], z1 - 0.5, 0.5);
    k.m.use(S.brick).prism([[tx, H + 0.5], [tx + tw, H + 0.5], [tx + tw, H + 3.5]], z0, 0.5);
    k.m.use(S.roof).quad([tx, H + 0.55, z1 + 0.1], [tx + tw, H + 3.6, z1 + 0.1], [tx + tw, H + 3.6, z0 - 0.1], [tx, H + 0.55, z0 - 0.1]);
    k.m.use(S.roof).prism([[tx, H + 0.4], [tx + tw, H + 3.42], [tx + tw, H + 3.62], [tx, H + 0.6]], z1 - 0.05, 0.22);
    for (let q = 0; q < 6; q++) {
      const zz = z0 + 0.4 + q * ((D - 0.8) / 6);
      k.m.use(litPane(0.32 + q * 0.03)).quad([tx + tw + 0.03, H + 0.75, zz + (D - 0.8) / 6 - 0.2], [tx + tw + 0.03, H + 0.75, zz], [tx + tw + 0.03, H + 3.35, zz], [tx + tw + 0.03, H + 3.35, zz + (D - 0.8) / 6 - 0.2]);
    }
  }
  k.layer("c");
  // Two banded chimneys with ladders, and three silos joined by a pipe.
  for (const cx of [x1 - 5.2, x1 - 9.6]) {
    k.box(cx - 1.35, H + 0.5, z0 + 1.2, 2.7, 1.9, 2.7, S.brickHi);
    k.m.use(S.brick).cyl(cx, H + 2.3, z0 + 2.55, 1.12, 10.4, 22, 0.82);
    for (const [y, r] of [[4.6, 1.12], [9.4, 0.98], [12.2, 0.98]]) k.cyl(cx, H + y, z0 + 2.55, r, 0.55, S.white, { seg: 22 });
    k.cyl(cx, H + 12.65, z0 + 2.55, 0.72, 0.12, S.black, { seg: 18 });
  }
  for (const [i, sz] of [z0 + 2.2, z0 + 6.4, z0 + 10.6].entries()) {
    const sx = x0 - 3;
    k.cyl(sx, 0.1, sz, 1.95, 0.5, S.concrete, { seg: 26 });
    k.m.use({ c: 0xe4e8ee, r: 0.3, m: 0.6, p: PAT.panels }).cyl(sx, 0.6, sz, 1.8, 9.6, 28);
    k.m.use({ c: 0xd3d9e2, r: 0.3, m: 0.6 }).cyl(sx, 10.2, sz, 1.86, 1.3, 28, 0.4);
    k.cyl(sx, 11.4, sz, 0.42, 0.4, S.steel, { seg: 12 });
    for (const y of [3.4, 6.8]) k.cyl(sx, y, sz, 1.86, 0.2, i === 1 ? S.blue : S.blue, { seg: 28 });
    for (let q = 0; q < 18; q++) k.box(sx + 0.75, 0.9 + q * 0.52, sz + 1.72, 0.6, 0.07, 0.1, S.dark, { bev: 0 });
    for (const lx of [sx + 0.72, sx + 1.33]) k.mid(lx, 0.6, sz + 1.79, 0.07, 9.6, 0.07, S.dark, { bev: 0 });
    k.rod([sx, 11.7, sz], [x0 + 1, 11.7, sz], 0.2, S.steel, 10);
    k.rod([x0 + 1, 11.7, sz], [x0 + 1, H + 1, sz], 0.2, S.steel, 10);
  }
  k.layer("d");
  // The front office with the sign.
  const ox = x1 - 9.2;
  k.box(ox, 0.16, z1, 8.2, 5.2, 4.4, S.stoneHi, { bev: 0.04 });
  k.box(ox - 0.25, 5.36, z1 - 0.1, 8.7, 0.5, 4.8, S.white, { bev: 0.08, studs: true });
  k.window(ox + 0.6, 1.4, z1 + 4.4, 2.1, 2.5, S.white, { bars: 1, rows: 1 });
  k.window(ox + 5.5, 1.4, z1 + 4.4, 2.1, 2.5, S.white, { bars: 1, rows: 1 });
  k.door(ox + 3.2, 0.16, z1 + 4.4, 1.8, 3.4, S.blue, { glass: true });
  k.box(ox + 2.6, 3.95, z1 + 4.3, 3.0, 0.22, 1.4, S.blueDark, { bev: 0.05 });
  const sign = { x: ox + 4.1, y: 6.1, z: z1 + 4.35, w: 7.4, h: 1.6 };
  for (const px of [ox + 1.2, ox + 6.8]) k.box(px, 5.8, z1 + 3.85, 0.24, 1.6, 0.24, S.iron);
  signBoard(k, sign, 3);
  k.streetLamp(ox - 1.4, z1 + 5.0, 7);
  for (let i = 0; i < 3; i++) {
    crate(k, x0 + 0.4 + i * 2.2, 1.0, z1 + 0.4, 1.7, 1.2, 1.4);
    if (i < 2) packet(k, x0 + 0.65 + i * 2.2, 2.2, z1 + 0.7, 1.15, 1.2, 0.8);
  }
  k.planter(ox + 0.4, z1 + 4.6, 2.4, 0.9, S.blueDark);
  k.planter(ox + 5.4, z1 + 4.6, 2.4, 0.9, S.blueDark);
  k.tap("door", [ox + 3.2, 0, z1 + 4.2, ox + 5, 3.6, z1 + 5]);
  k.tap("crate", [x0 + 0.3, 1, z1 + 0.2, x0 + 6.8, 3.4, z1 + 2]);
  const out = done(k, names, { door: new Vector3(ox + 4.1, 0, z1 + 5.4), foot: [x0 - 6, z0 - 1, x1 + 1.4, z1 + 5.6], radius: 21, height: H + 14, pitch: 9, roof: new Vector3(-6, H + 3.4, z0 + 4.5), sign });
  const smoke = new Puffs(16, [[x1 - 5.2, H + 13, z0 + 2.55], [x1 - 9.6, H + 13, z0 + 2.55]], 8, 1.35, 5);
  out.group.add(smoke.mesh);
  out.tick = (t) => smoke.tick(t);
  return out;
}

// ---------- 5: the glass office tower ----------

function officeTower(): Built {
  const k = new Kit(71);
  const W = 15;
  const D = 14;
  const x0 = -W / 2;
  const x1 = W / 2;
  const z1 = 3;
  const z0 = z1 - D;
  const names = ["base", "s0", "s1", "s2", "top", "out"];
  const g0 = 0.4;
  const lob = 6.2;
  k.layer("base");
  k.pad(x0, z0, x1, z1, { spread: 3, k: 0.6, y: g0 + 0.03 });
  k.box(x0 - 3.4, 0, z0 - 2, W + 6.8, g0, D + 6.6, S.paving, { bev: 0.06 });
  // The lobby: double height, clear glass, round columns, a desk, a warm back wall.
  k.box(x0 + 1.2, g0, z0 + 1, W - 2.4, lob, D - 5.5, { c: 0xe9d3a6, r: 0.6, g: 0x7a5420, at: 0.26, p: PAT.panels }, { bev: 0 });
  k.box(x0 + 0.6, g0, z0 + 0.6, W - 1.2, 0.08, D - 1.2, S.marble, { bev: 0 });
  k.box(-2, g0, z1 - 4.0, 4, 1.4, 0.9, S.blueDark);
  k.box(-2.15, g0 + 1.4, z1 - 4.15, 4.3, 0.14, 1.2, S.marble);
  for (const cx of [x0 + 0.5, -3.4, 3.4, x1 - 0.5]) for (const cz of [z1 - 0.5, z0 + 0.5]) k.cyl(cx, g0, cz, 0.42, lob, S.white, { seg: 20 });
  const pane = (a: P3, b: P3) => {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.4));
    k.g.use({ c: 0xbcdcec, r: 0.04, g: 0xffc87a, at: 0.26 }).quad([a[0], g0, a[2]], [b[0], g0, b[2]], [b[0], g0 + lob, b[2]], [a[0], g0 + lob, a[2]]);
    for (let i = 0; i <= n; i++) k.mid(a[0] + ((b[0] - a[0]) * i) / n, g0, a[2] + ((b[2] - a[2]) * i) / n, 0.14, lob, 0.14, S.steel, { bev: 0 });
  };
  pane([x0 + 0.2, 0, z1 - 0.2], [-2.2, 0, z1 - 0.2]);
  pane([2.2, 0, z1 - 0.2], [x1 - 0.2, 0, z1 - 0.2]);
  pane([x1 - 0.2, 0, z1 - 0.2], [x1 - 0.2, 0, z0 + 0.2]);
  pane([x0 + 0.2, 0, z0 + 0.2], [x0 + 0.2, 0, z1 - 0.2]);
  k.door(-1.7, g0, z1 - 0.2, 3.4, 3.9, S.steel, { frame: S.steel, glass: true, double: true, step: false });
  k.g.use({ c: 0xbcdcec, r: 0.04, g: 0xffc87a, at: 0.26 }).quad([-2.2, g0 + 4.2, z1 - 0.2], [2.2, g0 + 4.2, z1 - 0.2], [2.2, g0 + lob, z1 - 0.2], [-2.2, g0 + lob, z1 - 0.2]);
  k.box(-4.2, g0 + 4.35, z1 - 0.1, 8.4, 0.3, 2.6, S.steel, { bev: 0.06 });
  for (const cx of [-3.8, 3.8]) k.cyl(cx, g0, z1 + 2.1, 0.14, 4.4, S.steel, { seg: 10 });
  k.box(x0 - 0.2, g0 + lob, z0 - 0.2, W + 0.4, 0.9, D + 0.4, S.white, { bev: 0.07 });
  // The glass, in three lifts, with white fins and dark plant floors between.
  const glassS: Surf = { c: 0x3f7fae, r: 0.05, p: PAT.curtain };
  let y = g0 + lob + 0.9;
  const lift = 12.8;
  for (let s = 0; s < 3; s++) {
    k.layer(`s${s}`);
    const inset = s === 2 ? 1.6 : 0;
    const w = W - inset * 2;
    const d = D - inset * 2;
    k.m.use(glassS).push(0, y, (z0 + z1) / 2).box(-w / 2, 0, -d / 2, w, lift, d, 0).pop();
    for (let i = 0; i <= 5; i++) {
      const fx = -w / 2 + (i * w) / 5;
      k.box(fx - 0.14, y, z1 - inset, 0.28, lift, 0.5, S.white, { bev: 0.04 });
    }
    for (let i = 0; i <= 5; i++) k.box(x1 - inset, y, z0 + inset + (i * d) / 5 - 0.14, 0.5, lift, 0.28, S.white, { bev: 0.04 });
    y += lift;
    k.box(-w / 2 - 0.25, y, z0 + inset - 0.25, w + 0.5, 0.5, d + 0.5, S.white, { bev: 0.08 });
    if (s === 1) {
      // A roof garden on the set-back.
      k.railing(x0 + 0.1, y + 0.5, z1 - 0.1, x1 - 0.1, S.steel, { h: 0.9, gap: 0.9 });
      for (let i = 0; i < 6; i++) k.ball(x0 + 1.2 + i * 2.5, y + 0.95, z1 - 0.85, 0.55, i % 2 ? S.leaf : S.leafHi);
    }
    y += 0.5;
  }
  k.layer("top");
  const top = y;
  k.box(-4.6, top, z0 + 3, 9.2, 2.6, 7.4, S.steel, { bev: 0.08 });
  for (let i = 0; i < 14; i++) k.box(-4.5 + i * 0.66, top + 0.3, z0 + 10.38, 0.4, 2.0, 0.12, S.dark, { bev: 0 });
  for (const q of [-2.6, 0.4]) {
    k.cyl(q, top + 2.6, z0 + 6.5, 1.05, 0.5, S.white, { seg: 20 });
    k.cyl(q, top + 3.1, z0 + 6.5, 0.9, 0.06, S.black, { seg: 20 });
  }
  k.cyl(3.6, top + 2.6, z0 + 5, 0.16, 5.6, S.white, { seg: 8, top: 0.06 });
  for (let i = 0; i < 4; i++) k.box(3.35, top + 3.6 + i * 1.1, z0 + 4.95, 0.5, 0.08, 0.1, S.steel, { bev: 0 });
  k.m.use({ c: 0xff5a48, r: 0.3, g: 0xff3a28, at: 0.2 }).ball(3.6, top + 8.3, z0 + 5, 0.3);
  k.layer("out");
  const sign = { x: 0, y: g0 + lob + 1.15, z: z1 + 0.95, w: 9.6, h: 1.9 };
  signBoard(k, sign, 0);
  for (const px of [x0 - 2.6, x1 + 0.4]) {
    k.push(0, g0, 0);
    k.planter(px, z1 + 1.6, 2.2, 1.6, S.dark);
    k.pop();
  }
  tree(k, x0 - 2, z0 + 4, 0.85, "birch");
  tree(k, x1 + 2, z0 + 3, 0.85, "birch");
  tree(k, x0 - 2, z0 + 10, 0.8, "birch");
  k.push(0, g0, 0);
  bench(k, x1 + 1.8, z1 - 2.6, -Math.PI / 2);
  k.pop();
  k.streetLamp(x0 - 2.2, z1 + 3.8, 7);
  k.streetLamp(x1 + 2.2, z1 + 3.8, 7);
  for (const [i, cx] of [-8.4 - 4.4, x1 + 5.6].entries()) {
    k.push(cx, 0, z1 - 2.5, Math.PI / 2);
    carInto(k, CAR_COLOURS[i ? 0 : 1]);
    k.pad(-2.1, -0.85, 2.1, 0.85, { spread: 0.6 });
    k.pop();
  }
  k.tap("door", [-1.8, g0, z1 - 0.4, 1.8, g0 + 4, z1 + 0.4]);
  k.tap("car", [x1 + 4.6, 0, z1 - 4.8, x1 + 6.6, 2.2, z1 - 0.2]);
  k.tap("car", [-13.8, 0, z1 - 4.8, -11.8, 2.2, z1 - 0.2]);
  return done(k, names, { door: new Vector3(0, 0, z1 + 3.4), foot: [x0 - 6.4, z0 - 2, x1 + 7, z1 + 4.6], radius: 22, height: top + 7, pitch: 5.5, roof: new Vector3(-1.2, top + 3, z0 + 8), sign });
}

// ---------- 6: the mansion (phase 27, step 4 gives it its estate and cars) ----------

import { mansion } from "./mansion";
// ---------- 7: the skyscraper ----------
import { skyscraper } from "./skyscraper";

// ---------- 8: the skyline: the skyscraper in the middle, the estate in front ----------

function skyline(): Built {
  const m = mansion();
  const t = skyscraper(false);
  t.group.position.set(0, 0, -46);
  m.group.add(t.group);
  const tick = m.tick;
  return {
    ...m,
    sections: [...m.sections, ...t.sections],
    lamps: [...m.lamps, ...t.lamps.map((l) => l.clone().add(t.group.position))],
    foot: [m.foot[0], -64, m.foot[2], m.foot[3]],
    radius: 44,
    pitch: 8,
    height: t.height,
    tick: (s) => {
      tick?.(s);
      t.tick?.(s);
    },
  };
}

export const MAKERS: (() => Built)[] = [shed, stall, cornerShop, store, factory, officeTower, mansion, () => skyscraper(true), skyline];

/** The building for a type (0 to 8). */
export function makeBuilding(type: number): Built {
  return MAKERS[Math.max(0, Math.min(8, type))]();
}

export { signBoard, done, BRICK, fountain };
