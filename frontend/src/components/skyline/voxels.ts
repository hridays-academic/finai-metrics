// Skyline's buildings as voxel data (phase 22). Pure: no Three.js here, so
// the models can be tested, counted and drawn as stills. Six stages for three
// kinds of trade, each plain or grand, from shared parts. Original models,
// made in code for Stackly: no logos, brand colours or real shopfronts.

export type Trade = "shop" | "factory" | "tech";
export type VoxKind = "solid" | "glow" | "gold" | "lamp" | "leaf" | "glass";
export interface Vox {
  x: number;
  y: number;
  z: number;
  c: number;
  k: VoxKind;
}
export interface Model {
  vox: Vox[];
  door: [number, number, number]; // the centre of the door, at its foot
  roof: [number, number, number]; // the highest point of the main roof
  lamp: [number, number, number]; // the lamp head (the clock's light)
  front: [number, number, number]; // a spot on the ground in front of the door
  size: [number, number, number]; // bounding box width, height, depth
}
export interface BuildOpts {
  trade: Trade;
  stage: number; // 0 Stall .. 5 Dynasty
  grand: boolean;
  golds: number[]; // turns (1-5) that scored 100: each adds one gold detail
  year: number;
}

export const STAGE_NAMES = ["Stall", "Shop", "Chain", "Factory", "Enterprise", "Dynasty"] as const;

const COL = {
  // Phase 24: the building stands on a studded lawn with a stone path, in the garden.
  ground: 0x6dbd4e,
  ground2: 0x64b347,
  kerb: 0x4e993a,
  path: 0xddd5c1,
  paper: 0xf3efe4,
  ink: 0x2b2f3a,
  frame: 0xc4423a,
  frame2: 0x2f6fb0,
  spoke: 0xc4cad4,
  powder: 0x3f6fc2,
  choc: 0x5a3420,
  cloth: 0x2f3f7a,
  pot: 0xb5653d,
  dark: 0x2a2a2e,
  wheel: 0x2c2f36,
  wood: 0x6e4b2f,
  woodHi: 0x8a6240,
  unlit: 0x12161d,
  lit: 0xffc965,
  gold: 0xe9b949,
  lamp: 0xffd48a,
  leaf: 0x2f6b3a,
  leafHi: 0x3f8a4a,
  white: 0xe8e4da,
  cream: 0xd8c6a6,
  glass: 0x26364a,
};

const TRADE: Record<Trade, { wall: number; wallHi: number; accent: number; roof: number; stripeA: number; stripeB: number }> = {
  shop: { wall: 0xd6c2a0, wallHi: 0xe4d3b4, accent: 0xa8513a, roof: 0x3a302b, stripeA: 0xb9483a, stripeB: 0xe9e0cd },
  factory: { wall: 0x8a4c38, wallHi: 0x9d5a44, accent: 0x5b6370, roof: 0x2b2e33, stripeA: 0x5b6370, stripeB: 0x8b939e },
  tech: { wall: 0xb9c0ca, wallHi: 0xdfe3e8, accent: 0x34465e, roof: 0x24272d, stripeA: 0x3d4a5d, stripeB: 0xc4c8cf },
};

class Builder {
  map = new Map<string, Vox>();
  set(x: number, y: number, z: number, c: number, k: VoxKind = "solid") {
    this.map.set(`${x},${y},${z}`, { x, y, z, c, k });
  }
  has(x: number, y: number, z: number) {
    return this.map.has(`${x},${y},${z}`);
  }
  get(x: number, y: number, z: number) {
    return this.map.get(`${x},${y},${z}`);
  }
  // A box as a shell: only the outside voxels, since the inside never shows.
  box(x0: number, y0: number, z0: number, w: number, h: number, d: number, c: number, k: VoxKind = "solid") {
    for (let x = x0; x < x0 + w; x++)
      for (let y = y0; y < y0 + h; y++)
        for (let z = z0; z < z0 + d; z++) {
          const edge = x === x0 || x === x0 + w - 1 || y === y0 || y === y0 + h - 1 || z === z0 || z === z0 + d - 1;
          if (edge) this.set(x, y, z, c, k);
        }
  }
  // Windows on the two faces the camera sees (front +z, right +x).
  windows(x0: number, y0: number, z0: number, w: number, h: number, d: number, every = 2, from = 1, glass = false) {
    const zf = z0 + d - 1;
    const xr = x0 + w - 1;
    // Glass (technology) runs in ribbons; brick and plaster keep separate windows.
    const col = glass ? 1 : 2;
    for (let y = y0 + from; y < y0 + h - 1; y += every) {
      for (let x = x0 + 1; x < x0 + w - 1; x += col) this.set(x, y, zf, COL.unlit, glass ? "glass" : "glow");
      for (let z = z0 + 1; z < z0 + d - 1; z += col) this.set(xr, y, z, COL.unlit, glass ? "glass" : "glow");
    }
  }
  remove(x: number, y: number, z: number) {
    this.map.delete(`${x},${y},${z}`);
  }
}

function lampPost(b: Builder, x: number, z: number, h: number, year: number): [number, number, number] {
  for (let y = 0; y < h; y++) b.set(x, y, z, COL.dark);
  if (year < 1950) {
    b.set(x - 1, h - 1, z, COL.dark);
    b.set(x + 1, h - 1, z, COL.dark);
  } else {
    b.set(x + 1, h, z, COL.dark);
  }
  const head: [number, number, number] = year < 1950 ? [x, h, z] : [x + 1, h - 1, z];
  b.set(head[0], head[1], head[2], COL.lamp, "lamp");
  return head;
}

function wheel(b: Builder, cx: number, cy: number, z: number, r: number) {
  for (let a = 0; a < 16; a++) {
    const x = Math.round(cx + r * Math.cos((a / 16) * Math.PI * 2));
    const y = Math.round(cy + r * Math.sin((a / 16) * Math.PI * 2));
    b.set(x, y, z, COL.wheel);
  }
}

// A vehicle that suits the decade: a handcart, a bicycle, a rounded van, a boxy van or a low car.
function vehicle(b: Builder, x: number, z: number, year: number, tint: number) {
  if (year < 1930) {
    b.box(x, 1, z, 4, 1, 2, COL.wood);
    b.set(x, 0, z, COL.wheel);
    b.set(x + 3, 0, z, COL.wheel);
    b.set(x - 1, 2, z, COL.wood);
    return;
  }
  if (year < 1965) {
    wheel(b, x, 1, z, 1);
    wheel(b, x + 4, 1, z, 1);
    for (let i = 0; i <= 4; i++) b.set(x + i, 2, z, COL.dark);
    b.set(x + 1, 3, z, COL.dark);
    b.set(x + 4, 3, z, COL.dark);
    b.box(x - 1, 3, z, 2, 2, 1, COL.cream);
    return;
  }
  const boxy = year >= 1980;
  const low = year >= 2005;
  const len = low ? 6 : 7;
  const h = low ? 2 : 3;
  b.box(x, 1, z, len, h, 3, tint);
  if (!low) b.box(x + (boxy ? 5 : 4), 1 + h, z, boxy ? 2 : 3, 1, 3, tint);
  for (let i = 1; i < len - 1; i += 2) b.set(x + i, h, z + 2, COL.glass, "glass");
  b.set(x + 1, 0, z + 2, COL.wheel);
  b.set(x + len - 2, 0, z + 2, COL.wheel);
  b.set(x + 1, 0, z, COL.wheel);
  b.set(x + len - 2, 0, z, COL.wheel);
}

function crates(b: Builder, x: number, z: number, n: number, c: number) {
  for (let i = 0; i < n; i++) {
    b.set(x + (i % 2) * 2, Math.floor(i / 2), z, c);
    b.set(x + (i % 2) * 2 + 1, Math.floor(i / 2), z, c);
  }
}

function tree(b: Builder, x: number, y: number, z: number, h = 3) {
  for (let i = 0; i < h; i++) b.set(x, y + i, z, COL.wood);
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      b.set(x + dx, y + h, z + dz, (dx + dz) % 2 ? COL.leafHi : COL.leaf, "leaf");
      if (!dx || !dz) b.set(x + dx, y + h + 1, z + dz, COL.leaf, "leaf");
    }
}

function awning(b: Builder, x0: number, y: number, z: number, w: number, t: (typeof TRADE)[Trade]) {
  for (let x = x0; x < x0 + w; x++) {
    const c = (x - x0) % 2 ? t.stripeA : t.stripeB;
    b.set(x, y, z, c);
    b.set(x, y - 1, z + 1, c);
  }
}

function doorway(b: Builder, x: number, z: number, w: number, h: number) {
  for (let dx = 0; dx < w; dx++) for (let y = 0; y < h; y++) b.set(x + dx, y, z, COL.wood);
}

// A building block: walls, windows, a flat roof with a parapet.
function block(b: Builder, x0: number, z0: number, w: number, h: number, d: number, t: (typeof TRADE)[Trade], trade: Trade, y0 = 0) {
  b.box(x0, y0, z0, w, h, d, t.wall);
  b.windows(x0, y0, z0, w, h, d, 2, 2, trade === "tech");
  for (let x = x0; x < x0 + w; x++) {
    b.set(x, y0 + h, z0, t.roof);
    b.set(x, y0 + h, z0 + d - 1, t.roof);
  }
  for (let z = z0; z < z0 + d; z++) {
    b.set(x0, y0 + h, z, t.roof);
    b.set(x0 + w - 1, y0 + h, z, t.roof);
  }
}

function cap(b: Builder, trade: Trade, x0: number, y: number, z0: number, w: number, d: number, t: (typeof TRADE)[Trade]) {
  if (trade === "shop") {
    // A stepped pitched roof.
    for (let k = 0; k < Math.ceil(Math.min(w, d) / 2); k++)
      for (let x = x0 + k; x < x0 + w - k; x++) for (let z = z0 + k; z < z0 + d - k; z++) b.set(x, y + k, z, k % 2 ? t.accent : t.roof);
  } else if (trade === "factory") {
    // A water tank on legs and a short stack.
    for (const [lx, lz] of [[1, 1], [3, 1], [1, 3], [3, 3]]) for (let k = 0; k < 2; k++) b.set(x0 + lx, y + k, z0 + lz, COL.dark);
    b.box(x0 + 1, y + 2, z0 + 1, 3, 3, 3, COL.wood);
    b.box(x0 + w - 3, y, z0 + d - 3, 2, 4, 2, 0x6b3a2c);
  } else {
    // A dish and a mast.
    for (let k = 0; k < 4; k++) b.set(x0 + 2, y + k, z0 + 2, COL.dark);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) b.set(x0 + 2 + dx, y + 4 + dy, z0 + 3, COL.white);
    for (let k = 0; k < 6; k++) b.set(x0 + w - 3, y + k, z0 + d - 3, COL.dark);
    b.set(x0 + w - 3, y + 6, z0 + d - 3, COL.lit, "glow");
  }
}

function goldBand(b: Builder, x0: number, y: number, z0: number, w: number, d: number) {
  for (let x = x0; x < x0 + w; x++) {
    b.set(x, y, z0 + d - 1, COL.gold, "gold");
    b.set(x, y, z0, COL.gold, "gold");
  }
  for (let z = z0; z < z0 + d; z++) {
    b.set(x0 + w - 1, y, z, COL.gold, "gold");
    b.set(x0, y, z, COL.gold, "gold");
  }
}

// Phase 24: a bicycle you can recognise, side on: two wheels, a frame, a
// saddle, handlebars, a rack with a crate of goods, and a lantern.
function bicycle(b: Builder, x: number, z: number, frame: number, load: "crate" | "basket") {
  // Wheels of radius 3, so they read as wheels from the game's camera.
  for (const cx of [x, x + 8]) {
    for (let a = 0; a < 28; a++) b.set(Math.round(cx + 3 * Math.cos((a / 28) * Math.PI * 2)), Math.round(3 + 3 * Math.sin((a / 28) * Math.PI * 2)), z, COL.wheel);
    // Light spokes and a hub, so the dark tyre reads as a wheel and not a block.
    for (const [sx, sy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) b.set(cx + sx, 3 + sy, z, COL.spoke);
  }
  // The frame: chain stay, seat tube, top tube, down tube, head tube, fork.
  for (const [dx, dy] of [[1, 3], [2, 3], [3, 3], [3, 4], [3, 5], [3, 6], [4, 6], [5, 6], [6, 6], [4, 4], [5, 5], [6, 5], [7, 6], [7, 7], [7, 5], [8, 4]]) b.set(x + dx, dy, z, frame);
  b.set(x + 2, 7, z, COL.ink);
  b.set(x + 3, 7, z, COL.ink); // the saddle
  for (const dz of [-1, 0, 1]) b.set(x + 7, 8, z + dz, COL.ink); // the handlebars
  b.set(x + 3, 2, z + 1, COL.ink);
  b.set(x + 3, 2, z - 1, COL.ink); // pedals
  if (load === "crate") {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) b.set(x + dx, 6, z + dz, COL.wood);
    b.box(x - 1, 7, z - 1, 3, 2, 3, COL.wood);
    // Packets of powder: white with a blue band.
    b.set(x - 1, 9, z, COL.paper);
    b.set(x, 9, z, COL.powder);
    b.set(x + 1, 9, z, COL.paper);
    b.set(x, 9, z - 1, COL.paper);
    b.set(x, 10, z, COL.paper);
  } else {
    b.box(x + 8, 6, z - 1, 2, 2, 3, COL.woodHi);
    b.set(x + 8, 8, z, COL.choc);
  }
  b.set(x + 9, 7, z, COL.lit, "glow"); // a small lantern on the front
}

// A painted board on a pole: no letters, a coloured band and marks.
function sign(b: Builder, x: number, y: number, z: number, w: number, band: number) {
  // A framed board: a coloured top band and a painted line, flush with the face.
  b.box(x, y, z, w, 3, 1, COL.paper);
  for (let dx = 0; dx < w; dx++) b.set(x + dx, y + 2, z, band);
  for (let dx = 1; dx < w - 1; dx++) b.set(x + dx, y + 1, z, dx % 3 === 0 ? COL.paper : band);
  b.set(x - 1, y, z, COL.wood);
  b.set(x + w, y, z, COL.wood);
  b.set(x - 1, y + 1, z, COL.wood);
  b.set(x + w, y + 1, z, COL.wood);
}

function plant(b: Builder, x: number, z: number) {
  b.set(x, 0, z, COL.pot);
  b.set(x, 1, z, COL.leaf, "leaf");
  b.set(x - 1, 2, z, COL.leafHi, "leaf");
  b.set(x + 1, 2, z, COL.leaf, "leaf");
  b.set(x, 2, z, COL.leafHi, "leaf");
  b.set(x, 3, z, COL.leaf, "leaf");
}

function stall(b: Builder, o: BuildOpts, t: (typeof TRADE)[Trade]): Partial<Model> {
  if (o.trade === "factory") {
    // A bicycle loaded with packets, a sign on a pole, a folding table and a mixing tub.
    bicycle(b, 1, 4, COL.frame2, "crate");
    sign(b, 11, 3, 1, 3, COL.powder); // the sign stands at the back of the table, facing you
    b.box(10, 2, 1, 5, 1, 3, COL.woodHi);
    for (const [lx, lz] of [[10, 1], [14, 1], [10, 3], [14, 3]]) for (let y = 0; y < 2; y++) b.set(lx, y, lz, COL.wood);
    for (const x of [11, 13]) {
      b.set(x, 3, 2, COL.paper);
      b.set(x, 4, 2, COL.powder);
    }
    b.set(12, 3, 2, COL.paper);
    b.set(12, 3, 3, COL.lit, "glow");
    b.box(16, 0, 1, 3, 2, 3, 0x6b7280);
    for (let x = 17; x < 18; x++) b.set(x, 2, 2, COL.paper);
    plant(b, 17, 5);
    crates(b, 10, 5, 2, COL.cream);
    return { door: [5, 0, 6], roof: [0, 11, 3] };
  }
  if (o.trade === "shop") {
    // A market stall: a counter of sweets under a striped awning, a sign, a lantern; a bicycle with a basket.
    b.box(0, 0, 0, 7, 3, 3, COL.wood);
    for (let x = 1; x < 6; x++) b.set(x, 1, 3, COL.cream);
    for (const [x, z] of [[0, 0], [6, 0], [0, 2], [6, 2]]) for (let y = 3; y < 7; y++) b.set(x, y, z, COL.woodHi);
    for (let x = -1; x <= 7; x++)
      for (let z = -1; z <= 3; z++) b.set(x, 7 + (z < 1 ? 1 : 0), z, (x + 10) % 2 ? t.stripeA : t.stripeB);
    for (let x = -1; x <= 7; x++) b.set(x, 6, 3, (x + 10) % 2 ? t.stripeA : t.stripeB);
    sign(b, 1, 9, 2, 5, t.stripeA);
    b.set(1, 3, 1, COL.choc);
    b.set(2, 3, 1, COL.choc);
    b.set(2, 4, 1, COL.choc);
    b.set(4, 3, 1, COL.cream);
    b.set(5, 3, 1, COL.cream);
    b.set(4, 4, 1, COL.gold);
    b.set(3, 5, 3, COL.lit, "glow");
    crates(b, 9, 1, 3, COL.wood);
    bicycle(b, -2, 6, COL.frame, "basket");
    plant(b, 9, 4);
    return { door: [3, 0, 4], roof: [3, 11, 2] };
  }
  // A card maker's workshop front: a bench of card stacks under a beam, a
  // cloth curtain, a standing sign, a paper lantern and a handcart.
  b.box(0, 0, 0, 7, 2, 3, COL.wood);
  for (const [x, z] of [[0, 0], [6, 0], [0, 2], [6, 2]]) for (let y = 2; y < 7; y++) b.set(x, y, z, COL.wood);
  for (let x = -1; x <= 7; x++) for (let z = -1; z <= 3; z++) b.set(x, 7, z, z % 2 ? t.roof : COL.wood);
  for (let x = 1; x < 6; x++) if (x !== 3) for (let y = 5; y < 7; y++) b.set(x, y, 2, COL.cloth);
  for (const [x, h] of [[1, 2], [2, 3], [4, 2], [5, 1]] as [number, number][]) {
    for (let y = 2; y < 2 + h; y++) b.set(x, y, 1, COL.paper);
    b.set(x, 2 + h, 1, 0xc0392b);
  }
  b.box(8, 0, 2, 1, 6, 1, COL.paper);
  b.set(8, 5, 3, 0xc0392b);
  for (const y of [1, 3]) b.set(8, y, 3, COL.ink);
  b.set(-1, 4, 3, COL.lit, "glow");
  b.set(-1, 5, 3, 0xc0392b);
  b.set(-1, 6, 3, COL.dark);
  vehicle(b, 10, 4, o.year, t.accent);
  plant(b, 12, 1);
  return { door: [3, 0, 4], roof: [3, 8, 1] };
}

function shopFront(b: Builder, x0: number, z0: number, w: number, h: number, d: number, t: (typeof TRADE)[Trade], o: BuildOpts) {
  block(b, x0, z0, w, h, d, t, o.trade);
  const zf = z0 + d - 1;
  const dx = x0 + Math.floor(w / 2) - 1;
  doorway(b, dx, zf, 2, 3);
  for (let x = x0 + 1; x < dx - 0; x++) for (let y = 1; y < 3; y++) b.set(x, y, zf, COL.unlit, "glow");
  for (let x = dx + 2; x < x0 + w - 1; x++) for (let y = 1; y < 3; y++) b.set(x, y, zf, COL.unlit, "glow");
  if (o.trade === "shop") awning(b, x0, 4, zf + 1, w, t);
  else for (let x = x0; x < x0 + w; x++) b.set(x, 4, zf + 1, t.accent);
  return [dx + 1, 0, zf + 1] as [number, number, number];
}

function build(o: BuildOpts): Model {
  const b = new Builder();
  const t = TRADE[o.trade];
  const extra = o.grand ? 4 : 0;
  let door: [number, number, number] = [0, 0, 0];
  let roof: [number, number, number] = [0, 0, 0];
  let lamp: [number, number, number];
  let topBand: [number, number, number, number, number] | null = null; // x0, y, z0, w, d

  if (o.stage === 0) {
    const s = stall(b, o, t);
    door = s.door!;
    roof = s.roof!;
    lamp = lampPost(b, -3, 3, 6, o.year);
  } else if (o.stage === 1) {
    const h = 7 + extra;
    door = shopFront(b, 0, 0, 9, h, 7, t, o);
    roof = [4, h + 1, 3];
    topBand = [0, h, 0, 9, 7];
    if (o.trade === "shop") cap(b, "shop", 0, h + 1, 0, 9, 7, t);
    lamp = lampPost(b, -3, 8, 7, o.year);
    if (o.trade === "shop") crates(b, 10, 6, 4, COL.cream);
    else if (o.trade === "factory") {
      b.box(10, 0, 5, 2, 3, 2, t.accent);
      b.box(10, 0, 2, 2, 2, 2, COL.cream);
    } else b.box(10, 0, 6, 4, 1, 1, COL.wood);
  } else if (o.stage === 2) {
    const hs = [7, 9 + extra, 8];
    let x = 0;
    for (let i = 0; i < 3; i++) {
      const dr = shopFront(b, x, 0, 7, hs[i], 7, t, o);
      if (i === 1) {
        door = dr;
        roof = [x + 3, hs[i] + 1, 3];
        topBand = [x, hs[i], 0, 7, 7];
      }
      if (o.trade === "shop" && i !== 1) cap(b, "shop", x, hs[i] + 1, 0, 7, 7, t);
      if (o.trade === "factory" && i === 2) b.box(x + 4, hs[i] + 1, 1, 2, 5, 2, 0x6b3a2c);
      if (o.trade === "tech" && i === 0) for (let k = 1; k < 6; k++) b.set(x + 3, hs[i] + k, 3, COL.dark);
      x += 7;
    }
    lamp = lampPost(b, -3, 8, 7, o.year);
    vehicle(b, 22, 9, o.year, t.accent);
  } else if (o.stage === 3) {
    const h = 8;
    b.box(0, 0, 0, 18, h, 10, t.wall);
    b.windows(0, 0, 0, 18, h, 10, 3, 2, o.trade === "tech");
    // A saw-tooth roof.
    for (let x = 0; x < 18; x++) {
      const step = x % 6;
      for (let y = 0; y <= Math.min(step, 3); y++) for (let z = 0; z < 10; z++) if (z === 0 || z === 9 || y === Math.min(step, 3)) b.set(x, h + y, z, step < 4 ? t.roof : COL.glass);
    }
    // The loading door.
    for (let x = 11; x < 15; x++) for (let y = 0; y < 5; y++) b.set(x, y, 9, t.accent);
    // An office at the front.
    const oh = 10 + extra;
    block(b, 1, 9, 7, oh, 6, t, o.trade);
    doorway(b, 3, 14, 2, 3);
    door = [4, 0, 15];
    roof = [4, oh + 1, 12];
    topBand = [1, oh, 9, 7, 6];
    if (o.trade === "tech") {
      for (let y = h; y < h + 12; y++) b.set(16, y, 2, COL.dark);
      b.set(15, h + 11, 2, COL.dark);
      b.set(17, h + 11, 2, COL.dark);
      b.set(16, h + 12, 2, COL.lamp, "lamp");
    } else {
      const ch = o.trade === "shop" ? 6 : 12;
      b.box(15, h, 2, 2, ch, 2, o.trade === "factory" ? 0x6b3a2c : t.accent);
      if (o.grand) b.box(12, h, 2, 2, ch - 2, 2, o.trade === "factory" ? 0x6b3a2c : t.accent);
    }
    crates(b, 19, 7, 6, COL.cream);
    lamp = lampPost(b, -3, 16, 8, o.year);
    vehicle(b, 10, 13, o.year, t.accent);
  } else if (o.stage === 4) {
    const th = 20 + extra;
    b.box(10, 0, -4, 14, 7, 9, t.wall);
    b.windows(10, 0, -4, 14, 7, 9, 3, 2, o.trade === "tech");
    if (o.trade !== "tech") b.box(20, 7, -2, 2, 8, 2, o.trade === "factory" ? 0x6b3a2c : t.accent);
    b.box(0, 0, 0, 10, th, 10, t.wall);
    b.windows(0, 0, 0, 10, th, 10, 2, 3, o.trade === "tech");
    for (let x = 0; x < 10; x++) for (let z = 0; z < 10; z++) b.set(x, th, z, t.roof);
    cap(b, o.trade, 0, th + 1, 0, 10, 10, t);
    if (o.trade === "shop") awning(b, 10, 4, 5, 14, t);
    // An entrance canopy.
    for (let x = 2; x < 8; x++) b.set(x, 3, 10, t.accent);
    doorway(b, 4, 9, 2, 3);
    door = [5, 0, 10];
    roof = [5, th + 1, 5];
    topBand = [0, th - 1, 0, 10, 10];
    tree(b, 12, 0, 12);
    lamp = lampPost(b, -3, 12, 8, o.year);
    vehicle(b, 13, 15, o.year, t.accent);
  } else {
    const th = 28 + extra;
    // Two low wings.
    b.box(-9, 0, 1, 8, 8, 8, t.wall);
    b.windows(-9, 0, 1, 8, 8, 8, 2, 2, o.trade === "tech");
    b.box(11, 0, 1, 8, 10, 8, t.wall);
    b.windows(11, 0, 1, 8, 10, 8, 2, 2, o.trade === "tech");
    cap(b, o.trade, 11, 10, 1, 8, 8, t);
    if (o.trade === "shop") {
      awning(b, -9, 4, 9, 8, t);
      awning(b, 11, 4, 9, 8, t);
    }
    // The tower, with a setback and a roof garden.
    b.box(0, 0, 0, 10, th, 10, t.wall);
    b.windows(0, 0, 0, 10, th, 10, 2, 3, o.trade === "tech");
    for (let x = 0; x < 10; x++) for (let z = 0; z < 10; z++) b.set(x, th, z, (x + z) % 3 ? COL.leaf : COL.leafHi, "leaf");
    b.box(2, th + 1, 2, 6, 6, 6, t.wallHi);
    b.windows(2, th + 1, 2, 6, 6, 6, 2, 1, o.trade === "tech");
    tree(b, 0, th + 1, 9, 2);
    tree(b, 9, th + 1, 0, 2);
    tree(b, 9, th + 1, 9, 2);
    for (let x = 2; x < 8; x++) for (let z = 2; z < 8; z++) b.set(x, th + 7, z, t.roof);
    if (o.trade === "tech") for (let y = th + 8; y < th + 14; y++) b.set(5, y, 5, COL.dark);
    doorway(b, 4, 9, 2, 4);
    for (let x = 1; x < 9; x++) b.set(x, 4, 10, t.accent);
    door = [5, 0, 10];
    if (o.trade === "shop") cap(b, "shop", 2, th + 8, 2, 6, 6, t);
    roof = [5, th + (o.trade === "tech" ? 14 : o.trade === "shop" ? 11 : 8), 5];
    topBand = [2, th + 6, 2, 6, 6];
    tree(b, -6, 8, 6, 2);
    tree(b, 15, 10, 6, 2);
    lamp = lampPost(b, -3, 13, 8, o.year);
    vehicle(b, 12, 14, o.year, t.accent);
  }

  // The grand version: lit trim in gold and flower boxes on the front.
  if (o.grand && topBand) goldBand(b, topBand[0], topBand[1], topBand[2], topBand[3], topBand[4]);
  // Each 100 adds one special gold detail, so inventive buildings look different.
  for (const g of o.golds) {
    if (g === 1) for (let y = 0; y < 4; y++) {
      b.set(door[0] - 2, y, door[2] - 1, COL.gold, "gold");
      b.set(door[0] + 1, y, door[2] - 1, COL.gold, "gold");
    }
    if (g === 2) for (let x = door[0] - 1; x <= door[0]; x++) b.set(x, 5, door[2], COL.gold, "gold");
    if (g === 3 && topBand && !o.grand) goldBand(b, topBand[0], topBand[1], topBand[2], topBand[3], topBand[4]);
    if (g === 3 && (o.grand || !topBand)) b.set(roof[0] - 1, roof[1], roof[2], COL.gold, "gold");
    if (g === 4) {
      for (let y = 0; y < 3; y++) b.set(roof[0], roof[1] + y, roof[2], COL.dark);
      b.set(roof[0] + 1, roof[1] + 2, roof[2], COL.gold, "gold");
      b.set(roof[0] + 2, roof[1] + 2, roof[2], COL.gold, "gold");
      b.set(roof[0] + 1, roof[1] + 1, roof[2], COL.gold, "gold");
    }
    if (g === 5) {
      const [fx, , fz] = [door[0] + 4, 0, door[2] + 3];
      b.box(fx, 0, fz, 2, 2, 2, COL.white);
      b.set(fx, 2, fz, COL.gold, "gold");
      b.set(fx + 1, 2, fz, COL.gold, "gold");
      b.set(fx, 3, fz, COL.gold, "gold");
    }
  }

  // The pavement under it all.
  const all = [...b.map.values()];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxY = 0;
  for (const v of all) {
    minX = Math.min(minX, v.x);
    maxX = Math.max(maxX, v.x);
    minZ = Math.min(minZ, v.z);
    maxZ = Math.max(maxZ, v.z);
    maxY = Math.max(maxY, v.y);
  }
  // Phase 24: a studded lawn plate with a stone path from the door to the front edge.
  for (let x = minX - 2; x <= maxX + 2; x++)
    for (let z = minZ - 2; z <= maxZ + 3; z++) {
      const edge = x === minX - 2 || x === maxX + 2 || z === minZ - 2 || z === maxZ + 3;
      const onPath = z > door[2] && (x === door[0] || x === door[0] - 1);
      b.set(x, -1, z, edge ? COL.kerb : onPath ? COL.path : (x + z) % 2 ? COL.ground : COL.ground2);
    }
  const vox = [...b.map.values()];
  // Centre the model on the origin, so every stage turns about its middle.
  const cx = Math.round((minX + maxX) / 2);
  const cz = Math.round((minZ + maxZ) / 2);
  for (const v of vox) {
    v.x -= cx;
    v.z -= cz;
  }
  const shift = (p: [number, number, number]): [number, number, number] => [p[0] - cx, p[1], p[2] - cz];
  return {
    vox,
    door: shift(door),
    roof: shift(roof),
    lamp: shift(lamp),
    front: shift([door[0], 0, door[2] + 2]),
    size: [maxX - minX + 5, maxY + 2, maxZ - minZ + 6],
  };
}

const cache = new Map<string, Model>();
export function model(o: BuildOpts): Model {
  const era = o.year < 1930 ? 0 : o.year < 1950 ? 1 : o.year < 1965 ? 2 : o.year < 1980 ? 3 : o.year < 2005 ? 4 : 5;
  const key = `${o.trade}:${o.stage}:${o.grand}:${[...o.golds].sort().join("")}:${era}`;
  let m = cache.get(key);
  if (!m) {
    m = build({ ...o, golds: [...o.golds].sort() });
    cache.set(key, m);
  }
  return m;
}

// The stage after each turn: stage t after turn t; grand when the turn
// scored 85 or 100 (tier 0 or 1); each 100 so far adds its gold detail.
export function stageAfter(trade: Trade, tiers: number[], turnsDone: number, year: number): BuildOpts {
  const last = turnsDone > 0 ? tiers[turnsDone - 1] : 4;
  return {
    trade,
    stage: Math.min(5, turnsDone),
    grand: turnsDone > 0 && last <= 1,
    golds: tiers.slice(0, turnsDone).flatMap((tier, i) => (tier === 0 ? [i + 1] : [])),
    year,
  };
}

export const COLOURS = COL;
