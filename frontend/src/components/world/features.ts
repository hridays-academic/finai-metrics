// One upgrade for every question and every score (20 in all, phase 26;
// rebuilt in phase 27), each in its own place around the building. They stay
// for the rest of the game, so the finished scene shows how every answer
// went. The 25s are very small on purpose.
//   Q1 front, Q2 left (deliveries), Q3 right (making), Q4 roof, Q5 grounds.
//   Tier 0 = 100, 1 = 85, 2 = 50, 3 = 25.
import { AdditiveBlending, ConeGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { Kit, MATS, S, lampGlass, litPane, piece } from "./kit";
import { Mesher, PAT } from "./mesher";
import { Puffs, barrel, crate, flag, fountain, lorry, packet, paint, statue, van, type P3, type Walker } from "./props";

export interface Feature {
  group: Group;
  tick?: (t: number) => void;
  /** Lamp positions, in the group's own space. */
  lamps?: Vector3[];
  /** Who comes with it, in the group's own space. */
  people?: Walker[];
}

function from(k: Kit, extra: Partial<Feature> = {}): Feature {
  return { group: k.finish().group, lamps: k.lamps, ...extra };
}

// ---------- Q1: the front ----------

function front(tier: number): Feature {
  const k = new Kit(301 + tier);
  if (tier === 3) {
    // One new lamp by the door.
    k.cyl(2.7, 0, 0.5, 0.26, 0.2, S.iron, { seg: 10 });
    k.cyl(2.7, 0.2, 0.5, 0.08, 2.7, S.iron, { seg: 8 });
    k.cyl(2.7, 2.9, 0.5, 0.26, 0.12, S.iron, { seg: 8 });
    k.lampBulb(2.7, 3.22, 0.5, 0.22);
    k.cyl(2.7, 3.42, 0.5, 0.32, 0.22, S.iron, { seg: 8, top: 0.05 });
    return from(k, { people: [{ at: [-2.4, 0, 2.6], face: 2.6 }] });
  }
  if (tier === 2) {
    // Cafe tables under a parasol, a mat and two pots.
    k.box(-1.3, 0, 0.2, 2.6, 0.08, 1.4, { c: 0x2f6fe0, r: 0.9 }, { bev: 0 });
    for (const x of [-4.4]) {
      k.cyl(x, 0, 2.2, 0.5, 0.12, S.iron, { seg: 14 });
      k.cyl(x, 0.1, 2.2, 0.08, 1.35, S.iron, { seg: 8 });
      k.cyl(x, 1.42, 2.2, 0.95, 0.1, S.white, { seg: 20 });
      k.cyl(x, 1.5, 2.2, 0.06, 2.9, S.woodHi, { seg: 8 });
      for (let i = 0; i < 8; i++) k.m.use(i % 2 ? S.white : S.blue).lathe(x, 3.7, 2.2, [[2.0, 0, 0.4, 0.9], [0.05, 0.95, 0.4, 0.9]], 3, (i / 8) * 6.2832, ((i + 1) / 8) * 6.2832);
      for (const a of [0.4, 2.5, 4.6]) {
        const cx = x + Math.cos(a) * 1.7;
        const cz = 2.2 + Math.sin(a) * 1.7;
        k.cyl(cx, 0.75, cz, 0.42, 0.1, S.woodHi, { seg: 14 });
        for (const b of [0, 2.1, 4.2]) k.rod([cx + Math.cos(b) * 0.3, 0.75, cz + Math.sin(b) * 0.3], [cx + Math.cos(b) * 0.38, 0, cz + Math.sin(b) * 0.38], 0.045, S.iron, 5);
      }
      k.pad(x - 1, 1.2, x + 1, 3.2, { spread: 1.2, k: 0.35 });
    }
    k.topiary(2.4, 0.6, 0.85);
    k.topiary(-2.2, 0.4, 0.85);
    return from(k, { people: [{ at: [-5.9, 0, 3.6], face: 1.2 }, { at: [-2.7, 0, 3.6], face: -1.6 }, { at: [1.0, 0, 4.4], face: 3.0 }] });
  }
  if (tier === 1) {
    // A queue between ropes, up to a welcome board with lights.
    for (let i = 0; i < 5; i++)
      for (const x of [0.7, 3.1]) {
        k.cyl(x, 0, 1.6 + i * 2.1, 0.3, 0.12, S.brass, { seg: 14 });
        k.cyl(x, 0.1, 1.6 + i * 2.1, 0.07, 1.4, S.brass, { seg: 8 });
        k.ball(x, 1.56, 1.6 + i * 2.1, 0.13, S.brass);
        if (i < 4) for (let q = 0; q < 6; q++) {
          const y = (u: number) => 1.36 - 0.42 * Math.sin(u * Math.PI);
          k.rod([x, y(q / 6), 1.6 + (i + q / 6) * 2.1], [x, y((q + 1) / 6), 1.6 + (i + (q + 1) / 6) * 2.1], 0.06, S.red, 5);
        }
      }
    k.box(-4.0, 0, 0.8, 0.2, 4.4, 0.2, S.brass);
    k.box(-1.5, 0, 0.8, 0.2, 4.4, 0.2, S.brass);
    k.box(-4.1, 1.7, 0.72, 2.9, 2.8, 0.36, S.blueDark, { bev: 0.07 });
    k.m.use({ c: 0xffe6a8, r: 0.4, g: 0xffb23c, at: 0.12 }).box(-3.8, 2.0, 1.06, 2.3, 2.2, 0.08, 0.02);
    for (let i = 0; i < 3; i++) packet(k, -3.65 + i * 0.7, 2.2, 1.08, 0.6, 0.9, 0.2);
    for (let i = 0; i < 7; i++) for (const y of [1.85, 4.33]) k.m.use(lampGlass()).ball(-3.9 + i * 0.42, y, 1.1, 0.09, 0.09, 0.09, 8, 6);
    k.lamps.push(new Vector3(-2.6, 3.2, 1.6));
    const people: Walker[] = [];
    for (let i = 0; i < 7; i++) people.push({ at: [1.9 + (i % 2) * 0.25, 0, 2.2 + i * 1.35], face: Math.PI });
    return from(k, { people });
  }
  // 100: a red carpet, a lit gold arch round the door, and a cheering crowd
  // that opens like a fan, so the front stays in view.
  k.box(-1.5, 0, 0.3, 3.0, 0.1, 9.4, { c: 0xc4182c, r: 0.92 }, { bev: 0.02 });
  for (const x of [-1.62, 1.44]) k.box(x, 0, 0.3, 0.18, 0.13, 9.4, S.gold, { bev: 0.02 });
  for (const s of [-1, 1]) {
    k.mid(s * 2.1, 0, 0.7, 0.8, 0.35, 0.8, S.gold);
    k.cyl(s * 2.1, 0.35, 0.7, 0.24, 3.2, S.gold, { seg: 18, top: 0.2 });
    k.mid(s * 2.1, 3.5, 0.7, 0.66, 0.28, 0.66, S.gold);
    for (let i = 0; i < 4; i++) {
      k.cyl(s * 2.2, 0, 2.6 + i * 2.2, 0.27, 0.12, S.gold, { seg: 12 });
      k.cyl(s * 2.2, 0.1, 2.6 + i * 2.2, 0.06, 1.25, S.gold, { seg: 8 });
      k.ball(s * 2.2, 1.45, 2.6 + i * 2.2, 0.13, S.gold);
      if (i < 3) k.rod([s * 2.2, 1.15, 2.6 + i * 2.2], [s * 2.2, 1.15, 4.8 + i * 2.2], 0.06, { c: 0x8f1022, r: 0.8 }, 6);
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI;
    const b = ((i + 1) / 14) * Math.PI;
    k.rod([Math.cos(a) * 2.1, 3.7 + Math.sin(a) * 1.35, 0.7], [Math.cos(b) * 2.1, 3.7 + Math.sin(b) * 1.35, 0.7], 0.15, S.gold, 10);
    k.m.use(lampGlass()).ball(Math.cos(a + 0.1) * 2.1, 3.7 + Math.sin(a + 0.1) * 1.35, 0.9, 0.1, 0.1, 0.1, 8, 6);
  }
  const people: Walker[] = [];
  for (let i = 0; i < 12; i++) {
    const z = 3.4 + (i >> 1) * 1.3;
    const right = i % 2 === 1;
    people.push({ at: [right ? 5.2 + z * 0.62 + (i % 3) * 0.7 : -3.7 - (i % 3) * 1.1, 0, z], face: right ? -1.9 : 1.4, cheer: 1, jump: 0.45 });
  }
  return from(k, { people });
}

// ---------- Q2: the left, deliveries ----------

function left(tier: number): Feature {
  if (tier === 3) {
    const k = new Kit(311);
    // A hand trolley with one box.
    k.rod([0, 0.3, 0], [0.9, 3.1, 0], 0.07, S.blue, 8);
    k.rod([0, 0.3, 0.9], [0.9, 3.1, 0.9], 0.07, S.blue, 8);
    for (const u of [0.25, 0.6, 1]) k.rod([0.9 * u, 0.3 + 2.8 * u, 0], [0.9 * u, 0.3 + 2.8 * u, 0.9], 0.06, S.blue, 6);
    k.box(-1.0, 0.24, 0, 1.1, 0.07, 0.9, S.steel, { bev: 0 });
    k.disc(0.15, 0.32, -0.12, 0.32, 0.16);
    k.disc(0.15, 0.32, 1.02, 0.32, 0.16);
    packet(k, -0.95, 0.32, -0.05, 1.0, 1.1, 0.95);
    return from(k);
  }
  if (tier === 2) {
    const g = new Group();
    const v = van();
    v.rotation.y = Math.PI / 2;
    v.scale.setScalar(1.12);
    g.add(v);
    const k = new Kit(312);
    crate(k, 1.9, 0, 0.6, 1.5, 1.0, 1.3);
    packet(k, 2.05, 1.0, 0.8, 1.0, 1.1, 0.7);
    g.add(k.finish().group);
    return { group: g, people: [{ at: [2.6, 0, 3.0], face: -1.9 }] };
  }
  if (tier === 1) {
    // A loading bay with two lorries backed up to it.
    const k = new Kit(313);
    k.box(-2.6, 0, -7, 5.2, 1.2, 14, S.concrete, { bev: 0.06 });
    k.box(-2.6, 1.2, -7, 0.4, 5.0, 14, S.brick, { bev: 0 });
    for (const z of [-3.5, 3.5]) {
      k.box(-2.3, 1.2, z - 1.7, 0.16, 3.6, 3.4, S.steel, { bev: 0 });
      for (let i = 0; i < 8; i++) k.box(-2.16, 1.25 + i * 0.45, z - 1.65, 0.08, 0.36, 3.3, { c: 0xd3d8df, r: 0.4, m: 0.4 }, { bev: 0.02 });
      crate(k, 0.2, 1.2, z - 1.4, 1.6, 1.1, 1.3);
      crate(k, 0.3, 1.2, z + 0.3, 1.5, 1.0, 1.3);
      packet(k, 0.5, 2.3, z - 1.2, 1.0, 1.1, 0.7);
      k.m.use({ c: 0xffe2a0, r: 0.4, g: 0xffb850, at: 0.2 }).box(-2.1, 5.2, z - 0.5, 0.3, 0.24, 1.0, 0.03);
    }
    k.box(-2.7, 6.2, -7.3, 6.2, 0.35, 14.6, S.white, { bev: 0.07 });
    k.box(3.35, 5.95, -7.3, 0.16, 0.8, 14.6, S.blue, { bev: 0.03 });
    for (const z of [-6.6, 0, 6.6]) k.cyl(3.0, 0, z, 0.16, 6.2, S.steel, { seg: 10 });
    k.pad(-2.6, -7, 2.6, 7, { spread: 1.2 });
    const g = k.finish().group;
    for (const [i, z] of [-3.5, 3.5].entries()) {
      const t = lorry(i ? 0xd8352a : S.blue.c);
      t.position.set(8.0, 0, z);
      g.add(t);
    }
    // The bay's back is to the hills; its lorries face you.
    g.rotation.y = -Math.PI / 2;
    const w = new Group();
    w.add(g);
    return { group: w, people: [{ at: [0.4, 1.2, 1.6], face: 0 }, { at: [-5.6, 1.2, 1.4], face: 0.5 }] };
  }
  // 100: a small railway: sleepers, rails, a platform and a goods train.
  const k = new Kit(314);
  k.box(-1.9, 0, -20, 3.8, 0.14, 40, { c: 0x9a948c, r: 0.95, p: PAT.gravel }, { bev: 0 });
  for (let z = -19.6; z < 20; z += 1.3) k.box(-1.45, 0.1, z, 2.9, 0.16, 0.5, S.woodDark, { bev: 0.03 });
  for (const x of [-0.95, 0.8]) {
    k.box(x - 0.06, 0.24, -20, 0.27, 0.06, 40, S.steel, { bev: 0 });
    k.box(x, 0.28, -20, 0.14, 0.2, 40, { ...S.metal, r: 0.2 }, { bev: 0 });
  }
  k.box(2.0, 0, -4, 2.2, 0.95, 13, S.stoneHi, { bev: 0.06 });
  k.box(2.02, 0.95, -4, 0.3, 0.02, 13, { c: 0xf5c93a, r: 0.7 }, { bev: 0 });
  k.push(3.2, 0.95, 3);
  k.streetLamp(0.4, 0, 4.6);
  k.pop();
  const g = k.finish().group;
  const train = new Group();
  train.add(
    piece((e) => {
      const green = paint(0xc8281e);
      e.box(-1.25, 0.95, -3.4, 2.5, 0.35, 6.6, S.black);
      e.m.use(green).push(0, 2.15, -3.2).tilt(Math.PI / 2).cyl(0, 0, 0, 1.05, 4.3, 26).pop();
      for (const z of [-3.1, -1.6, -0.1]) e.m.use(S.brass).push(0, 2.15, z).tilt(Math.PI / 2).cyl(0, 0, 0, 1.09, 0.13, 26).pop();
      e.box(-1.2, 1.3, 1.0, 2.4, 2.7, 2.1, green, { bev: 0.08 });
      e.box(-1.45, 4.0, 0.8, 2.9, 0.24, 2.6, S.black, { bev: 0.09 });
      for (const s of [1, -1]) e.box(s > 0 ? 1.18 : -1.24, 2.55, 1.35, 0.06, 1.05, 1.35, { c: 0x1b2c3c, r: 0.05, p: PAT.room }, { bev: 0 });
      e.cyl(0, 3.0, -2.5, 0.3, 1.25, S.black, { seg: 14, top: 0.24 });
      e.cyl(0, 4.2, -2.5, 0.24, 0.34, S.brass, { seg: 14, top: 0.42 });
      e.cyl(0, 3.1, -1.0, 0.36, 0.5, S.brass, { seg: 14, top: 0.28 });
      e.ball(0, 3.6, -1.0, 0.28, S.brass);
      e.m.use({ c: 0xfff6d8, r: 0.2, g: 0xffe0a0, at: 0.15 }).push(0, 2.9, -3.25).tilt(-Math.PI / 2).cyl(0, 0, 0, 0.26, 0.16, 14).pop();
      e.box(-1.2, 0.5, -3.9, 2.4, 0.5, 0.35, S.red);
      for (const s of [1, -1]) {
        for (const z of [-2.5, -0.9, 0.7]) {
          e.push(s * 1.12, 0.98, z, (s * Math.PI) / 2);
          e.m.use(S.black).torus(0, 0, 0, 0.44, 0.1, 22, 6);
          for (let q = 0; q < 8; q++) e.rod([0, 0, 0], [Math.cos(q * 0.785) * 0.42, Math.sin(q * 0.785) * 0.42, 0], 0.035, S.red, 4);
          e.pop();
        }
        e.box(s > 0 ? 1.2 : -1.3, 0.9, -2.6, 0.1, 0.14, 3.4, S.metal, { bev: 0 });
      }
    })
  );
  for (let i = 1; i <= 3; i++) {
    const w = piece((e) => {
      const c = [S.blue.c, 0x3a8a5a, 0xe0a52e][i - 1];
      e.box(-1.15, 0.85, -2.1, 2.3, 0.3, 4.2, S.black);
      e.box(-1.2, 1.15, -2.05, 2.4, 1.5, 4.1, { c, r: 0.45, p: PAT.corrugated }, { bev: 0.05 });
      for (let q = 0; q < 3; q++) i === 2 ? e.ball(0, 2.6, -1.3 + q * 1.3, 0.78, { c: 0xe9dcc0, r: 0.9 }, 0.8) : crate(e, -0.95, 2.6, -1.9 + q * 1.3, 1.9, 0.8, 1.15);
      for (const s of [1, -1]) for (const z of [-1.3, 1.3]) {
        e.push(s * 1.0, 0.86, z, (s * Math.PI) / 2);
        e.disc(0, 0, 0.1, 0.42, 0.16, S.steel);
        e.pop();
      }
      e.box(-0.1, 0.9, -2.7, 0.2, 0.2, 0.7, S.iron, { bev: 0 });
    });
    w.position.z = -0.4 + i * 4.9;
    train.add(w);
  }
  g.add(train);
  const smoke = new Puffs(7, [[0, 4.6, -2.5]], 3.6, 0.7, 1.6, 0xf1f3f6, 0.35);
  train.add(smoke.mesh);
  return {
    group: g,
    lamps: [new Vector3(3.6, 6.1, 3)],
    people: [{ at: [3.0, 0.95, 0], face: -1.57 }, { at: [3.3, 0.95, 5.6], face: -1.4 }, { at: [2.9, 0.95, 7.2], face: -1.9 }],
    tick: (t) => {
      train.position.z = Math.sin(t * 0.22) * 7 - 3;
      smoke.tick(t);
    },
  };
}

// ---------- Q3: the right, making ----------

function right(tier: number): Feature {
  const k = new Kit(320 + tier);
  if (tier === 3) {
    // A small workbench with a vice, a saw and a mug.
    k.box(-1.6, 1.35, -0.65, 3.2, 0.2, 1.3, S.woodHi);
    for (const x of [-1.45, 1.2]) for (const z of [-0.55, 0.3]) k.box(x, 0, z, 0.24, 1.35, 0.24, S.wood);
    k.box(-1.4, 0.5, -0.5, 2.8, 0.12, 1.0, S.wood);
    k.box(0.9, 1.55, 0.2, 0.4, 0.42, 0.34, S.steel);
    k.rod([1.1, 1.75, 0.55], [1.1, 1.75, 0.95], 0.045, S.metal, 6);
    k.m.use(S.metal).prism([[-1.1, 1.57], [0.2, 1.57], [0.2, 1.62], [-1.1, 1.9]], 0.05, 0.03);
    k.box(-1.35, 1.6, 0.02, 0.32, 0.32, 0.1, S.wood);
    k.cyl(-0.3, 1.55, -0.3, 0.13, 0.28, S.red, { seg: 10 });
    k.pad(-1.5, -0.6, 1.5, 0.6, { spread: 0.8, k: 0.4 });
    return from(k);
  }
  if (tier === 2) {
    // A workshop: half timber, a tiled roof, a smoking chimney, a big door.
    k.pad(-3, -2.6, 3, 2.4, { spread: 1.6 });
    k.box(-3, 0, -2.6, 6, 0.6, 5, S.stone);
    k.box(-2.9, 0.6, -2.5, 5.8, 3.6, 4.8, S.cream, { bev: 0 });
    for (const x of [-2.95, -0.2, 2.65]) k.box(x, 0.6, 2.25, 0.3, 3.6, 0.16, S.woodDark, { bev: 0.02 });
    for (const y of [0.6, 3.9]) k.box(-2.95, y, 2.25, 5.9, 0.3, 0.18, S.woodDark, { bev: 0.02 });
    k.pitched(-2.9, 4.2, -2.5, 5.8, 2.4, 4.8, S.roofRed, S.cream, 0.45);
    k.box(-2.5, 0.6, 2.2, 2.0, 2.9, 0.16, S.blue, { bev: 0.03 });
    for (const q of [0.5, 1.0, 1.5]) k.box(-2.5 + q, 0.65, 2.36, 0.05, 2.8, 0.03, S.blueDark, { bev: 0 });
    k.window(0.5, 1.5, 2.3, 1.7, 1.6, S.white, { bars: 1, rows: 1 });
    k.box(1.4, 4.8, -1.6, 0.9, 3.2, 0.9, S.brick);
    k.box(1.25, 7.9, -1.75, 1.2, 0.24, 1.2, S.stoneHi);
    barrel(k, 3.7, 1.4, 0.9);
    crate(k, 3.2, 0, -0.4, 1.3, 0.9, 1.1);
    const f = from(k);
    const smoke = new Puffs(6, [[1.85, 8.2, -1.15]], 4, 0.7, 2);
    f.group.add(smoke.mesh);
    return { ...f, tick: (t) => smoke.tick(t) };
  }
  if (tier === 1) {
    // A new factory wing: brick, tall windows, two chimneys.
    k.pad(-5, -4, 5, 4, { spread: 2 });
    k.box(-5, 0, -4, 10, 0.8, 8, S.stone);
    k.box(-4.8, 0.8, -3.8, 9.6, 5.8, 7.6, S.brick, { bev: 0 });
    for (let i = 0; i <= 4; i++) k.box(-4.95 + i * 2.35, 0.8, 3.75, 0.5, 5.8, 0.3, S.brickHi, { bev: 0.03 });
    for (let i = 0; i < 4; i++) k.window(-4.3 + i * 2.35, 1.8, 3.8, 1.6, 3.8, S.dark, { bars: 1, rows: 3 });
    k.onWall(1, -4.8, 4.8, -3.8, 3.8, () => {
      for (let i = 0; i < 3; i++) k.window(0.7 + i * 2.35, 1.8, 0, 1.6, 3.8, S.dark, { bars: 1, rows: 3 });
    });
    k.box(-5.1, 6.6, -4.1, 10.2, 0.45, 8.2, S.stoneHi, { bev: 0.08 });
    for (let i = 0; i < 3; i++) {
      const x = -4.8 + i * 3.2;
      k.m.use(S.roof).prism([[x, 7.05], [x + 3.2, 7.05], [x + 3.2, 8.9]], -3.8, 7.6);
      k.m.use(litPane(0.35)).quad([x + 3.23, 7.2, 3.5], [x + 3.23, 7.2, -3.5], [x + 3.23, 8.7, -3.5], [x + 3.23, 8.7, 3.5]);
    }
    for (const x of [-2.6, 2.2]) {
      k.m.use(S.brick).cyl(x, 7.0, -2.4, 0.75, 7.2, 18, 0.55);
      k.cyl(x, 13.3, -2.4, 0.68, 0.5, S.white, { seg: 18 });
    }
    const f = from(k);
    const smoke = new Puffs(10, [[-2.6, 14.2, -2.4], [2.2, 14.2, -2.4]], 6, 0.95, 3);
    f.group.add(smoke.mesh);
    return { ...f, tick: (t) => smoke.tick(t) };
  }
  // 100: a glass hall with a moving belt of packets and two robot arms.
  k.pad(-6.4, -4.4, 6.4, 4.4, { spread: 2 });
  k.box(-6.4, 0, -4.4, 12.8, 0.45, 8.8, S.concrete, { bev: 0.06 });
  k.box(-6.0, 0.45, -4.0, 12, 0.06, 8.0, { c: 0xe7ebf0, r: 0.35 }, { bev: 0 });
  for (const x of [-6.1, -3.05, 0, 3.05, 6.1]) {
    for (const z of [-4.1, 4.1]) k.mid(x, 0.45, z, 0.26, 5.2, 0.26, S.white);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI;
      const b = ((i + 1) / 10) * Math.PI;
      k.rod([x, 5.6 + Math.sin(a) * 2.5, Math.cos(a) * 4.1], [x, 5.6 + Math.sin(b) * 2.5, Math.cos(b) * 4.1], 0.14, S.white, 6);
    }
  }
  k.g.use({ c: 0xc8e6f4, r: 0.04, g: 0xffd090, at: 0.24 });
  for (const s of [1, -1]) k.g.quad([-6.1 * s, 0.5, 4.1 * s], [6.1 * s, 0.5, 4.1 * s], [6.1 * s, 5.6, 4.1 * s], [-6.1 * s, 5.6, 4.1 * s]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI;
    const b = ((i + 1) / 10) * Math.PI;
    k.g.quad([-6.1, 5.6 + Math.sin(a) * 2.5, Math.cos(a) * 4.1], [6.1, 5.6 + Math.sin(a) * 2.5, Math.cos(a) * 4.1], [6.1, 5.6 + Math.sin(b) * 2.5, Math.cos(b) * 4.1], [-6.1, 5.6 + Math.sin(b) * 2.5, Math.cos(b) * 4.1]);
  }
  k.box(-5.4, 1.5, -0.7, 10.8, 0.22, 1.4, S.black, { bev: 0.03 });
  for (const z of [-0.85, 0.72]) k.box(-5.5, 1.35, z, 11, 0.45, 0.13, { c: 0xf5b82e, r: 0.4 }, { bev: 0.03 });
  for (let i = 0; i < 6; i++) for (const z of [-0.7, 0.5]) k.box(-5.1 + i * 2, 0.5, z, 0.2, 0.9, 0.2, S.steel, { bev: 0 });
  for (const x of [-2.6, 2.6]) {
    k.box(x - 1.0, 0.5, -3.1, 2.0, 3.4, 1.7, { c: 0xeef1f5, r: 0.3 }, { bev: 0.08 });
    k.box(x - 0.7, 1.7, -1.42, 1.4, 1.0, 0.1, { c: 0x1b2c3c, r: 0.05, g: 0x38b6ff, at: 0 }, { bev: 0 });
    k.m.use({ c: 0x5ae08a, r: 0.3, g: 0x40e080, at: 0 }).ball(x + 0.7, 4.05, -2.3, 0.16);
  }
  const f = from(k);
  const boxes: Group[] = [];
  for (let i = 0; i < 6; i++) {
    const b = piece((q) => packet(q, -0.45, 0, -0.35, 0.9, 1.05, 0.7));
    boxes.push(b);
    f.group.add(b);
  }
  const arms = [-1, 1].map((s) => {
    const a = piece((q) => {
      q.cyl(0, 0, 0, 0.5, 0.5, { c: 0xf07a24, r: 0.35 }, { seg: 16 });
      q.rod([0, 0.4, 0], [0.4, 2.0, 0], 0.22, { c: 0xf07a24, r: 0.35 }, 10);
      q.ball(0.4, 2.0, 0, 0.3, S.dark);
      q.rod([0.4, 2.0, 0], [0.2, 2.5, -1.7], 0.16, { c: 0xf07a24, r: 0.35 }, 10);
      q.rod([0.2, 2.5, -1.7], [0.2, 1.9, -1.8], 0.1, S.dark, 8);
    });
    a.position.set(s * 2.2, 0.5, 2.3);
    f.group.add(a);
    return a;
  });
  return {
    ...f,
    people: [{ at: [0.2, 0.5, 2.6], face: Math.PI }],
    tick: (t) => {
      boxes.forEach((b, i) => b.position.set(-5.0 + ((t * 1.1 + i * 1.7) % 10.2), 1.72, 0));
      arms.forEach((a, i) => (a.rotation.y = Math.sin(t * 1.3 + i * 1.6) * 0.7));
    },
  };
}

// ---------- Q4: the roof ----------

function beams(at: [number, number, number][], len: number, r: number, down: boolean): { meshes: Mesh[]; mat: MeshBasicMaterial } {
  const mat = new MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0.12, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  mat.userData.nightOnly = 0.12; // searchlights show from dusk
  return {
    mat,
    meshes: at.map((p) => {
      const m = new Mesh(new ConeGeometry(r, len, 18, 1, true), mat);
      m.geometry.translate(0, -len / 2, 0);
      if (!down) m.geometry.rotateX(Math.PI);
      m.position.set(...p);
      m.renderOrder = 6;
      return m;
    }),
  };
}

function roof(tier: number): Feature {
  if (tier === 3) {
    const f = flag(2.4, 1.3, S.blue.c, 0xffffff);
    return { group: f.group, tick: f.tick };
  }
  const k = new Kit(330 + tier);
  if (tier === 2) {
    // A painted billboard on a frame.
    for (const x of [-2.6, 0, 2.6]) {
      k.box(x - 0.1, 0, -0.1, 0.2, 2.2, 0.2, S.iron);
      k.rod([x, 0, -1.5], [x, 2.6, 0], 0.07, S.iron, 6);
    }
    k.box(-3.5, 1.5, -0.12, 7, 3.1, 0.3, S.white, { bev: 0.05 });
    k.box(-3.3, 1.7, 0.17, 6.6, 2.7, 0.05, { c: 0xffc93c, r: 0.5 }, { bev: 0 });
    k.m.use(S.blue).prism([[-3.3, 1.7], [3.3, 1.7], [3.3, 2.5], [1.5, 2.85], [-0.5, 2.35], [-3.3, 2.8]], 0.2, 0.03);
    for (let i = 0; i < 3; i++) packet(k, -2.6 + i * 0.95, 2.15, 0.2, 0.85, 1.25, 0.14);
    k.m.use({ c: 0xffffff, r: 0.4 }).push(1.9, 3.35, 0.2).tilt(Math.PI / 2).cyl(0, 0, 0, 0.66, 0.06, 26).pop();
    k.box(-3.6, 1.3, 0.1, 7.2, 0.14, 0.7, S.iron, { bev: 0 });
    return from(k);
  }
  if (tier === 1) {
    // A big lit sign: a sun over a wave in bulbs, no name.
    for (const x of [-3.4, 0, 3.4]) {
      k.box(x - 0.13, 0, -0.13, 0.26, 1.7, 0.26, S.iron);
      k.rod([x, 0, -1.7], [x, 3.2, 0], 0.08, S.iron, 6);
    }
    k.box(-4.5, 1.6, -0.2, 9, 4.3, 0.5, S.blueDark, { bev: 0.12 });
    k.m.use({ c: 0xffdf9e, r: 0.4, g: 0x9a6420, at: 0.1 }).box(-4.1, 2.0, 0.26, 8.2, 3.5, 0.1, 0.02);
    k.m.use({ c: 0xf0641c, r: 0.4, g: 0xc83a0a, at: 0.1 }).push(0, 4.0, 0.36).tilt(Math.PI / 2).cyl(0, 0, 0, 1.05, 0.12, 30).pop();
    k.m.use({ c: 0x1f5fe0, r: 0.4, g: 0x1240a8, at: 0.1 }).prism([[-4.1, 2.0], [4.1, 2.0], [4.1, 2.9], [3.4, 3.3], [2.4, 3.4], [1.4, 3.2], [0.6, 2.8], [-0.4, 2.7], [-1.4, 3.0], [-2.4, 3.4], [-3.4, 3.3], [-4.1, 2.9]], 0.36, 0.08);
    const n = 40;
    for (let i = 0; i < n; i++) {
      const u = (i / n) * 26.6;
      const p: [number, number] = u < 9 ? [-4.5 + u, 5.75] : u < 13.3 ? [4.35, 5.75 - (u - 9)] : u < 22.3 ? [4.5 - (u - 13.3), 1.75] : [-4.35, 1.75 + (u - 22.3)];
      k.m.use(lampGlass()).ball(p[0] * 0.98, p[1], 0.34, 0.13, 0.13, 0.13, 8, 6);
    }
    k.lamps.push(new Vector3(-2, 4, 1.5), new Vector3(2, 4, 1.5));
    return from(k);
  }
  // 100: an airship circling, with searchlights from dusk.
  const ship = new Group();
  ship.add(
    piece((q) => {
      const rings: P3[][] = [];
      const N = 24;
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const r = 2.4 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2 * 0.999)) * (1 - 0.12 * u) + 0.01;
        rings.push(Array.from({ length: N }, (_, j) => {
          const a = -(j / N) * Math.PI * 2;
          return [7 - u * 14, Math.sin(a) * r, Math.cos(a) * r] as P3;
        }));
      }
      q.m.use({ c: 0xfbfaf5, r: 0.28 }).loft(rings, 0.3, true);
      for (const [u0, u1, c] of [[5, 6, S.blue.c], [7, 7.6, 0xffc64a]] as const) {
        const ring = (u: number) => {
          const t = u / 14;
          const r = 2.4 * Math.sqrt(1 - (2 * t - 1) ** 2 * 0.999) * (1 - 0.12 * t) + 0.04;
          return Array.from({ length: N }, (_, j) => [7 - t * 14, Math.sin(-(j / N) * 6.2832) * r, Math.cos(-(j / N) * 6.2832) * r] as P3);
        };
        q.m.use({ c, r: 0.35 }).loft([ring(u0), ring(u1)], 0.3, true);
      }
      for (let i = 0; i < 4; i++) q.m.use(S.blue).push(-6.0, 0, 0).tilt((i * Math.PI) / 2).prism([[0.9, 1.2], [-1.2, 1.0], [-1.6, 2.9], [-0.3, 2.7]], -0.07, 0.14).pop();
      q.box(-1.8, -3.5, -0.65, 3.6, 1.1, 1.3, S.blueDark, { bev: 0.18 });
      q.m.use(litPane(0.2)).box(-1.6, -3.1, -0.68, 3.2, 0.42, 1.36, 0);
      for (const s of [1, -1]) {
        q.rod([-0.9, -2.5, s * 0.5], [-0.9, -2.0, s * 0.9], 0.05, S.dark, 5);
        q.m.use(S.steel).push(-0.6, -2.7, s * 1.05).tilt(0, Math.PI / 2).cyl(0, 0, 0, 0.26, 0.9, 12).pop();
      }
    })
  );
  const b = beams([[1.4, -3.5, 0], [-1.4, -3.5, 0]], 17, 2.6, true);
  ship.add(...b.meshes);
  const g = new Group();
  g.add(ship);
  return {
    group: g,
    tick: (t) => {
      const a = t * 0.16;
      ship.position.set(Math.cos(a) * 17, 13 + Math.sin(t * 0.7) * 0.5, Math.sin(a) * 9 - 3);
      ship.rotation.y = -a - Math.PI / 2;
      b.meshes.forEach((m, i) => (m.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.32));
    },
  };
}

// ---------- Q5: the grounds ----------

function grounds(tier: number): Feature {
  const k = new Kit(340 + tier);
  if (tier === 3) {
    // One small bed of flowers.
    k.box(-1.6, 0, -0.5, 3.2, 0.34, 1.2, S.stoneHi);
    k.box(-1.45, 0.28, -0.37, 2.9, 0.1, 0.94, S.soil, { bev: 0 });
    k.flowers(-1.3, 0.36, -0.25, 2.6, 0.7, 11);
    return from(k);
  }
  if (tier === 2) {
    const f = fountain(2.5, S.stoneHi);
    return { group: f.group, tick: f.tick, people: [{ at: [-3.3, 0, 1.4], face: 1.9 }] };
  }
  if (tier === 1) {
    // A walled garden: hedges round paths, roses, a statue, two benches.
    k.box(-6.2, 0, -5, 12.4, 0.08, 10.2, S.gravel, { bev: 0 });
    for (const [x, z] of [[-6, -4.8], [1.2, -4.8], [-6, 1.2], [1.2, 1.2]]) {
      k.box(x, 0, z, 4.8, 1.05, 0.9, S.hedge, { bev: 0.13 });
      k.box(x, 0, z + 2.9, 4.8, 1.05, 0.9, S.hedge, { bev: 0.13 });
      k.box(x, 0, z + 0.9, 0.9, 1.05, 2.0, S.hedge, { bev: 0.13 });
      k.box(x + 3.9, 0, z + 0.9, 0.9, 1.05, 2.0, S.hedge, { bev: 0.13 });
      k.box(x + 0.9, 0, z + 0.9, 3.0, 0.2, 2.0, S.soil, { bev: 0 });
      k.flowers(x + 1.0, 0.2, z + 1.0, 2.8, 1.8, 18, x < 0 ? [0xff4d70, 0xffd0dc] : [0xffc93c, 0xffffff]);
    }
    statue(k, 0, 0, 1.05);
    for (const x of [-5.4, 5.4]) k.ball(x, 1.0, 0.2, 0.75, S.hedge);
    return from(k, { people: [{ path: [[-0.2, 0, 5.4], [1.0, 0, 0.4], [0.9, 0, -4.4], [-1.0, 0, -4.2], [-1.0, 0, 0.6]], speed: 0.9 }] });
  }
  // 100: palace gates, clipped trees, flower carpets, and fireworks over it all.
  for (const s of [-1, 1]) {
    k.mid(s * 4.2, 0, 5, 1.9, 0.5, 1.9, S.marble);
    k.mid(s * 4.2, 0.5, 5, 1.5, 4.6, 1.5, S.marble, { bev: 0.08 });
    k.mid(s * 4.2, 5.1, 5, 2.0, 0.4, 2.0, S.marble, { bev: 0.09 });
    k.ball(s * 4.2, 6.05, 5, 0.6, S.gold);
    k.push(s * 3.4, 0, 5, s > 0 ? Math.PI / 2 + 0.7 : Math.PI / 2 - 0.7);
    for (let i = 0; i <= 6; i++) {
      const h = 3.2 + Math.sin((i / 6) * 1.57) * 1.0;
      k.mid(i * 0.5, 0.2, 0, 0.1, h, 0.1, S.gold, { bev: 0 });
      k.cyl(i * 0.5, 0.2 + h, 0, 0.12, 0.42, S.gold, { seg: 6, top: 0.01 });
    }
    for (const y of [0.4, 1.8, 3.1]) k.box(0, y, -0.06, 3.1, 0.13, 0.12, S.gold, { bev: 0 });
    k.pop();
    k.box(s > 0 ? 5.2 : -9.6, 0, -4.4, 4.4, 0.34, 7.4, S.marble, { bev: 0.06 });
    k.box(s > 0 ? 5.45 : -9.35, 0.3, -4.15, 3.9, 0.1, 6.9, S.soil, { bev: 0 });
    k.flowers(s > 0 ? 5.6 : -9.2, 0.4, -4.0, 3.6, 6.6, 46, s > 0 ? [0xff4d70, 0xffffff, 0xffc93c] : [0x8f63cc, 0xffffff, 0xffc93c]);
    for (let i = 0; i < 3; i++) {
      k.cyl(s * 3.6, 0, -4 + i * 3.4, 0.5, 0.5, S.marble, { seg: 14, top: 0.62 });
      for (let q = 0; q < 3; q++) k.ball(s * 3.6, 1.1 + q * 1.0, -4 + i * 3.4, 0.68 - q * 0.16, S.hedge);
    }
  }
  k.m.use(S.gravel).ground(-2.6, -5, 2.6, 7, 0.06);
  const f = from(k);
  const show = new Sparks(3, 34, 0.42);
  f.group.add(show.mesh);
  return {
    ...f,
    people: [{ at: [-1.6, 0, 7.4], face: 3.0 }, { at: [1.4, 0, 7.8], face: 3.3 }],
    tick: (t) => {
      // One burst at a time, a little under one a second.
      for (let j = 0; j < 3; j++) {
        const q = t / 1.3 + j / 3;
        const n = Math.floor(q) * 3 + j;
        show.burst(j, new Vector3(((n * 37) % 7) * 6 - 14, 30 + ((n * 13) % 5) * 3, -30), (q % 1) * 1.05, 8, [0xffd35a, 0xff6a8a, 0x8ad4ff, 0xc79bff][n % 4]);
      }
      show.flush();
    },
  };
}

// ---------- Fireworks: glowing beads thrown outwards, falling and fading ----------

export class Sparks {
  readonly mesh: InstancedMesh;
  private m = new Matrix4();
  constructor(readonly bursts: number, readonly each: number, private size: number) {
    // White-hot beads: their own glow, coloured by the burst (instance colour tints the solid; the glow stays warm).
    const geo = new Mesher().use({ c: 0xffffff, r: 0.4, g: 0x50504a, at: 0 }).ball(0, 0, 0, 1, 1, 1, 6, 4).build();
    this.mesh = new InstancedMesh(geo, sparkMat(), bursts * each);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    for (let i = 0; i < bursts * each; i++) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
  }
  burst(j: number, at: Vector3, k: number, r: number, colour: number) {
    const golden = 2.39996;
    for (let i = 0; i < this.each; i++) {
      const id = j * this.each + i;
      if (k <= 0 || k >= 1) {
        this.mesh.setMatrixAt(id, this.m.makeScale(0, 0, 0));
        continue;
      }
      const y = 1 - (2 * (i + 0.5)) / this.each;
      const q = Math.sqrt(1 - y * y);
      const e = 1 - (1 - k) ** 3;
      const s = this.size * Math.max(1, r / 15) * (k < 0.1 ? k / 0.1 : 1 - ((k - 0.1) / 0.9) ** 2);
      this.m.makeScale(s, s, s);
      this.m.setPosition(at.x + Math.cos(i * golden) * q * r * e, at.y + y * r * e - k * k * r * 0.5, at.z + Math.sin(i * golden) * q * r * e);
      this.mesh.setMatrixAt(id, this.m);
      this.mesh.setColorAt(id, C.set(colour).multiplyScalar(k < 0.12 ? 1.5 : 1.15));
    }
  }
  flush() {
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
import { Color } from "three";
const C = new Color();
let spark: MeshBasicMaterial | null = null;
function sparkMat() {
  spark ??= new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  return spark;
}
void MATS;

export function makeFeature(q: number, tier: number): Feature | null {
  if (tier < 0 || tier > 3) return null;
  return [front, left, right, roof, grounds][q - 1]?.(tier) ?? null;
}
