// Our own kit of studded parts (phase 25; rebuilt for phase 27). Everything
// in the world is assembled from these: brick, plate, tile, slope, round
// brick, rod, wheel, awning, window, door, steps, railing, lamp, sign,
// hedge, tree. No toy brand's shapes, figures or packaging.
//
// Units: one stud = 1 across; a brick is 1.2 high, a plate 0.4.
// A Kit writes into sections (floors, wings) so a building can arrive in
// pieces. Each section is one mesh, however many bricks it has.
import { Box3, Group, InstancedMesh, Matrix4, Mesh, Vector3, Color, type BufferGeometry, type Object3D } from "three";
import { Mesher, PAT, WEAR, type Surf, FIT, loose } from "./mesher";
import type { Materials } from "./materials";

export const BRICK = 1.2;
export const PLATE = 0.4;
const STUD_R = 0.3;
const STUD_H = 0.18;

/** The world's materials, set once by the engine before anything is built. */
export const MATS: { current: Materials | null } = { current: null };
const mats = () => {
  if (!MATS.current) throw new Error("materials first");
  return MATS.current;
};

/** What the day's company makes; world/trade.ts sets it, with the two colours below. */
export const MAKES: { now: "packets" | "sweets" | "toys" } = { now: "packets" };

// ---------- Surfaces ----------

export const S = {
  blue: { c: 0x2468e0, r: 0.38 }, // the company's colour
  blueDark: { c: 0x1a48a8, r: 0.4 },
  white: { c: 0xf7f7f4, r: 0.42 },
  cream: { c: 0xf1e6cc, r: 0.5 },
  trim: { c: 0xf4ead2, r: 0.5 },
  brick: { c: 0xb0573f, r: 0.62, p: PAT.brick, k: 0.31 },
  brickHi: { c: 0xbf6b50, r: 0.62, p: PAT.brick, k: 0.31 },
  brickTan: { c: 0xd9b88a, r: 0.62, p: PAT.brick, k: 0.31 },
  brickPale: { c: 0xe9dcc4, r: 0.6, p: PAT.brick, k: 0.31 },
  red: { c: 0xd23a28, r: 0.35 },
  wood: { c: 0x946a45, r: 0.66, p: PAT.wood },
  woodHi: { c: 0xc49a68, r: 0.62, p: PAT.wood },
  woodOld: { c: 0x85705c, r: 0.82, p: PAT.wood },
  woodDark: { c: 0x624a38, r: 0.7, p: PAT.wood },
  dark: { c: 0x2f333f, r: 0.5 },
  black: { c: 0x17191f, r: 0.42 },
  tyre: { c: 0x1b1c20, r: 0.85 },
  metal: { c: 0xc9ced8, r: 0.28, m: 1 },
  steel: { c: 0x9aa4b4, r: 0.36, m: 0.9 },
  iron: { c: 0x3a3f4a, r: 0.45, m: 0.6 },
  brass: { c: 0xe0b04a, r: 0.25, m: 1 },
  gold: { c: 0xffc64a, r: 0.22, m: 1 },
  leaf: { c: 0x558f45, r: 0.8, p: PAT.leaf },
  leafHi: { c: 0x7eae56, r: 0.8, p: PAT.leaf },
  leafDark: { c: 0x3f7345, r: 0.82, p: PAT.leaf },
  leafLime: { c: 0xa0c060, r: 0.8, p: PAT.leaf },
  hedge: { c: 0x4a8544, r: 0.85, p: PAT.leaf },
  pine: { c: 0x3c6b50, r: 0.85, p: PAT.leaf },
  trunk: { c: 0x7a5c43, r: 0.85, p: PAT.wood },
  pot: { c: 0xb9714f, r: 0.7 },
  soil: { c: 0x7a5f48, r: 0.95, p: PAT.gravel },
  roof: { c: 0x4a5163, r: 0.6, p: PAT.tiles },
  roofRed: { c: 0xc2553a, r: 0.62, p: PAT.tiles },
  roofBrown: { c: 0x8a5a3e, r: 0.65, p: PAT.tiles },
  roofBlue: { c: 0x3f6c9c, r: 0.55, p: PAT.tiles },
  tin: { c: 0x8d9299, r: 0.5, m: 0.5, p: PAT.corrugated },
  rust: { c: 0x9c6a4c, r: 0.8, m: 0.2, p: PAT.corrugated },
  concrete: { c: 0xc3c7ce, r: 0.75 },
  stone: { c: 0xdcd2bd, r: 0.7, p: PAT.panels },
  stoneHi: { c: 0xece4d2, r: 0.65, p: PAT.panels },
  marble: { c: 0xfdfcf9, r: 0.2, p: PAT.marble },
  asphalt: { c: 0x565b66, r: 0.9, p: PAT.asphalt },
  line: { c: 0xf2f2ee, r: 0.8 },
  kerb: { c: 0xd3d5d8, r: 0.8 },
  paving: { c: 0xd9d4c8, r: 0.8, p: PAT.paving },
  gravel: { c: 0xe2d3b0, r: 0.9, p: PAT.gravel },
  grass: { c: 0x7cb35a, r: 0.88, p: PAT.grass },
  water: { c: 0x2f8fb8, r: 0.06, p: PAT.water },
  pane: { c: 0x2b4256, r: 0.05, p: PAT.room },
  skin: { c: 0xc68a5e, r: 0.6 },
  packet: { c: 0xffffff, r: 0.35 },
} satisfies Record<string, Surf>;
export type Tone = Surf | number;
export const surf = (t: Tone): Surf => (typeof t === "number" ? { c: t, r: 0.5 } : t);
/** Window glass that lights warm once the evening reaches its own moment. */
export const litPane = (at: number, glow = 0xffb45a): Surf => ({ ...S.pane, g: glow, at });
export const lampGlass = (glow = 0xffce7a): Surf => ({ c: 0xfff4d6, r: 0.3, g: glow, at: 0.14 });

export type TapKind = "door" | "awning" | "packets" | "bell" | "lamp" | "window" | "plant" | "crate" | "car" | "water" | "sign";
export interface Tap {
  kind: TapKind;
  box: Box3; // in the group's own space
  obj?: Object3D; // a separate piece that moves
  act?: (t: number) => void; // its own little show (the supercars)
  actMs?: number;
  flip?: (night: boolean) => void; // a window whose light goes on or off
  pane?: { geo: BufferGeometry | null; from: number; to: number; at: number; on: boolean; off?: boolean }; // a window or lamp to switch
}

interface Stud {
  x: number;
  y: number;
  z: number;
  c: number;
}

class Section {
  solid: Mesher;
  glass: Mesher;
  pad: Mesher;
  studs: Stud[] = [];
  panes: { t: Tap }[] = [];
  constructor(seed: number) {
    this.solid = new Mesher(seed);
    this.glass = new Mesher(seed + 1);
    this.pad = new Mesher(seed + 2);
  }
}

let studGeo: BufferGeometry | null = null;
function stud(): BufferGeometry {
  if (!studGeo) {
    const was = FIT.on;
    FIT.on = false;
    const m = new Mesher();
    FIT.on = was;
    m.use({ c: 0xffffff, r: 0.42 });
    const b = 0.045;
    m.lathe(0, 0, 0, [[STUD_R, 0, 1, 0], [STUD_R, STUD_H - b, 1, 0], [STUD_R - b, STUD_H, 0, 1], [0, STUD_H, 0, 1]], 12);
    studGeo = m.build();
  }
  return studGeo;
}

export interface BoxOpts {
  studs?: boolean;
  bev?: number;
  shade?: number;
}

/** Builds one model or prop: call parts, then `finish()` for a Group. */
export class Kit {
  private sections = new Map<string, Section>();
  private name = "a";
  private seed: number;
  /** Things that move on their own, and lights, collected while building. */
  readonly extras: Object3D[] = [];
  readonly taps: Tap[] = [];
  /** Lamp positions: soft glows and pools of light at night. */
  readonly lamps: Vector3[] = [];

  constructor(seed = 7) {
    this.seed = seed;
  }

  layer(name: string): this {
    this.name = name;
    return this;
  }
  private get s(): Section {
    let l = this.sections.get(this.name);
    if (!l) {
      l = new Section(this.seed + this.sections.size * 131);
      this.sections.set(this.name, l);
    }
    return l;
  }
  /** The current section's writer, for shapes the kit has no name for. */
  get m(): Mesher {
    return this.s.solid;
  }
  get g(): Mesher {
    return this.s.glass;
  }
  rnd(): number {
    return this.m.random();
  }

  push(x = 0, y = 0, z = 0, ry = 0, s = 1): this {
    this.s.solid.push(x, y, z, ry, s);
    this.s.glass.push(x, y, z, ry, s);
    this.s.pad.push(x, y, z, ry, s);
    return this;
  }
  pop(): this {
    this.s.solid.pop();
    this.s.glass.pop();
    this.s.pad.pop();
    return this;
  }

  // ---------- Bricks ----------

  studsOn(x: number, y: number, z: number, w: number, d: number, tone: Tone): this {
    // A stud too small to see is left out.
    if (WEAR.lux) return this; // (the studio's look has none)
    if (FIT.on && (FIT.coarse || this.m.px(x + w / 2, y, z + d / 2) * STUD_R < 1.4)) return this;
    const c = surf(tone).c;
    const nx = Math.floor(w + 0.001);
    const nz = Math.floor(d + 0.001);
    const ox = x + (w - nx) / 2;
    const oz = z + (d - nz) / 2;
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        const p = this.m.world(ox + i + 0.5, y, oz + k + 0.5);
        this.s.studs.push({ x: p.x, y: p.y, z: p.z, c });
      }
    return this;
  }

  studAt(x: number, y: number, z: number, tone: Tone): this {
    if (FIT.on && (FIT.coarse || this.m.px(x, y, z) * STUD_R < 1.4)) return this;
    const p = this.m.world(x, y, z);
    this.s.studs.push({ x: p.x, y: p.y, z: p.z, c: surf(tone).c });
    return this;
  }

  /** Studs over the top of a ball: one in the middle and a ring. */
  studCap(x: number, y: number, z: number, r: number, ry: number, tone: Tone, ring = 6): this {
    if (FIT.on && (FIT.coarse || this.m.px(x, y, z) * STUD_R < 1.6)) return this;
    this.cyl(x, y + ry - 0.05, z, STUD_R, STUD_H + 0.05, tone, { seg: 10 });
    const t = 0.78; // how far down the side, in radians
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * Math.PI * 2 + 0.4;
      this.cyl(x + Math.cos(a) * Math.sin(t) * r, y + Math.cos(t) * ry - 0.12, z + Math.sin(a) * Math.sin(t) * r, STUD_R, STUD_H + 0.14, tone, { seg: 10 });
    }
    return this;
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, tone: Tone, o: BoxOpts = {}): this {
    this.m.use(surf(tone), o.shade ?? 0.03).box(x, y, z, w, h, d, o.bev);
    if (o.studs) this.studsOn(x, y + h, z, w, d, tone);
    return this;
  }
  /** A box by its middle: handy for posts and rails. */
  mid(cx: number, y: number, cz: number, w: number, h: number, d: number, tone: Tone, o: BoxOpts = {}): this {
    return this.box(cx - w / 2, y, cz - d / 2, w, h, d, tone, o);
  }
  cyl(cx: number, y: number, cz: number, r: number, h: number, tone: Tone, o: { seg?: number; top?: number; studs?: boolean } = {}): this {
    this.m.use(surf(tone), 0.03).cyl(cx, y, cz, r, h, o.seg ?? 18, o.top ?? r);
    if (o.studs) {
      const R = o.top ?? r;
      for (let i = -Math.floor(R); i < R; i++)
        for (let k = -Math.floor(R); k < R; k++) if (Math.hypot(i + 0.5, k + 0.5) <= R - 0.4) this.studAt(cx + i + 0.5, y + h, cz + k + 0.5, tone);
    }
    return this;
  }
  ball(cx: number, cy: number, cz: number, r: number, tone: Tone, sy = 1): this {
    this.m.use(surf(tone)).ball(cx, cy, cz, r, r * sy, r);
    return this;
  }
  rod(a: [number, number, number], b: [number, number, number], r: number, tone: Tone, seg = 8): this {
    this.m.use(surf(tone)).rod(a, b, r, seg);
    return this;
  }
  /** A wedge w wide (x) and d deep (z), rising to h at the back, the front, or a ridge in the middle. */
  slope(x: number, y: number, z: number, w: number, h: number, d: number, tone: Tone, toward: "back" | "front" | "ridge" = "back", lip = 0.2): this {
    const pts: [number, number][] =
      toward === "ridge" ? [[0, 0], [d, 0], [d, lip], [d / 2, h], [0, lip]] : toward === "back" ? [[0, 0], [d, 0], [d, h], [0, lip]] : [[0, 0], [d, 0], [d, lip], [0, h]];
    this.m.use(surf(tone), 0.03);
    // Outline in (depth, height), pushed along x.
    this.m.push(x, y, z + d, Math.PI / 2).prism(pts, 0, w).pop();
    return this;
  }
  /** A gable: a triangle facing front, d deep. */
  gable(x: number, y: number, z: number, w: number, h: number, d: number, tone: Tone): this {
    this.m.use(surf(tone), 0.03).push(x, y, z).prism([[0, 0], [w, 0], [w / 2, h]], 0, d).pop();
    return this;
  }
  /** A pitched roof with its ridge along x and overhanging eaves, gable ends in the wall's colour. */
  pitched(x: number, y: number, z: number, w: number, h: number, d: number, roof: Tone, wall: Tone, over = 0.5): this {
    this.m.use(surf(wall)).push(x, y, z + d, Math.PI / 2).prism([[0, 0], [d, 0], [d / 2, h]], 0.02, w - 0.04).pop();
    const t = 0.32;
    const run = d / 2;
    const len = Math.hypot(run, h);
    const extra = over / run;
    for (const side of [1, -1]) {
      this.m.use(surf(roof));
      this.m.push(x + w / 2, y + h + 0.16, z + d / 2, side > 0 ? 0 : Math.PI);
      this.m.tilt(Math.atan2(h, run));
      this.m.box(-w / 2 - over, -t / 2, 0, w + over * 2, t, len * (1 + extra), 0.06);
      this.m.pop();
    }
    this.m.use(surf(roof)).box(x - over, y + h + 0.05, z + d / 2 - 0.25, w + over * 2, 0.34, 0.5, 0.1);
    return this;
  }
  /** A hipped roof: four slopes to a short ridge (or a point). */
  hipped(x: number, y: number, z: number, w: number, h: number, d: number, tone: Tone, over = 0.5, flat = 0): this {
    const m = this.m.use(surf(tone));
    const x0 = x - over;
    const x1 = x + w + over;
    const z0 = z - over;
    const z1 = z + d + over;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const run = Math.min(x1 - x0, z1 - z0) / 2 - flat;
    const rx = (x1 - x0) / 2 - run;
    const rz = (z1 - z0) / 2 - run;
    const t = 0.3;
    m.box(x0, y, z0, x1 - x0, t, z1 - z0, 0.05);
    const a: [number, number, number][] = [[x0, y + t, z1], [x1, y + t, z1], [x1, y + t, z0], [x0, y + t, z0]];
    const b: [number, number, number][] = [[cx - rx, y + h, cz + rz], [cx + rx, y + h, cz + rz], [cx + rx, y + h, cz - rz], [cx - rx, y + h, cz - rz]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      m.quad(a[i], a[j], b[j], b[i]);
    }
    m.quad(b[0], b[1], b[2], b[3]);
    return this;
  }

  // ---------- Openings ----------

  /**
   * A window on a wall facing +z at depth z: a deep reveal, a frame with
   * glazing bars, glass, a sill and a head. It lights at its own moment.
   */
  window(x: number, y: number, z: number, w: number, h: number, frame: Tone = S.white, o: { bars?: number; rows?: number; sill?: boolean; head?: boolean; at?: number; glow?: number; tap?: boolean; clear?: boolean } = {}): this {
    const f = Math.min(0.3, w * 0.12);
    const at = o.at ?? 0.3 + 0.5 * this.rnd();
    const out = 0.22;
    this.box(x, y, z - 0.1, f, h, out + 0.1, frame);
    this.box(x + w - f, y, z - 0.1, f, h, out + 0.1, frame);
    this.box(x + f, y + h - f, z - 0.1, w - 2 * f, f, out + 0.1, frame);
    this.box(x + f, y, z - 0.1, w - 2 * f, f, out + 0.1, frame);
    if (o.sill !== false) this.box(x - 0.18, y - 0.24, z - 0.1, w + 0.36, 0.24, 0.62, frame);
    if (o.head !== false) this.box(x - 0.14, y + h, z - 0.1, w + 0.28, 0.3, 0.46, frame);
    const bars = o.bars ?? (w > 2.2 ? 1 : 0);
    const rows = o.rows ?? (h > 2.2 ? 1 : 0);
    for (let i = 1; i <= bars; i++) this.box(x + (w * i) / (bars + 1) - 0.06, y + f, z - 0.02, 0.12, h - 2 * f, 0.16, frame, { bev: 0 });
    for (let i = 1; i <= rows; i++) this.box(x + f, y + (h * i) / (rows + 1) - 0.06, z - 0.02, w - 2 * f, 0.12, 0.16, frame, { bev: 0 });
    if (o.clear) {
      // Real glass: you can see what's inside.
      this.g.use({ c: 0xcfe6f2, r: 0.05, g: o.glow ?? 0xffb45a, at }).quad([x + f, y + f, z + 0.04], [x + w - f, y + f, z + 0.04], [x + w - f, y + h - f, z + 0.04], [x + f, y + h - f, z + 0.04]);
    } else {
      const from = this.m.nv;
      this.m.use(litPane(at, o.glow)).quad([x + f, y + f, z + 0.02], [x + w - f, y + f, z + 0.02], [x + w - f, y + h - f, z + 0.02], [x + f, y + h - f, z + 0.02]);
      if (o.tap !== false) this.tapPane("window", from, this.m.nv, at, [x, y, z - 0.2], [x + w, y + h, z + 0.5]);
    }
    return this;
  }

  private tapPane(kind: TapKind, from: number, to: number, at: number, lo: [number, number, number], hi: [number, number, number]) {
    const box = new Box3().setFromPoints([this.m.world(...lo), this.m.world(...hi)]);
    const t: Tap = { kind, box, pane: { geo: null, from, to, at, on: false } };
    this.s.panes.push({ t });
    this.taps.push(t);
  }

  /** The same window on the other walls: turn, draw, turn back. Side: 0 front, 1 right, 2 back, 3 left. */
  onWall(side: 0 | 1 | 2 | 3, x0: number, x1: number, z0: number, z1: number, draw: (len: number) => void): this {
    const w = x1 - x0;
    const d = z1 - z0;
    // Each wall is drawn as if it ran along x from 0 to its length, facing +z at 0.
    if (side === 0) this.push(x0, 0, z1);
    else if (side === 1) this.push(x1, 0, z1, Math.PI / 2);
    else if (side === 2) this.push(x1, 0, z0, Math.PI);
    else this.push(x0, 0, z0, -Math.PI / 2);
    draw(side % 2 ? d : w);
    return this.pop();
  }

  /** A door with panels, a frame, a handle and a step. */
  door(x: number, y: number, z: number, w: number, h: number, tone: Tone, o: { frame?: Tone; glass?: boolean; step?: boolean; double?: boolean } = {}): this {
    const frame = o.frame ?? S.white;
    this.box(x - 0.25, y, z - 0.1, 0.25, h + 0.25, 0.4, frame);
    this.box(x + w, y, z - 0.1, 0.25, h + 0.25, 0.4, frame);
    this.box(x, y + h, z - 0.1, w, 0.25, 0.4, frame);
    if (o.step !== false) this.box(x - 0.5, y - 0.02, z, w + 1, 0.22, 0.9, S.stone);
    const leaves = o.double ? 2 : 1;
    const lw = w / leaves;
    for (let i = 0; i < leaves; i++) {
      const lx = x + i * lw;
      this.box(lx + 0.02, y, z - 0.08, lw - 0.04, h, 0.2, tone);
      if (o.glass) {
        this.box(lx + lw * 0.16, y + h * 0.3, z + 0.1, lw * 0.68, h * 0.6, 0.05, frame, { bev: 0 });
        this.m.use(litPane(0.3)).box(lx + lw * 0.22, y + h * 0.33, z + 0.12, lw * 0.56, h * 0.54, 0.05, 0);
      } else {
        this.box(lx + lw * 0.16, y + h * 0.52, z + 0.1, lw * 0.68, h * 0.36, 0.07, tone);
        this.box(lx + lw * 0.16, y + h * 0.1, z + 0.1, lw * 0.68, h * 0.34, 0.07, tone);
      }
      const hx = leaves === 2 ? (i ? lx + 0.22 : lx + lw - 0.22) : lx + lw - 0.28;
      this.ball(hx, y + h * 0.47, z + 0.26, 0.12, S.brass);
      this.box(hx - 0.07, y + h * 0.42, z + 0.1, 0.14, h * 0.1, 0.06, S.brass, { bev: 0 });
    }
    return this;
  }

  // ---------- Fittings ----------

  steps(x: number, z: number, w: number, n: number, rise: number, run: number, tone: Tone): this {
    // The top step meets z; the lowest is furthest out.
    for (let i = 0; i < n; i++) this.box(x - (n - 1 - i) * 0.0, 0, z, w, rise * (n - i), run * (i + 1), tone);
    return this;
  }
  railing(x0: number, y: number, z: number, x1: number, tone: Tone, o: { h?: number; gap?: number; posts?: Tone } = {}): this {
    const h = o.h ?? 1.1;
    const gap = o.gap ?? 0.55;
    const n = Math.max(1, Math.round((x1 - x0) / gap));
    for (let i = 0; i <= n; i++) {
      const px = x0 + ((x1 - x0) * i) / n;
      const post = i === 0 || i === n;
      this.mid(px, y, z, post ? 0.2 : 0.09, post ? h + 0.16 : h, post ? 0.2 : 0.09, tone, { bev: post ? 0.03 : 0 });
    }
    this.box(x0, y + h - 0.06, z - 0.09, x1 - x0, 0.14, 0.18, tone);
    this.box(x0, y + 0.12, z - 0.05, x1 - x0, 0.09, 0.1, tone, { bev: 0 });
    return this;
  }
  /** A striped awning over a front: two brackets, a scalloped edge. */
  awning(x: number, y: number, z: number, w: number, d: number, drop: number, a: Tone, b: Tone, stripe = 1.2): this {
    const n = Math.max(3, Math.round(w / stripe) | 1);
    const sw = w / n;
    const tilt = Math.atan2(drop, d);
    const len = Math.hypot(d, drop);
    for (let i = 0; i < n; i++) {
      this.m.use(surf(i % 2 ? b : a));
      this.m.push(x + sw * i, y, z).tilt(tilt).box(0, -0.09, 0, sw, 0.18, len, 0.04).pop();
      // The hanging edge, rounded.
      this.m.push(x + sw * (i + 0.5), y - drop + 0.04, z + d);
      const pts: [number, number][] = [[sw / 2, 0], [-sw / 2, 0], [-sw / 2, -0.22]];
      for (let k = 1; k < 6; k++) {
        const t = Math.PI + (k / 6) * Math.PI;
        pts.push([(Math.cos(t) * sw) / 2, -0.22 + Math.sin(t) * 0.3]);
      }
      pts.push([sw / 2, -0.22]);
      this.m.prism(pts, -0.05, 0.12).pop();
    }
    this.rod([x + 0.1, y - drop, z + d - 0.05], [x + w - 0.1, y - drop, z + d - 0.05], 0.06, S.metal);
    return this;
  }
  /** A wheel standing in the x-y plane, facing +z: tyre, rim, spokes, hub. */
  wheel(cx: number, cy: number, cz: number, r: number, width: number, o: { rim?: Tone; spokes?: number; tyre?: number } = {}): this {
    const t = o.tyre ?? r * 0.26;
    this.m.use(S.tyre).torus(cx, cy, cz, r - t, t, 26, 10, width / (2 * t));
    this.m.use(surf(o.rim ?? S.metal)).push(cx, cy, cz + width * 0.2).tilt(Math.PI / 2).cyl(0, 0, 0, r - t * 1.35, width * 0.12, 22).pop();
    const n = o.spokes ?? 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3;
      this.rod([cx, cy, cz + width * 0.4], [cx + Math.cos(a) * (r - t * 1.5), cy + Math.sin(a) * (r - t * 1.5), cz + width * 0.34], r * 0.09, o.rim ?? S.metal, 6);
    }
    this.m.use(S.dark).push(cx, cy, cz + width * 0.3).tilt(Math.PI / 2).cyl(0, 0, 0, r * 0.16, width * 0.24, 12).pop();
    return this;
  }
  /** A plain round wheel for vans, carts and far cars. */
  disc(cx: number, cy: number, cz: number, r: number, width: number, hub: Tone = S.metal): this {
    this.m.use(S.tyre).push(cx, cy, cz - width / 2).tilt(Math.PI / 2).cyl(0, 0, 0, r, width, 18).pop();
    this.m.use(surf(hub)).push(cx, cy, cz + (cz >= 0 ? width / 2 - 0.02 : -width / 2 - 0.05)).tilt(Math.PI / 2).cyl(0, 0, 0, r * 0.52, 0.08, 14).pop();
    return this;
  }

  lampBulb(x: number, y: number, z: number, r = 0.3): this {
    const from = this.m.nv;
    this.m.use(lampGlass()).ball(x, y, z, r, r, r, 12, 8);
    this.tapPane("lamp", from, this.m.nv, 0.14, [x - r * 2, y - r * 2, z - r * 2], [x + r * 2, y + r * 2, z + r * 2]);
    this.lamps.push(this.m.world(x, y, z));
    return this;
  }
  /** A street lamp: a stepped base, a fluted post, a four-sided lantern with a cap and a finial. */
  streetLamp(x: number, z: number, h: number): this {
    this.cyl(x, 0, z, 0.55, 0.35, S.iron, { seg: 12 });
    this.cyl(x, 0.35, z, 0.36, 0.5, S.iron, { seg: 12, top: 0.22 });
    this.cyl(x, 0.85, z, 0.15, h - 0.85, S.iron, { seg: 10, top: 0.12 });
    this.cyl(x, h * 0.72, z, 0.2, 0.16, S.iron, { seg: 10 });
    this.rod([x - 0.55, h * 0.8, z], [x + 0.55, h * 0.8, z], 0.05, S.iron, 6);
    this.cyl(x, h, z, 0.2, 0.22, S.iron, { seg: 8, top: 0.42 });
    const y = h + 0.22;
    const from = this.m.nv;
    this.m.use(lampGlass()).cyl(x, y, z, 0.36, 1.05, 4, 0.5);
    this.tapPane("lamp", from, this.m.nv, 0.14, [x - 0.9, 0, z - 0.9], [x + 0.9, h + 2.2, z + 0.9]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      this.rod([x + Math.cos(a) * 0.38, y, z + Math.sin(a) * 0.38], [x + Math.cos(a) * 0.52, y + 1.05, z + Math.sin(a) * 0.52], 0.045, S.iron, 5);
    }
    this.m.use(S.iron).cyl(x, y + 1.05, z, 0.66, 0.5, 4, 0.12);
    this.ball(x, y + 1.66, z, 0.12, S.iron);
    this.lamps.push(this.m.world(x, y + 0.55, z));
    return this;
  }
  /** A clipped hedge with studs along its top. */
  hedge(x: number, z: number, w: number, d: number, h = 1.2, tone: Tone = S.hedge): this {
    return this.box(x, 0, z, w, h, d, tone, { studs: true, bev: 0.14 });
  }
  /** Flowers in a row or a bed: stems, petals, middles. */
  flowers(x: number, y: number, z: number, w: number, d: number, n: number, colours: number[] = [0xff5c7a, 0xffcf3f, 0xffffff, 0x9a6cff]): this {
    for (let i = 0; i < n; i++) {
      const fx = x + this.rnd() * w;
      const fz = z + this.rnd() * d;
      const h = 0.55 + this.rnd() * 0.45;
      this.mid(fx, y, fz, 0.09, h, 0.09, S.leaf, { bev: 0 });
      this.m.use({ c: colours[i % colours.length], r: 0.55 }).cyl(fx, y + h, fz, 0.26, 0.14, 7);
      this.m.use({ c: 0xffb52e, r: 0.6 }).cyl(fx, y + h + 0.12, fz, 0.1, 0.08, 6);
    }
    return this;
  }
  planter(x: number, z: number, w: number, d: number, tone: Tone = S.pot, y = 0): this {
    this.box(x, y, z, w, 0.8, d, tone);
    this.box(x + 0.12, y + 0.72, z + 0.12, w - 0.24, 0.14, d - 0.24, S.soil, { bev: 0 });
    return this.flowers(x + 0.25, y + 0.8, z + 0.25, w - 0.5, d - 0.5, Math.ceil(w * d * 2.2));
  }
  /** A potted ball tree. */
  topiary(x: number, z: number, s = 1, y = 0): this {
    this.cyl(x, y, z, 0.5 * s, 0.85 * s, S.pot, { seg: 14, top: 0.66 * s });
    this.cyl(x, y + 0.8 * s, z, 0.09 * s, 0.9 * s, S.trunk, { seg: 6 });
    this.ball(x, y + 2.2 * s, z, 0.85 * s, S.hedge);
    return this;
  }
  /** A tyre-smooth flag on a pole is a separate moving piece; this is only its pole. */
  pole(x: number, y: number, z: number, h: number, r = 0.1): this {
    this.cyl(x, y, z, r, h, S.metal, { seg: 10 });
    this.ball(x, y + h + r, z, r * 1.8, S.gold);
    return this;
  }

  /** A soft dark pad under something that stands on the ground (contact shade, at every quality). */
  pad(x0: number, z0: number, x1: number, z1: number, o: { y?: number; spread?: number; k?: number } = {}): this {
    const m = this.s.pad;
    const y = o.y ?? 0.035;
    const e = o.spread ?? 1.6;
    m.use({ c: 0x0c1422, r: o.k ?? 0.5 });
    const xs = [x0 - e, x0, x1, x1 + e];
    const zs = [z0 - e, z0, z1, z1 + e];
    const v: number[] = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) v.push(m.vert(xs[i], y, zs[j], 0, 1, 0, i % 3 === 0 || j % 3 === 0 ? 0 : 1));
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const a = v[i * 4 + j];
        const b = v[i * 4 + j + 1];
        const c = v[(i + 1) * 4 + j + 1];
        const d = v[(i + 1) * 4 + j];
        // The corner cells split towards the inside, so the fade stays round.
        if ((i === 0) === (j === 0) || i === 1 || j === 1) {
          m.tri(a, b, c);
          m.tri(a, c, d);
        } else {
          m.tri(a, b, d);
          m.tri(b, c, d);
        }
      }
    return this;
  }

  tap(kind: TapKind, box: [number, number, number, number, number, number], obj?: Object3D): this {
    this.taps.push({ kind, obj, box: new Box3(new Vector3(box[0], box[1], box[2]), new Vector3(box[3], box[4], box[5])) });
    return this;
  }
  extra<T extends Object3D>(o: T): T {
    this.extras.push(o);
    return o;
  }

  // ---------- Out ----------

  finish(o: { town?: boolean; shadow?: boolean } = {}): { group: Group; sections: Map<string, Group> } {
    const M = mats();
    const group = new Group();
    const out = new Map<string, Group>();
    for (const [name, l] of this.sections) {
      const g = new Group();
      g.name = name;
      if (!l.solid.empty) {
        const mesh = new Mesh(l.solid.build(), o.town ? M.town : M.hero);
        mesh.castShadow = o.shadow !== false;
        mesh.receiveShadow = true;
        g.add(mesh);
        for (const p of l.panes) if (p.t.pane) p.t.pane.geo = mesh.geometry;
      }
      if (l.studs.length) {
        const st = new InstancedMesh(stud(), o.town ? M.town : M.hero, l.studs.length);
        const mat = new Matrix4();
        const col = new Color();
        l.studs.forEach((s, i) => {
          st.setMatrixAt(i, mat.makeTranslation(s.x, s.y - 0.01, s.z));
          st.setColorAt(i, col.setRGB(((s.c >> 16) & 255) / 255, ((s.c >> 8) & 255) / 255, (s.c & 255) / 255));
        });
        st.receiveShadow = true;
        st.userData.studs = true; // slower machines hide these
        g.add(st);
      }
      if (!l.pad.empty) {
        const p = new Mesh(l.pad.build(true), M.pad);
        p.renderOrder = 1;
        g.add(p);
      }
      if (!l.glass.empty) {
        const p = new Mesh(l.glass.build(), M.glass);
        p.renderOrder = 3;
        g.add(p);
      }
      out.set(name, g);
      group.add(g);
    }
    for (const e of this.extras) group.add(e);
    return { group, sections: out };
  }
}

/** A small kit for one separate, moving piece (a flag, a van, a rotor). */
export function piece(build: (k: Kit) => void, seed = 7): Group {
  return loose(() => {
    const k = new Kit(seed);
    build(k);
    return k.finish().group;
  });
}

/** Free the meshes of something that has left the scene (shared shapes and materials stay). */
export function scrap(root: Object3D) {
  root.traverse((o) => {
    if (o instanceof InstancedMesh) {
      if (o.geometry !== studGeo && !o.userData.sharedGeo) o.geometry.dispose();
      o.dispose();
    } else if (o instanceof Mesh && !o.userData.sharedGeo) o.geometry.dispose();
  });
}
