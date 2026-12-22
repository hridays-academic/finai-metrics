// Phase 26: the nine buildings of the hidden level (0 to 20), from the kit.
// Each is clearly bigger than the last, with its own outline, materials and
// one moving detail. The small shop is phase 25's stall and the corner shop
// its brick shop (with a van now). Every one has a sign for the cloth.
import {
  AdditiveBlending,
  BoxGeometry,
  type BufferGeometry,
  InstancedMesh,
  Matrix4,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
  type Material,
  type Object3D,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit, PLATE, piece, reseed } from "./kit";
import { C, glassMat, lampGlassMat, shop, stall, streetLamp, type Built, type StallVersion } from "./models";

export { BUILDING_LOW, BUILDING_NAMES, buildingFor } from "../../lib/skyline";

const M = {
  stone: 0xd8c6a0,
  stoneHi: 0xe6d8b8,
  marble: 0xf2efe8,
  marbleHi: 0xfbf9f3,
  gold: 0xe0b23a,
  steel: 0x8e9bb0,
  glassDark: 0x3d5878,
  red: 0xc8402e,
  hedge: 0x2f7a3a,
  yellow: 0xf2c230,
  rust: 0x9a5a34,
  plank: 0x7d5433,
  plankHi: 0xa07043,
  roofDark: 0x3a3f4c,
};

/** One floor of windows on the front (along x at z) and the right side (along z at x1). */
function windowRow(k: Kit, glass: Mesh[], x0: number, x1: number, z0: number, z1: number, y: number, h: number, frame: number, mat: Material, every = 3.2) {
  const n = Math.max(1, Math.floor((x1 - x0 - 1) / every));
  const gap = (x1 - x0) / n;
  for (let i = 0; i < n; i++) glass.push(k.window(x0 + i * gap + 0.5, y, z1 + 0.05, gap - 1, h, frame, mat, false));
  const m = Math.max(1, Math.floor((z1 - z0 - 1) / every));
  const gz = (z1 - z0) / m;
  for (let i = 0; i < m; i++) {
    const p = new Mesh(new BoxGeometry(0.14, h - 0.4, gz - 1.2), mat);
    p.position.set(x1 + 0.08, y + h / 2, z0 + i * gz + gz / 2);
    k.box(x1, y, z0 + i * gz + 0.4, 0.3, 0.3, gz - 0.8, frame, { studs: false, edge: false });
    k.box(x1, y + h - 0.3, z0 + i * gz + 0.4, 0.3, 0.3, gz - 0.8, frame, { studs: false, edge: false });
    k.extra(p);
    glass.push(p);
  }
}

function finishBuilt(k: Kit, names: string[], extra: Partial<Built> & Pick<Built, "door" | "radius" | "height" | "sign">, taps: Built["taps"], glass: Mesh[], lamps: Mesh[]): Built {
  const built = k.finish();
  const layers = names.map((n) => built.layers.get(n)).filter((g): g is Group => !!g);
  return { group: built.group, layers, taps, glass: mergePanes(glass), lamps, studs: built.studCount, ...extra };
}

/**
 * A model that never moves becomes one mesh per material (studs stay
 * instanced). Materials are kept, so night light, lit windows and the
 * outline still reach it. Used for the empire's background towers.
 */
export function bake(root: Group) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const sets = new Map<string, { mat: Material; geos: BufferGeometry[]; from: Mesh[]; shadow: boolean }>();
  root.traverse((o) => {
    if (!(o instanceof Mesh) || o instanceof InstancedMesh || Array.isArray(o.material)) return;
    const geo = o.geometry as BufferGeometry;
    const key = `${(o.material as Material).uuid}|${geo.index ? 1 : 0}|${Object.keys(geo.attributes).sort().join(",")}`;
    const set = sets.get(key) ?? { mat: o.material as Material, geos: [], from: [], shadow: o.castShadow };
    set.geos.push(geo.clone().applyMatrix4(new Matrix4().multiplyMatrices(inv, o.matrixWorld)));
    set.from.push(o);
    sets.set(key, set);
  });
  for (const set of sets.values()) {
    if (set.from.length < 2) {
      for (const g of set.geos) g.dispose();
      continue;
    }
    const merged = mergeGeometries(set.geos, false);
    for (const g of set.geos) g.dispose();
    if (!merged) continue;
    const one = new Mesh(merged, set.mat);
    one.castShadow = set.shadow;
    one.receiveShadow = true;
    for (const m of set.from) m.parent?.remove(m);
    root.add(one);
  }
}

/**
 * Panes that share a material (one floor's windows) and a parent become one
 * mesh: they always light together anyway, and the tall buildings drop from
 * hundreds of draw calls to a few dozen (the weak-machine target).
 */
export function mergePanes(glass: Mesh[]): Mesh[] {
  const groups = new Map<string, Mesh[]>();
  for (const g of glass) {
    if (!g.parent || Array.isArray(g.material)) continue;
    const key = `${g.parent.uuid}:${(g.material as Material).uuid}`;
    groups.set(key, [...(groups.get(key) ?? []), g]);
  }
  const out: Mesh[] = glass.filter((g) => !g.parent || Array.isArray(g.material));
  for (const panes of groups.values()) {
    if (panes.length === 1) {
      out.push(panes[0]);
      continue;
    }
    const parts = panes.map((g) => {
      g.updateMatrix();
      return g.geometry.clone().applyMatrix4(g.matrix);
    });
    const merged = mergeGeometries(parts, false);
    if (!merged) {
      out.push(...panes);
      continue;
    }
    const first = panes[0];
    const one = new Mesh(merged, first.material);
    one.castShadow = first.castShadow;
    one.receiveShadow = first.receiveShadow;
    one.userData = { ...first.userData };
    first.parent!.add(one);
    for (const g of panes) {
      g.parent!.remove(g);
      g.geometry.dispose();
    }
    for (const c of parts) c.dispose();
    out.push(one);
  }
  return out;
}

/** Our own blocky figure (not a toy brand's): legs, body, arms, head. */
export function figure(seed: number, cheer = false): Group {
  const shirts = [0xe0b23a, 0x2f6fd6, 0xc8402e, 0x3f9046, 0x8a5cc2, 0xf3f0e6, 0x2aa198];
  const skins = [0xc68a5e, 0x8d5a3b, 0xe0b48a, 0xa86b45];
  const shirt = shirts[seed % shirts.length];
  const skin = skins[(seed * 7) % skins.length];
  return piece((k) => {
    k.box(-0.45, 0, -0.25, 0.4, 1.1, 0.5, C.dark, { studs: false });
    k.box(0.05, 0, -0.25, 0.4, 1.1, 0.5, C.dark, { studs: false });
    k.box(-0.55, 1.1, -0.3, 1.1, 1.2, 0.6, shirt, { studs: false });
    if (cheer) {
      k.box(-0.85, 2.0, -0.15, 0.3, 1.1, 0.3, shirt, { studs: false });
      k.box(0.55, 2.0, -0.15, 0.3, 1.1, 0.3, shirt, { studs: false });
    } else {
      k.box(-0.85, 1.15, -0.15, 0.3, 1.0, 0.3, shirt, { studs: false });
      k.box(0.55, 1.15, -0.15, 0.3, 1.0, 0.3, shirt, { studs: false });
    }
    k.box(-0.35, 2.3, -0.3, 0.7, 0.7, 0.6, skin, { studs: false });
  });
}

/** A small delivery van (the corner shop's, and the deliveries slot's). */
export function van(colour: number = C.blue): Group {
  return piece((k) => {
    k.box(-2.6, 0.7, -1.2, 5.2, 2.6, 2.4, colour, { studs: false });
    k.box(1.6, 0.7, -1.15, 1.6, 1.9, 2.3, C.white, { studs: true });
    k.box(2.3, 1.6, -1.2, 0.8, 0.9, 2.4, 0x9cc4dd, { studs: false, edge: false });
    k.box(-2.4, 2.0, 1.21, 3.6, 0.9, 0.05, C.white, { studs: false, edge: false });
    for (const x of [-1.6, 2.0]) for (const z of [-1.25, 1.05]) k.box(x - 0.6, 0, z, 1.2, 1.2, 0.2, C.tyre, { studs: false });
  });
}

// ---------- 0: the broken-down shed ----------

function shed(): Built {
  reseed(41);
  const k = new Kit();
  const taps: Built["taps"] = [];
  const glass: Mesh[] = [];
  const lamps: Mesh[] = [];
  const W = 9;
  const D = 6.5;
  const H = 4.6;
  const x0 = -W / 2;
  const z1 = 1.5;
  k.layer("a");
  k.box(x0 - 0.3, 0, z1 - D - 0.3, W + 0.6, PLATE, D + 0.6, 0x6b5a45, { studs: false });
  // Planks, one missing near the corner.
  for (let i = 0; i < W; i++) if (i !== 6) k.box(x0 + i, PLATE, z1 - 0.6, 1, H - (i % 3) * 0.15, 0.6, i % 2 ? M.plank : M.plankHi, { studs: false });
  k.box(x0 + 6, PLATE, z1 - 0.9, 1, H, 0.2, C.dark, { studs: false, edge: false });
  for (let i = 0; i < D - 1; i++) k.box(x0 + W - 0.6, PLATE, z1 - D + 0.6 + i, 0.6, H - 0.2, 1, i % 2 ? M.plank : M.plankHi, { studs: false });
  k.box(x0, PLATE, z1 - D, W, H, 0.6, M.plank, { studs: false });
  k.box(x0, PLATE, z1 - D + 0.6, 0.6, H, D - 1.2, M.plank, { studs: false });
  // A low door, ajar, in old wood.
  k.box(-1.2, PLATE, z1 - 0.05, 2.2, 3.2, 0.25, 0x5a3c22, { studs: false });
  k.box(0.6, PLATE + 1.5, z1 + 0.2, 0.3, 0.3, 0.2, C.rim, { studs: false, edge: false });
  // One small cracked window on the side.
  const win = glassMat();
  const p = new Mesh(new BoxGeometry(0.14, 1.4, 1.6), win);
  p.position.set(x0 + W + 0.08, 2.6, z1 - D / 2);
  k.extra(p);
  glass.push(p);
  k.layer("c");
  // A patched, sagging roof.
  k.slope(x0 - 0.6, H + PLATE, z1 - D - 0.4, W + 1.2, 1.6, D + 1.2, M.roofDark, "back");
  k.box(x0 + 1.5, H + PLATE + 0.6, z1 - 2.2, 2.4, 0.3, 1.8, M.rust, { studs: false });
  k.box(x0 + 5.2, H + PLATE + 0.3, z1 - 1.2, 1.8, 0.3, 1.4, 0x8a8f99, { studs: false });
  const lamp = piece((l) => l.box(-0.15, 0, -0.15, 0.3, 0.5, 0.5, C.dark, { studs: false }));
  lamp.position.set(1.7, 3.3, z1 + 0.3);
  const bulb = new Mesh(new SphereGeometry(0.32, 8, 6), lampGlassMat());
  bulb.position.set(1.7, 3.0, z1 + 0.55);
  lamps.push(bulb);
  // The crooked sign (the cloth covers it; a 25 on the first question straightens it).
  const sign = piece((s) => {
    s.box(-2.4, 0, 0, 4.8, 1.4, 0.3, C.white, { studs: false });
    s.box(-2.4, 1.0, -0.02, 4.8, 0.4, 0.34, C.blue, { studs: false, edge: false });
  });
  sign.position.set(-0.4, 3.75, z1 + 0.05);
  sign.rotation.z = -0.12;
  const out = finishBuilt(k, ["a", "c"], {
    door: new Vector3(0, 0, z1 + 0.5), radius: 9.5, height: H + 2.4, roof: H + PLATE + 1.4,
    sign: { x: -0.4, y: 3.65, z: z1 + 0.36, w: 4.9, h: 1.55 },
  }, taps, glass, lamps);
  out.group.add(lamp, bulb, sign);
  out.crooked = sign;
  taps.push({ obj: lamp, kind: "lamp" });
  // The weak lamp flickers.
  out.tick = (t) => {
    const m = bulb.material as MeshStandardMaterial;
    m.emissiveIntensity = Math.sin(t * 13) + Math.sin(t * 31) > 1.4 ? 0.35 : 1;
  };
  return out;
}

// ---------- 2: the corner shop, with its van ----------

function cornerShop(): Built {
  const b = shop();
  const v = van();
  v.position.set(10, 0, -4.5);
  v.rotation.y = -Math.PI / 2;
  b.group.add(v);
  b.taps.push({ obj: v, kind: "crate" });
  const y0 = 0;
  b.tick = (t) => (v.position.y = y0 + Math.abs(Math.sin(t * 9)) * 0.05);
  return b;
}

// ---------- 3: the three-floor store ----------

function store(): Built {
  reseed(53);
  const k = new Kit();
  const taps: Built["taps"] = [];
  const glass: Mesh[] = [];
  const lamps: Mesh[] = [];
  const W = 18;
  const D = 10;
  const fh = 4.4;
  const x0 = -W / 2;
  const x1 = W / 2;
  const z1 = 2;
  const z0 = z1 - D;
  const names: string[] = [];
  for (let f = 0; f < 3; f++) {
    const n = `f${f}`;
    names.push(n);
    k.layer(n);
    const y = f * fh;
    k.box(x0, y, z0, W, fh, D, f === 0 ? M.stone : M.stoneHi, { studs: false });
    k.box(x0 - 0.3, y + fh - 0.4, z0 - 0.3, W + 0.6, 0.4, D + 0.6, C.white, { studs: false });
    const mat = glassMat();
    if (f === 0) {
      glass.push(k.window(x0 + 1, 0.6, z1 + 0.05, 6, 3.2, C.white, mat));
      glass.push(k.window(x1 - 7, 0.6, z1 + 0.05, 6, 3.2, C.white, mat));
    } else {
      windowRow(k, glass, x0, x1, z0, z1, y + 1, 2.6, C.white, mat, 3.6);
      // Balconies with rails.
      k.box(x0 + 1, y + 0.6, z1, W - 2, 0.3, 1.2, C.white, { studs: false });
      for (let x = x0 + 1.2; x < x1 - 1; x += 1.4) k.box(x, y + 0.9, z1 + 1.0, 0.18, 0.9, 0.18, C.dark, { studs: false, edge: false });
      k.box(x0 + 1, y + 1.7, z1 + 0.95, W - 2, 0.18, 0.25, C.dark, { studs: false, edge: false });
    }
  }
  names.push("top");
  k.layer("top");
  k.box(x0 - 0.4, 3 * fh, z0 - 0.4, W + 0.8, 1.0, D + 0.8, C.white, { studs: true });
  // The grand entrance: two columns and a pediment.
  k.layer("f0");
  for (const cx of [-2.4, 2.4]) k.cyl(cx, 0, z1 + 1.6, 0.55, 4.0, C.white, { seg: 10 });
  k.box(-3.4, 4.0, z1 + 0.2, 6.8, 0.6, 2.2, C.white, { studs: true });
  k.box(-1.6, 0, z1 - 0.1, 3.2, 3.6, 0.3, C.dark, { studs: false, edge: false });
  // Flower beds either side.
  for (const fx of [x0 + 0.5, x1 - 4.5]) {
    k.box(fx, 0, z1 + 1.8, 4, 0.8, 1.2, C.pot, { studs: false });
    for (let i = 0; i < 5; i++) k.box(fx + 0.3 + i * 0.75, 0.8, z1 + 2.1, 0.5, 0.5, 0.5, [0xe04a6a, 0xf2c230, 0xffffff][i % 3], { studs: false, edge: false });
  }
  // The flag on the roof (it waves).
  const flag = new Group();
  const pole = piece((p) => p.box(-0.12, 0, -0.12, 0.24, 5, 0.24, C.rim, { studs: false }));
  const cloth = piece((c) => {
    c.box(0, 0, -0.06, 2.6, 1.5, 0.12, C.blue, { studs: false });
    c.box(0, 0.55, -0.07, 2.6, 0.4, 0.14, C.white, { studs: false, edge: false });
  });
  cloth.position.set(0.12, 3.4, 0);
  flag.add(pole, cloth);
  flag.position.set(x1 - 3, 3 * fh + 1, z0 + 3);
  const out = finishBuilt(k, names, {
    door: new Vector3(0, 0, z1 + 1.5), radius: 14.5, height: 3 * fh + 2, roof: 3 * fh + 1,
    sign: { x: 0, y: 4.65, z: z1 + 1.35, w: 6.4, h: 1.6 },
  }, taps, glass, lamps);
  out.group.add(flag);
  const sign = piece((s) => s.box(-3.2, 0, 0, 6.4, 1.6, 0.3, C.white, { studs: false }));
  sign.position.set(0, 4.65, z1 + 1.0);
  out.group.add(sign);
  const lamp = streetLamp(x0 - 2.5, z1 + 3.5, 7.5, lamps);
  out.group.add(lamp);
  taps.push({ obj: lamp, kind: "lamp" });
  for (const g of glass) taps.push({ obj: g, kind: "window" });
  out.tick = (t) => {
    cloth.rotation.y = Math.sin(t * 2.2) * 0.25;
    cloth.scale.x = 1 - Math.abs(Math.sin(t * 3.1)) * 0.08;
  };
  return out;
}

// ---------- 4: the factory campus ----------

function factory(): Built {
  reseed(61);
  const k = new Kit();
  const taps: Built["taps"] = [];
  const glass: Mesh[] = [];
  const lamps: Mesh[] = [];
  const W = 24;
  const D = 13;
  const H = 8.4;
  const x0 = -W / 2;
  const x1 = W / 2;
  const z1 = 2;
  const z0 = z1 - D;
  k.layer("a");
  k.box(x0 - 0.5, 0, z0 - 0.5, W + 1, PLATE, D + 1, 0x7d8290, { studs: false });
  k.box(x0, PLATE, z0, W, H, D, C.brick, { studs: false });
  k.box(x0, PLATE + H * 0.45, z1, W, 0.5, 0.4, C.trim, { studs: false, edge: false });
  windowRow(k, glass, x0, x1, z0, z1, PLATE + H * 0.55, 2.6, C.trim, glassMat(), 3.0);
  // Loading doors.
  for (const dx of [x0 + 2, x0 + 7]) k.box(dx, PLATE, z1 - 0.05, 3.4, 3.6, 0.2, M.steel, { studs: false });
  k.layer("c");
  // The saw-tooth roof: four teeth, glass on the steep side.
  const teeth = 4;
  const tw = W / teeth;
  const roofGlass = glassMat();
  for (let i = 0; i < teeth; i++) {
    k.slope(x0 + i * tw, PLATE + H, z0, tw, 2.8, D, M.roofDark, "back");
    const g = new Mesh(new BoxGeometry(tw - 0.4, 2.4, 0.12), roofGlass);
    g.position.set(x0 + i * tw + tw / 2, PLATE + H + 1.3, z0 - 0.02);
    k.extra(g);
  }
  // Two tall chimneys with bands, and silos.
  for (const cx of [x1 - 4, x1 - 8]) {
    k.cyl(cx, PLATE + H, z0 + 3, 1.0, 9, C.brickHi, { seg: 12 });
    k.cyl(cx, PLATE + H + 7, z0 + 3, 1.05, 0.9, C.white, { seg: 12 });
  }
  for (const sz of [z0 + 2.5, z0 + 7]) {
    k.cyl(x0 - 3, 0, sz, 1.8, 10, M.steel, { seg: 14, studs: true });
  }
  // A small office at the front, with the sign.
  k.layer("a");
  k.box(x1 - 9, PLATE, z1, 7, 4.6, 3.6, C.trim, { studs: true });
  const offMat = glassMat();
  glass.push(k.window(x1 - 8.4, PLATE + 0.8, z1 + 3.65, 2.6, 2.4, C.white, offMat));
  glass.push(k.window(x1 - 5.4, PLATE + 0.8, z1 + 3.65, 2.6, 2.4, C.white, offMat));
  const out = finishBuilt(k, ["a", "c"], {
    door: new Vector3(x1 - 5.5, 0, z1 + 4), radius: 19, height: PLATE + H + 10, roof: PLATE + H + 2.8,
    sign: { x: x1 - 5.5, y: PLATE + 4.7, z: z1 + 3.9, w: 6.6, h: 1.4 },
  }, taps, glass, lamps);
  const sign = piece((s) => s.box(-3.3, 0, 0, 6.6, 1.4, 0.3, C.white, { studs: false }));
  sign.position.set(x1 - 5.5, PLATE + 4.7, z1 + 3.55);
  out.group.add(sign);
  // Smoke from the chimneys (one moving detail).
  const puffs: Mesh[] = [];
  const smoke = new MeshStandardMaterial({ color: 0xe8e8ec, transparent: true, opacity: 0.8, flatShading: true });
  for (let i = 0; i < 8; i++) {
    const p = new Mesh(new SphereGeometry(1, 6, 5), smoke);
    out.group.add(p);
    puffs.push(p);
  }
  const lamp = streetLamp(x0 + 1, z1 + 4, 7.5, lamps);
  out.group.add(lamp);
  taps.push({ obj: lamp, kind: "lamp" });
  out.tick = (t) => {
    puffs.forEach((p, i) => {
      const k2 = (t * 0.25 + i / puffs.length) % 1;
      const cx = i % 2 ? x1 - 4 : x1 - 8;
      p.position.set(cx + k2 * 3, PLATE + H + 9.5 + k2 * 7, z0 + 3 - k2 * 1.5);
      p.scale.setScalar(0.8 + k2 * 1.6);
    });
  };
  return out;
}

// ---------- 5: the glass office tower ----------

function officeTower(floors = 9, W = 12, tint = M.glassDark): Built {
  reseed(71);
  const k = new Kit();
  const taps: Built["taps"] = [];
  const glass: Mesh[] = [];
  const lamps: Mesh[] = [];
  const fh = 3.2;
  const x0 = -W / 2;
  const x1 = W / 2;
  const z1 = W / 2 - 1;
  const z0 = z1 - W;
  const names: string[] = [];
  k.layer("lobby");
  names.push("lobby");
  k.box(x0 - 2, 0, z0 - 2, W + 4, PLATE, W + 5, 0xbfc5cf, { studs: false });
  k.box(x0, PLATE, z0, W, 4.4, W, C.dark, { studs: false });
  const lobby = glassMat();
  lobby.color.set(0xffe2a0);
  lobby.emissive.set(0x6a4a14);
  glass.push(k.window(x0 + 0.6, PLATE + 0.3, z1 + 0.05, W - 1.2, 3.6, M.steel, lobby, false));
  for (let f = 0; f < floors; f++) {
    const n = `f${f}`;
    names.push(n);
    k.layer(n);
    const y = PLATE + 4.4 + f * fh;
    k.box(x0, y, z0, W, fh, W, M.steel, { studs: false });
    const mat = glassMat();
    mat.color.set(tint).lerp(mat.color, 0.5);
    windowRow(k, glass, x0, x1, z0, z1, y + 0.35, fh - 0.7, 0xd5dbe5, mat, 2.4);
  }
  k.layer("top");
  names.push("top");
  const top = PLATE + 4.4 + floors * fh;
  k.box(x0 - 0.3, top, z0 - 0.3, W + 0.6, 0.8, W + 0.6, 0xd5dbe5, { studs: true });
  k.box(x0 + 2, top + 0.8, z0 + 2, 3, 1.6, 3, M.steel, { studs: true });
  // The beacon (one moving detail): it turns and blinks.
  const beacon = new Mesh(new SphereGeometry(0.45, 8, 6), new MeshStandardMaterial({ color: 0xff5a4a, emissive: 0x000000, flatShading: true }));
  beacon.position.set(x1 - 2, top + 2.6, z0 + 2);
  const mast = piece((p) => p.box(-0.1, 0, -0.1, 0.2, 2, 0.2, C.rim, { studs: false }));
  mast.position.set(x1 - 2, top + 0.8, z0 + 2);
  const out = finishBuilt(k, names, {
    door: new Vector3(0, 0, z1 + 1.5), radius: Math.max(15, top * 0.5), height: top + 3, roof: top + 0.8,
    sign: { x: 0, y: PLATE + 4.45, z: z1 + 0.4, w: W - 2, h: 1.6 },
  }, taps, glass, lamps);
  const sign = piece((s) => s.box(-(W - 2) / 2, 0, 0, W - 2, 1.6, 0.3, C.white, { studs: false }));
  sign.position.set(0, PLATE + 4.45, z1 + 0.05);
  out.group.add(sign, beacon, mast);
  // Two cars outside.
  for (const [cx, col] of [[x0 - 4.5, M.red], [x0 - 4.5, C.white]] as const) {
    const car = piece((c) => {
      c.box(-1.1, 0.5, -2, 2.2, 1.1, 4, col, { studs: false });
      c.box(-0.9, 1.6, -1, 1.8, 0.9, 2, 0x9cc4dd, { studs: false });
      for (const z of [-1.3, 1.1]) for (const x of [-1.2, 0.95]) c.box(x, 0, z, 0.25, 0.9, 0.9, C.tyre, { studs: false, edge: false });
    });
    car.position.set(cx, 0, col === M.red ? z1 - 2 : z1 - 7);
    out.group.add(car);
  }
  for (const g of glass) taps.push({ obj: g, kind: "window" });
  out.tick = (t) => {
    const on = Math.sin(t * 3) > 0.6 ? 1 : 0.1;
    (beacon.material as MeshStandardMaterial).emissive.setRGB(0.9 * on, 0.2 * on, 0.15 * on);
  };
  return out;
}

// ---------- 6: the skyscraper, with a helipad and a helicopter ----------

function helicopter(): { group: Group; rotor: Object3D } {
  const g = piece((k) => {
    k.box(-1.6, 0.6, -1, 3.2, 1.8, 2, M.red, { studs: false });
    k.box(0.9, 1.0, -0.9, 0.9, 1.2, 1.8, 0x9cc4dd, { studs: false, edge: false });
    k.box(-4.4, 1.3, -0.3, 2.9, 0.5, 0.6, M.red, { studs: false });
    k.box(-4.6, 1.3, -0.1, 0.5, 1.3, 0.2, C.white, { studs: false });
    k.box(-1.8, 0, -1.1, 3.6, 0.2, 0.25, C.dark, { studs: false, edge: false });
    k.box(-1.8, 0, 0.85, 3.6, 0.2, 0.25, C.dark, { studs: false, edge: false });
  });
  const rotor = piece((k) => {
    k.box(-3.6, 0, -0.2, 7.2, 0.12, 0.4, C.dark, { studs: false, edge: false });
    k.box(-0.2, 0, -3.6, 0.4, 0.12, 7.2, C.dark, { studs: false, edge: false });
  });
  rotor.position.set(0, 2.55, 0);
  g.add(rotor);
  return { group: g, rotor };
}

function skyscraper(withHeli = true): Built {
  reseed(83);
  const k = new Kit();
  const taps: Built["taps"] = [];
  const glass: Mesh[] = [];
  const lamps: Mesh[] = [];
  const fh = 3.2;
  const tiers: [number, number][] = [[16, 6], [12, 6], [8, 4]];
  const names: string[] = [];
  let y = PLATE;
  k.layer("base");
  names.push("base");
  k.box(-11, 0, -11, 22, PLATE, 24, 0xbfc5cf, { studs: false });
  for (const [ti, [W, floors]] of tiers.entries()) {
    const x0 = -W / 2;
    const z0 = -W / 2;
    const z1 = W / 2;
    for (let f = 0; f < floors; f++) {
      const n = `t${ti}f${f}`;
      names.push(n);
      k.layer(n);
      k.box(x0, y, z0, W, fh, W, 0x5c6b84, { studs: false });
      const mat = glassMat();
      mat.color.set(0x7fa6cf);
      windowRow(k, glass, x0, W / 2, z0, z1, y + 0.3, fh - 0.6, 0xc9d2df, mat, 2.2);
      y += fh;
    }
    k.box(x0 - 0.3, y, z0 - 0.3, W + 0.6, 0.5, W + 0.6, 0xc9d2df, { studs: ti === tiers.length - 1 });
    y += 0.5;
  }
  // The helipad.
  k.layer("top");
  names.push("top");
  k.cyl(0, y, 0, 3.6, 0.3, C.dark, { seg: 16 });
  k.box(-1.4, y + 0.3, -1.4, 0.5, 0.05, 2.8, M.yellow, { studs: false, edge: false });
  k.box(0.9, y + 0.3, -1.4, 0.5, 0.05, 2.8, M.yellow, { studs: false, edge: false });
  k.box(-0.9, y + 0.3, -0.25, 1.8, 0.05, 0.5, M.yellow, { studs: false, edge: false });
  const top = y + 0.3;
  const out = finishBuilt(k, names, {
    door: new Vector3(0, 0, 9), radius: Math.max(18, top * 0.52), height: top + 2, roof: top,
    sign: { x: 0, y: PLATE + 3.25, z: 8.4, w: 10, h: 1.8 },
  }, taps, glass, lamps);
  const sign = piece((s) => s.box(-5, 0, 0, 10, 1.8, 0.3, C.white, { studs: false }));
  sign.position.set(0, PLATE + 3.25, 8.05);
  out.group.add(sign);
  // The crown of lights around the top tier.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const l = new Mesh(new SphereGeometry(0.35, 6, 5), lampGlassMat());
    l.position.set(Math.cos(a) * 4.4, top - 0.4, Math.sin(a) * 4.4);
    out.group.add(l);
    lamps.push(l);
  }
  for (const g of glass) taps.push({ obj: g, kind: "window" });
  if (withHeli) {
    const h = helicopter();
    out.group.add(h.group);
    // The helicopter lands, rests, lifts off and circles (a 16 second loop).
    out.tick = (t) => {
      h.rotor.rotation.y = t * 18;
      const k2 = (t % 16) / 16;
      const lift = k2 < 0.3 ? 0 : k2 < 0.45 ? (k2 - 0.3) / 0.15 : k2 < 0.85 ? 1 : 1 - (k2 - 0.85) / 0.15;
      const a = k2 < 0.45 || k2 > 0.85 ? 0 : ((k2 - 0.45) / 0.4) * Math.PI * 2;
      h.group.position.set(Math.sin(a) * 9 * lift, top + lift * 6, (Math.cos(a) - 1) * 9 * lift);
      h.group.rotation.y = -a;
    };
  }
  return out;
}

// ---------- 7: the marble mansion ----------

function mansion(): Built {
  reseed(97);
  const k = new Kit();
  const taps: Built["taps"] = [];
  const glass: Mesh[] = [];
  const lamps: Mesh[] = [];
  const W = 28;
  const D = 12;
  const fh = 5;
  const x0 = -W / 2;
  const x1 = W / 2;
  const z1 = 2;
  const z0 = z1 - D;
  k.layer("a");
  // Wide steps.
  for (let s = 0; s < 3; s++) k.box(-7 + s, s * 0.4, z1 + 3.4 - s * 0.9, 14 - s * 2, 0.4, 1.0 + s * 0.9, M.marbleHi, { studs: false });
  k.box(x0, 1.2, z0, W, fh, D, M.marble, { studs: false });
  k.box(x0 - 0.3, 1.2 + fh - 0.3, z0 - 0.3, W + 0.6, 0.4, D + 0.6, M.gold, { studs: false, edge: false });
  windowRow(k, glass, x0, x1, z0, z1, 2.2, 3.0, M.gold, glassMat(), 3.4);
  k.layer("b");
  k.box(x0 + 1, 1.2 + fh, z0 + 1, W - 2, fh - 0.6, D - 2, M.marble, { studs: false });
  windowRow(k, glass, x0 + 1, x1 - 1, z0 + 1, z1 - 1, 1.2 + fh + 0.8, 2.6, M.gold, glassMat(), 3.4);
  k.layer("c");
  // The portico: columns and a pediment.
  for (let i = 0; i < 6; i++) k.cyl(-6.25 + i * 2.5, 1.2, z1 + 2.2, 0.6, 2 * fh - 0.6, M.marbleHi, { seg: 12 });
  k.box(-7.6, 1.2 + 2 * fh - 0.6, z1 - 0.2, 15.2, 0.8, 3.4, M.marbleHi, { studs: false });
  k.slope(-7.6, 1.2 + 2 * fh + 0.2, z1 - 0.2, 7.6, 2.4, 3.4, M.marble, "front");
  k.box(-7.6, 1.2 + 2 * fh + 0.2, z1 + 3.0, 15.2, 0.25, 0.2, M.gold, { studs: false, edge: false });
  k.box(x0 + 1, 1.2 + 2 * fh - 0.6, z0 + 1, W - 2, 0.6, D - 2, M.roofDark, { studs: true });
  // Clipped hedges.
  for (const hx of [x0 - 1, x1 - 3]) k.box(hx, 0, z1 + 1.5, 4, 1.6, 2, M.hedge, { studs: true });
  const out = finishBuilt(k, ["a", "b", "c"], {
    door: new Vector3(0, 0, z1 + 4.5), radius: 18, height: 1.2 + 2 * fh + 3, roof: 1.2 + 2 * fh,
    sign: { x: 0, y: 1.2 + 2 * fh - 0.55, z: z1 + 3.25, w: 9, h: 0.75 },
  }, taps, glass, lamps);
  // The fountain (one moving detail).
  const fountain = piece((f) => {
    f.cyl(0, 0, 0, 2.6, 0.8, M.marbleHi, { seg: 16 });
    f.cyl(0, 0.8, 0, 0.5, 1.6, M.marble, { seg: 10 });
    f.cyl(0, 2.4, 0, 1.2, 0.35, M.marbleHi, { seg: 12 });
  });
  fountain.position.set(0, 0, z1 + 9);
  const water = new Mesh(new ConeGeometry(0.6, 2, 8, 1, true), new MeshStandardMaterial({ color: 0x9fd6ff, transparent: true, opacity: 0.75, emissive: 0x16324a, side: DoubleSide }));
  water.position.set(0, 3.7, z1 + 9);
  out.group.add(fountain, water);
  for (const g of glass) taps.push({ obj: g, kind: "window" });
  out.tick = (t) => {
    water.scale.set(1 + Math.sin(t * 6) * 0.08, 1 + Math.sin(t * 4.3) * 0.15, 1 + Math.cos(t * 6) * 0.08);
  };
  return out;
}

// ---------- 8: the empire: the mansion, skyscrapers behind, searchlights ----------

function empire(): Built {
  const m = mansion();
  const towers: Built[] = [];
  for (const [x, z, s] of [[-20, -24, 0.7], [0, -30, 0.85], [20, -24, 0.7]] as const) {
    const t = skyscraper(false);
    bake(t.group);
    t.group.scale.setScalar(s);
    t.group.position.set(x, 0, z);
    m.group.add(t.group);
    towers.push(t);
    m.glass.push(...t.glass);
    m.lamps.push(...t.lamps);
  }
  m.layers.push(...towers.map((t) => t.group));
  // Searchlights sweeping the sky.
  const beams: Mesh[] = [];
  const mat = new MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0.18, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  mat.userData.nightOnly = 0.18; // searchlights show from dusk (engine.applyDaylight)
  for (const x of [-12, 12]) {
    const beam = new Mesh(new ConeGeometry(3.2, 60, 12, 1, true), mat);
    beam.geometry.translate(0, 30, 0);
    beam.position.set(x, 0, -6);
    m.group.add(beam);
    beams.push(beam);
  }
  const tick = m.tick;
  m.tick = (t) => {
    tick?.(t);
    beams.forEach((b, i) => {
      b.rotation.z = Math.sin(t * 0.6 + i * 2) * 0.45;
      b.rotation.x = -0.15 + Math.cos(t * 0.45 + i) * 0.12;
    });
  };
  m.radius = 30;
  m.height = 34;
  return m;
}

/** The building for a type (0 to 8). Types not built yet fall back to the nearest one below. */
export function makeBuilding(type: number, version: StallVersion): Built {
  const makers: (() => Built)[] = [shed, () => stall(version), cornerShop, store, factory, () => officeTower(), () => skyscraper(), mansion, empire];
  for (let i = Math.max(0, Math.min(8, type)); i >= 0; i--) {
    try {
      return makers[i]();
    } catch {
      // A type that fails to build uses the one below it, so the game always works.
    }
  }
  return stall(version);
}

