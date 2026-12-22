// Day 1's first two buildings, from the kit (phase 25, Part B).
// One main object filling most of the space, at most four small things
// beside it with clear gaps, a strong outline, four or five colours and one
// bright colour that belongs to the company (this day: blue).
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, CylinderGeometry, Vector3, type Object3D } from "three";
import { BRICK, Kit, PLATE, piece, reseed } from "./kit";

export const C = {
  blue: 0x2f6fd6, // the company's colour
  white: 0xf3f0e6,
  wood: 0x8f6038,
  woodHi: 0xb98552,
  dark: 0x363a48,
  tyre: 0x1f2129,
  rim: 0xc9ced8,
  leaf: 0x3f9046,
  leafHi: 0x5cb058,
  pot: 0xb4653a,
  brick: 0xb4533c,
  brickHi: 0xc4654a,
  trim: 0xeee2c6,
  roof: 0x4a4f5e,
  skin: 0xc68a5e,
  shirt: 0xe0b23a,
  tub: 0x7f8ea6,
};

export const glassMat = () => new MeshStandardMaterial({ color: 0x9cc4dd, roughness: 0.15, emissive: 0x000000, flatShading: true });
export const lampGlassMat = () => new MeshStandardMaterial({ color: 0xfff1c4, roughness: 0.3, emissive: 0x000000, flatShading: true });

export type Tap = "door" | "awning" | "packets" | "bell" | "lamp" | "window" | "plant" | "crate";

export interface Built {
  group: Group;
  layers: Group[]; // bottom to top, for building up and knocking down
  taps: { obj: Object3D; kind: Tap }[];
  glass: Mesh[]; // windows: lit at night or by a tap
  lamps: Mesh[]; // lantern glass
  door: Vector3; // where the path should arrive
  radius: number; // for framing
  height: number;
  /** The sign board (phase 26: covered by a cloth until the end): centre x, bottom y, front z, size. */
  sign?: { x: number; y: number; z: number; w: number; h: number };
  studs: number;
  /** Phase 26: the height of the main roof (the roof upgrade and stars stand on it). */
  roof?: number;
  /** Phase 26: one moving detail, called each drawn frame with the time in seconds. */
  tick?: (t: number) => void;
  /** Phase 26: the shed's crooked sign (a 25 on the first question straightens it). */
  crooked?: Object3D;
  awning?: Group;
  doorPivot?: Group;
  person?: Group;
}

export type StallVersion = 1 | 2 | 3;

function packet(k: Kit, x: number, y: number, z: number) {
  k.box(x, y, z, 1.3, 1.0, 0.8, C.white, { studs: false });
  k.box(x - 0.02, y + 0.35, z - 0.02, 1.34, 0.32, 0.84, C.blue, { studs: false, edge: false });
}

function packetStack(x: number, y: number, z: number, n: number): Group {
  return piece((k) => {
    for (let i = 0; i < n; i++) packet(k, x, y + i * 1.05, z);
  });
}

/** A bicycle side-on (wheels face the camera), front wheel toward +x. */
export function bicycle(x: number, z: number, load: boolean): { group: Group; bell: Group } {
  const r = 1.55;
  const rear: [number, number, number] = [x, r, z];
  const front: [number, number, number] = [x + 4.6, r, z];
  const crank: [number, number, number] = [x + 1.9, r + 0.1, z];
  const seat: [number, number, number] = [x + 1.5, r + 2.5, z];
  const head: [number, number, number] = [x + 4.0, r + 2.4, z];
  const g = piece((k) => {
    k.wheel(rear[0], rear[1], z, r, C.tyre, C.rim);
    k.wheel(front[0], front[1], z, r, C.tyre, C.rim);
    const tube = 0.13;
    k.rod(rear, crank, tube, C.dark);
    k.rod(rear, seat, tube, C.dark);
    k.rod(crank, seat, tube, C.dark);
    k.rod(crank, head, tube, C.dark);
    k.rod(seat, head, tube, C.dark);
    k.rod(head, front, tube, C.dark);
    k.rod([seat[0] - 0.3, seat[1] + 0.5, z], seat, tube, C.dark);
    k.box(seat[0] - 1.0, seat[1] + 0.5, z - 0.4, 1.5, 0.35, 0.8, C.tyre, { studs: false }); // saddle
    k.rod(head, [head[0] - 0.3, head[1] + 0.9, z], tube, C.dark);
    k.rod([head[0] - 0.3, head[1] + 0.9, z - 1.0], [head[0] - 0.3, head[1] + 0.9, z + 1.0], 0.11, C.dark); // handlebars
    k.cyl(crank[0], crank[1] - 0.001, z - 0.35, 0.45, 0.7, C.rim, { seg: 10 }); // chainring
    if (load) {
      // A rack over the back wheel with a crate of packets.
      k.box(rear[0] - 1.2, r + 1.9, z - 0.8, 2.2, 0.25, 1.6, C.dark, { studs: false });
      k.box(rear[0] - 1.1, r + 2.15, z - 0.75, 2.0, 1.1, 1.5, C.woodHi, { studs: true });
    }
  });
  const bell = piece((k) => k.cyl(head[0] - 0.3, head[1] + 0.85, z + 0.6, 0.22, 0.25, C.rim, { seg: 10 }));
  g.add(bell);
  return { group: g, bell };
}

function plant(x: number, z: number, tall = 1): Group {
  return piece((k) => {
    k.cyl(x, 0, z, 0.8, 1.2, C.pot, { seg: 12 });
    k.cyl(x, 1.2, z, 1.1, 1.0 * tall, C.leaf, { seg: 12 });
    k.cyl(x, 1.2 + tall, z, 0.75, 0.9, C.leafHi, { seg: 12, studs: true });
  });
}

function lantern(x: number, top: number, z: number, glass: Mesh[]): Group {
  return piece((k) => {
    k.rod([x, top, z], [x, top - 1.0, z], 0.06, C.dark, false);
    k.box(x - 0.55, top - 1.25, z - 0.55, 1.1, 0.25, 1.1, C.dark, { studs: false });
    k.box(x - 0.55, top - 2.75, z - 0.55, 1.1, 0.25, 1.1, C.dark, { studs: false });
    const g = new Mesh(new BoxGeometry(0.8, 1.25, 0.8).translate(x, top - 2.0, z), lampGlassMat());
    glass.push(g);
    k.extra(g);
  });
}

/** A street lamp: base, post, lantern with glass, cap and finial. */
export function streetLamp(x: number, z: number, h: number, glass: Mesh[]): Group {
  return piece((k) => {
    k.cyl(x, 0, z, 0.7, 0.6, C.dark, { seg: 10 });
    k.rod([x, 0.6, z], [x, h, z], 0.16, C.dark);
    k.box(x - 0.7, h, z - 0.7, 1.4, 0.25, 1.4, C.dark, { studs: false });
    const g = new Mesh(new BoxGeometry(1.0, 1.4, 1.0).translate(x, h + 0.95, z), lampGlassMat());
    glass.push(g);
    k.extra(g);
    for (const [dx, dz] of [[-0.55, -0.55], [0.45, -0.55], [-0.55, 0.45], [0.45, 0.45]]) k.box(x + dx, h + 0.25, z + dz, 0.1, 1.4, 0.1, C.dark, { studs: false, edge: false });
    k.slope(x - 0.8, h + 1.65, z - 0.8, 1.6, 0.8, 0.8, C.dark, "front");
    k.slope(x - 0.8, h + 1.65, z, 1.6, 0.8, 0.8, C.dark, "back");
    k.cyl(x, h + 2.4, z, 0.18, 0.4, C.dark, { seg: 8 });
  });
}

export function stall(version: StallVersion = 1): Built {
  reseed(11 + version);
  const k = new Kit();
  const taps: Built["taps"] = [];
  const glass: Mesh[] = [];
  const lamps: Mesh[] = [];
  const W = version === 3 ? 12 : 10;
  const x0 = -W / 2;
  // The counter: wood planks with a lighter top, the front in the company colour on version 2.
  k.layer("a");
  k.box(x0, 0, -1, W, BRICK * 2.4, 3.2, version === 2 ? C.blue : C.wood, { studs: false });
  for (let i = 1; i < W / 2; i++) if (version !== 2) k.box(x0 + i * 2 - 0.08, 0.3, 2.2, 0.16, BRICK * 2.4 - 0.6, 0.06, C.woodHi, { studs: false, edge: false });
  k.layer("b");
  k.box(x0 - 0.3, BRICK * 2.4, -1.3, W + 0.6, PLATE, 3.8, C.woodHi, { studs: false });
  const top = BRICK * 2.4 + PLATE;
  // Two posts holding the awning.
  const postZ = version === 2 ? 2.0 : -1.0;
  k.box(x0 + 0.2, top, postZ, 0.6, 6.5, 0.6, C.wood, { studs: false });
  k.box(x0 + W - 0.8, top, postZ, 0.6, 6.5, 0.6, C.wood, { studs: false });
  if (version !== 2) k.box(x0, 0, -1.3, W, BRICK, 0.2, C.wood, { studs: false, edge: false });
  k.layer("c");
  // The sign: a white board on the back posts with the company's band and a packet drawn on it.
  const signY = top + 6.6;
  k.box(x0 + 1.5, signY, -1.2, W - 3, 2.6, 0.5, C.white, { studs: true });
  k.box(x0 + 1.5, signY + 1.9, -1.25, W - 3, 0.7, 0.6, C.blue, { studs: false, edge: false });
  k.box(-0.6, signY + 0.45, -0.68, 1.2, 1.1, 0.1, C.blue, { studs: false, edge: false });
  k.box(-0.62, signY + 0.8, -0.66, 1.24, 0.3, 0.1, C.white, { studs: false, edge: false });
  const built = k.finish();
  const group = built.group;
  // The awning: its own piece, so it can flap and sag.
  const awning = piece((a) => a.awning(x0 - 0.6, top + 6.3, -1.4, W + 1.2, 4.6, 1.8, C.blue, C.white));
  group.add(awning);
  taps.push({ obj: awning, kind: "awning" });
  // Three neat stacks of packets and a round tub of powder.
  const stacks = version === 3 ? [-4.4, -2.4, -0.4] : [-3.6, -1.6, 0.4];
  for (const [i, sx] of stacks.entries()) {
    const s = packetStack(sx, top, 0.2 + (i % 2) * 0.3, 3 - (i === 1 ? 0 : 1));
    group.add(s);
    taps.push({ obj: s, kind: "packets" });
  }
  const tub = piece((t) => {
    t.cyl(x0 + W - 2.0, top, 0.8, 1.05, 1.3, C.tub, { seg: 16 });
    t.cyl(x0 + W - 2.0, top + 1.3, 0.8, 0.85, 0.12, C.white, { seg: 16 });
    t.cyl(x0 + W - 1.7, top + 1.42, 0.7, 0.35, 0.35, C.white, { seg: 10, studs: true });
  });
  group.add(tub);
  taps.push({ obj: tub, kind: "packets" });
  // A lantern hanging from the awning's front.
  const lan = lantern(0, top + 4.6, 2.6, lamps);
  group.add(lan);
  taps.push({ obj: lan, kind: "lamp" });
  // Beside it, clear of the stall: a bicycle (versions 1 and 2), a plant, and on version 3 two crates.
  if (version !== 3) {
    const bx = version === 2 ? W / 2 + 3 : -W / 2 - 8.2;
    const bike = bicycle(bx, 1.5, true);
    group.add(bike.group);
    taps.push({ obj: bike.group, kind: "bell" });
  } else {
    const crates = piece((c) => {
      c.box(-W / 2 - 4.5, 0, 0, 2.6, 2.2, 2.2, C.woodHi, { studs: true });
      c.box(-W / 2 - 4.2, 2.2, 0.2, 2.0, 1.8, 1.8, C.woodHi, { studs: true });
    });
    group.add(crates);
    taps.push({ obj: crates, kind: "crate" });
  }
  const pl = plant(version === 2 ? -W / 2 - 2.0 : W / 2 + 2.2, 0.6);
  group.add(pl);
  taps.push({ obj: pl, kind: "plant" });
  const layers = [built.layers.get("a")!, built.layers.get("b")!, built.layers.get("c")!, awning];
  return {
    group, layers, taps, glass, lamps, door: new Vector3(0, 0, 2.6),
    radius: version === 3 ? 10 : 11, height: signY + 2.6, studs: built.studCount, awning,
    sign: { x: x0 + 1.5 + (W - 3) / 2, y: signY, z: -0.58, w: W - 3, h: 2.6 },
  };
}

/** A brick wall along x at depth z, with openings left out. */
function wall(k: Kit, x0: number, x1: number, z: number, rows: number, holes: [number, number, number, number][], colour: number, depth = 1, from = 0) {
  for (let r = from; r < rows; r++) {
    const y = r * BRICK;
    let x = x0;
    const stagger = r % 2 === 0 ? 2 : 1;
    let first = true;
    while (x < x1 - 1e-6) {
      const len = Math.min(first ? stagger : 2, x1 - x);
      first = false;
      const mid = x + len / 2;
      const hole = holes.some(([hx0, hx1, hy0, hy1]) => mid > hx0 && mid < hx1 && y + 0.01 >= hy0 && y < hy1);
      if (!hole) k.box(x, y, z, len, BRICK, depth, (r + Math.round(x)) % 5 === 0 ? C.brickHi : colour, { studs: false });
      x += len;
    }
  }
}

export function shop(): Built {
  reseed(23);
  const k = new Kit();
  const taps: Built["taps"] = [];
  const glass: Mesh[] = [];
  const lamps: Mesh[] = [];
  const W = 14;
  const D = 7;
  const rows = 9;
  const H = rows * BRICK;
  const x0 = -W / 2;
  const zf = 1; // the front wall's outer face is at z = zf + 1
  const doorX: [number, number] = [-1.4, 1.4];
  const winL: [number, number] = [-6.2, -2.6];
  const winR: [number, number] = [2.6, 6.2];
  const holes: [number, number, number, number][] = [
    [doorX[0], doorX[1], 0, BRICK * 5],
    [winL[0], winL[1], BRICK, BRICK * 5],
    [winR[0], winR[1], BRICK, BRICK * 5],
  ];
  k.layer("a");
  k.box(x0 - 0.4, 0, zf - D - 0.4, W + 0.8, PLATE, D + 1.8, C.trim, { studs: false }); // the step and base
  wall(k, x0, x0 + W, zf, Math.ceil(rows / 2), holes, C.brick);
  wall(k, x0, x0 + W, zf - D + 1, Math.ceil(rows / 2), [], C.brick);
  for (const sx of [x0, x0 + W - 1]) for (let r = 0; r < Math.ceil(rows / 2); r++) k.box(sx, r * BRICK, zf - D + 2, 1, BRICK, D - 2, C.brick, { studs: false });
  k.layer("b");
  wall(k, x0, x0 + W, zf, rows, holes, C.brick, 1, Math.ceil(rows / 2));
  wall(k, x0, x0 + W, zf - D + 1, rows, [], C.brick, 1, Math.ceil(rows / 2));
  for (const sx of [x0, x0 + W - 1]) for (let r = Math.ceil(rows / 2); r < rows; r++) k.box(sx, r * BRICK, zf - D + 2, 1, BRICK, D - 2, C.brick, { studs: false });
  // Lintels over the door and windows, in the trim colour.
  k.box(doorX[0] - 0.4, BRICK * 5, zf - 0.05, doorX[1] - doorX[0] + 0.8, 0.6, 1.2, C.trim, { studs: false });
  k.box(winL[0] - 0.3, BRICK * 5, zf - 0.05, winL[1] - winL[0] + 0.6, 0.6, 1.2, C.trim, { studs: false });
  k.box(winR[0] - 0.3, BRICK * 5, zf - 0.05, winR[1] - winR[0] + 0.6, 0.6, 1.2, C.trim, { studs: false });
  k.box(winL[0] - 0.3, BRICK - 0.3, zf + 0.6, winL[1] - winL[0] + 0.6, 0.3, 0.8, C.trim, { studs: false });
  k.box(winR[0] - 0.3, BRICK - 0.3, zf + 0.6, winR[1] - winR[0] + 0.6, 0.3, 0.8, C.trim, { studs: false });
  // Big shop windows with a white frame.
  for (const [a, b] of [winL, winR]) glass.push(k.window(a, BRICK, zf + 0.5, b - a, BRICK * 4, C.white, glassMat()));
  // Inside the windows: a shelf of packets (seen through the glass).
  for (const [a, b] of [winL, winR]) {
    k.box(a + 0.3, BRICK * 2, zf - 0.6, b - a - 0.6, 0.25, 0.9, C.wood, { studs: false, edge: false });
    for (let x = a + 0.5; x < b - 1; x += 1.1) {
      k.box(x, BRICK * 2 + 0.25, zf - 0.5, 0.9, 0.8, 0.6, C.white, { studs: false, edge: false });
      k.box(x, BRICK * 2 + 0.5, zf - 0.52, 0.9, 0.25, 0.64, C.blue, { studs: false, edge: false });
    }
  }
  // The door frame.
  k.box(doorX[0] - 0.35, 0, zf + 0.5, 0.35, BRICK * 5, 0.7, C.white, { studs: false });
  k.box(doorX[1], 0, zf + 0.5, 0.35, BRICK * 5, 0.7, C.white, { studs: false });
  k.box(doorX[0], 0, zf - 0.2, doorX[1] - doorX[0], 0.1, 1.2, C.dark, { studs: false, edge: false }); // threshold, dark inside
  k.box(doorX[0], 0.1, zf - 0.9, doorX[1] - doorX[0], BRICK * 5 - 0.1, 0.2, C.dark, { studs: false, edge: false }); // the dark room behind
  k.layer("c");
  // The roof: a flat plate with a studded parapet and a chimney.
  k.box(x0 - 0.3, H, zf - D + 0.7, W + 0.6, PLATE, D + 0.6, C.roof, { studs: false });
  k.box(x0 - 0.3, H + PLATE, zf + 0.3, W + 0.6, BRICK * 0.8, 1.0, C.trim, { studs: true });
  k.box(x0 - 0.3, H + PLATE, zf - D + 0.7, W + 0.6, BRICK * 0.8, 1.0, C.trim, { studs: true });
  k.box(x0 - 0.3, H + PLATE, zf - D + 1.7, 1.0, BRICK * 0.8, D - 1.4, C.trim, { studs: true });
  k.box(x0 + W - 0.7, H + PLATE, zf - D + 1.7, 1.0, BRICK * 0.8, D - 1.4, C.trim, { studs: true });
  k.box(x0 + W - 4, H + PLATE, zf - D + 2, 2, BRICK * 3, 2, C.brick, { studs: false });
  k.box(x0 + W - 4.2, H + PLATE + BRICK * 3, zf - D + 1.8, 2.4, PLATE, 2.4, C.dark, { studs: true });
  // The sign above the awning: white board, blue band, a packet drawn on it.
  const signY = BRICK * 6.6;
  k.box(-5, signY, zf + 0.9, 10, 2.6, 0.5, C.white, { studs: true });
  k.box(-5, signY + 1.9, zf + 0.85, 10, 0.7, 0.6, C.blue, { studs: false, edge: false });
  for (const sx of [-3.6, -0.6, 2.4]) {
    k.box(sx, signY + 0.45, zf + 1.38, 1.2, 1.1, 0.1, C.blue, { studs: false, edge: false });
    k.box(sx - 0.02, signY + 0.8, zf + 1.4, 1.24, 0.3, 0.1, C.white, { studs: false, edge: false });
  }
  const built = k.finish();
  const group = built.group;
  // The door: hinged on the left, in the company colour, with a brass knob.
  const doorPivot = new Group();
  doorPivot.position.set(doorX[0], 0, zf + 0.85);
  const doorPanel = piece((d) => {
    const w = doorX[1] - doorX[0];
    d.box(0, 0.1, -0.2, w, BRICK * 5 - 0.15, 0.35, C.blue, { studs: false });
    d.box(0.35, BRICK * 2.8, -0.25, w - 0.7, BRICK * 1.6, 0.1, C.white, { studs: false, edge: false });
    d.cyl(w - 0.45, BRICK * 2.3, 0.2, 0.18, 0.2, C.shirt, { seg: 8 });
  });
  doorPivot.add(doorPanel);
  group.add(doorPivot);
  taps.push({ obj: doorPivot, kind: "door" });
  // Someone inside, who looks out when the door opens (our own simple figure).
  const person = new Group();
  const body = new Mesh(new CylinderGeometry(0.55, 0.65, 2.4, 10), new MeshStandardMaterial({ color: C.shirt, flatShading: true }));
  body.position.y = 1.2;
  const head = new Mesh(new SphereGeometry(0.55, 10, 8), new MeshStandardMaterial({ color: C.skin, flatShading: true }));
  head.position.y = 2.95;
  person.add(body, head);
  person.position.set(0.3, 0.1, zf - 0.4);
  person.visible = false;
  group.add(person);
  // The same blue and white awning over the windows and door.
  const awning = piece((a) => a.awning(x0 - 0.2, BRICK * 6.2, zf + 1, W + 0.4, 2.6, 1.4, C.blue, C.white));
  group.add(awning);
  taps.push({ obj: awning, kind: "awning" });
  for (const g of glass) taps.push({ obj: g, kind: "window" });
  // Beside it: a street lamp, crates of packets, a plant and the bicycle.
  const lamp = streetLamp(x0 - 3.2, zf + 3.2, 7.5, lamps);
  group.add(lamp);
  taps.push({ obj: lamp, kind: "lamp" });
  const crates = piece((c) => {
    c.box(W / 2 - 4.3, 0, zf + 2.0, 2.4, 1.8, 1.8, C.woodHi, { studs: false });
    for (let i = 0; i < 2; i++) packet(c, W / 2 - 4.1 + i * 1.05, 1.8, zf + 2.4);
  });
  group.add(crates);
  taps.push({ obj: crates, kind: "packets" });
  const pl = plant(doorX[1] + 1.4, zf + 2.2, 0.8);
  group.add(pl);
  taps.push({ obj: pl, kind: "plant" });
  const bike = bicycle(W / 2 + 2.0, zf + 2.2, true);
  bike.group.scale.setScalar(0.9);
  group.add(bike.group);
  taps.push({ obj: bike.group, kind: "bell" });
  const layers = [built.layers.get("a")!, built.layers.get("b")!, built.layers.get("c")!, awning];
  return {
    group, layers, taps, glass, lamps, door: new Vector3(0, 0, zf + 1.2),
    radius: 13, height: H + BRICK * 4, studs: built.studCount, awning, doorPivot, person,
    sign: { x: 0, y: BRICK * 6.6, z: zf + 1.5, w: 10, h: 2.6 },
    roof: H + PLATE + BRICK * 0.8,
  };
}
