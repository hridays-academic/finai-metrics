// Phase 26: one upgrade for every question and every score (20 in all), each
// in its own place around the building, sized to suit a shed or a
// skyscraper. They stay for the rest of the game, so the finished scene
// shows how every answer went. Built in local coordinates; the engine puts
// each slot beside the current building.
//   Q1 front, Q2 left (deliveries), Q3 right (making), Q4 roof, Q5 grounds.
//   Tier 0 = 100, 1 = 85, 2 = 50, 3 = 25.
import {
  AdditiveBlending,
  BoxGeometry,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  type Object3D,
} from "three";
import { piece } from "./kit";
import { C, glassMat, lampGlassMat } from "./models";
import { figure, van } from "./buildings";

export interface Feature {
  group: Group;
  tick?: (t: number) => void;
  lamps?: Mesh[];
}

const GOLD = 0xe0b23a;
const RED = 0xc8402e;
const STEEL = 0x8e9bb0;
const HEDGE = 0x2f7a3a;
const MARBLE = 0xf2efe8;

const smokeMat = () => new MeshStandardMaterial({ color: 0xe8e8ec, transparent: true, opacity: 0.75, flatShading: true });

function puffs(group: Group, x: number, y: number, z: number, n: number, rise = 5): (t: number) => void {
  const mat = smokeMat();
  const list: Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const p = new Mesh(new SphereGeometry(0.7, 6, 5), mat);
    group.add(p);
    list.push(p);
  }
  return (t) =>
    list.forEach((p, i) => {
      const k = (t * 0.3 + i / n) % 1;
      p.position.set(x + k * 1.5, y + k * rise, z - k * 0.8);
      p.scale.setScalar(0.5 + k * 1.3);
    });
}

function people(group: Group, spots: [number, number][], cheer: boolean, seed: number): Object3D[] {
  return spots.map(([x, z], i) => {
    const f = figure(seed + i * 3, cheer);
    f.position.set(x, 0, z);
    f.rotation.y = Math.PI + ((i * 37) % 9) * 0.08 - 0.32;
    group.add(f);
    return f;
  });
}

// ---------- Q1: the front ----------

function front(tier: number): Feature {
  const g = new Group();
  if (tier === 3) {
    // The light flickers on; one or two people wander in.
    const lamps: Mesh[] = [];
    const post = piece((k) => {
      k.box(-0.15, 0, -0.15, 0.3, 3.2, 0.3, C.dark, { studs: false });
      k.box(-0.15, 3.2, -0.15, 0.9, 0.2, 0.3, C.dark, { studs: false });
    });
    post.position.set(3.2, 0, 0.2);
    const bulb = new Mesh(new SphereGeometry(0.35, 8, 6), lampGlassMat());
    bulb.position.set(3.85, 2.85, 0.2);
    lamps.push(bulb);
    g.add(post, bulb);
    const walkers = people(g, [[-2.4, 2.5], [-3.6, 4.2]], false, 3);
    return {
      group: g,
      lamps,
      tick: (t) => walkers.forEach((w, i) => (w.position.z = 2.5 + i * 1.7 + Math.sin(t * 0.8 + i) * 0.6)),
    };
  }
  if (tier === 2) {
    const awning = piece((k) => k.awning(-4.5, 3.9, 0.2, 9, 2.4, 1.3, C.blue, C.white));
    g.add(awning);
    people(g, [[-3, 3], [2.6, 3.4], [0.8, 5]], false, 11);
    return { group: g };
  }
  if (tier === 1) {
    // A bright shop window and a queue outside.
    const frame = piece((k) => {
      k.box(-6.4, 0.6, 0.1, 4.2, 3.2, 0.4, C.white, { studs: true });
    });
    const panel = new Mesh(boxGeo(3.6, 2.6, 0.2), new MeshStandardMaterial({ color: 0xffe9b0, emissive: 0xffa83a, emissiveIntensity: 1.2, flatShading: true }));
    panel.position.set(-4.3, 2.2, 0.55);
    g.add(frame, panel);
    const q: [number, number][] = [];
    for (let i = 0; i < 6; i++) q.push([1.6 + (i % 2) * 0.3, 2.2 + i * 1.5]);
    people(g, q, false, 21);
    return { group: g };
  }
  // 100: a grand entrance, a red carpet and a cheering crowd.
  const carpet = piece((k) => {
    k.box(-1.3, 0, 0.5, 2.6, 0.12, 13, RED, { studs: false, edge: false });
    k.box(-1.5, 0, 0.5, 0.2, 0.14, 13, GOLD, { studs: false, edge: false });
    k.box(1.3, 0, 0.5, 0.2, 0.14, 13, GOLD, { studs: false, edge: false });
    for (const x of [-2.6, 1.8]) k.box(x, 0, 12.5, 0.8, 4.2, 0.8, GOLD, { studs: true });
    k.box(-2.6, 4.2, 12.5, 5.2, 0.7, 0.8, GOLD, { studs: true });
    for (let z = 3; z < 12; z += 3) for (const x of [-2.3, 2.0]) k.cyl(x, 0, z, 0.12, 1.1, GOLD, { seg: 6 });
  });
  g.add(carpet);
  const spots: [number, number][] = [];
  for (let i = 0; i < 10; i++) spots.push([(i % 2 ? 3.4 : -3.6) + ((i * 7) % 3) * 0.35, 3 + Math.floor(i / 2) * 2.1]);
  const crowd = people(g, spots, true, 31);
  crowd.forEach((c, i) => (c.rotation.y = i % 2 ? -Math.PI / 2 : Math.PI / 2));
  return { group: g, tick: (t) => crowd.forEach((c, i) => (c.position.y = Math.max(0, Math.sin(t * 7 + i * 1.3)) * 0.35)) };
}

// ---------- Q2: the left, deliveries ----------

function handcart(): Group {
  return piece((k) => {
    k.box(-1.2, 0.8, -0.8, 2.4, 0.9, 1.6, C.woodHi, { studs: false });
    k.box(-1.0, 1.7, -0.6, 0.8, 0.7, 0.8, C.white, { studs: false });
    k.box(0.1, 1.7, -0.6, 0.8, 0.7, 0.8, C.blue, { studs: false });
    for (const z of [-0.95, 0.75]) k.box(-0.5, 0, z, 1.0, 1.0, 0.2, C.tyre, { studs: false });
    k.box(1.2, 1.2, -0.7, 1.8, 0.15, 0.15, C.wood, { studs: false, edge: false });
    k.box(1.2, 1.2, 0.55, 1.8, 0.15, 0.15, C.wood, { studs: false, edge: false });
  });
}

function truck(): Group {
  const v = van(0xd8dde6);
  const box = piece((k) => {
    k.box(-3.6, 1.0, -1.4, 4.6, 3.2, 2.8, C.white, { studs: true });
    k.box(-3.6, 2.6, 1.41, 4.6, 0.8, 0.05, C.blue, { studs: false, edge: false });
  });
  v.add(box);
  v.scale.setScalar(1.2);
  return v;
}

function left(tier: number): Feature {
  const g = new Group();
  if (tier === 3) {
    const c = handcart();
    c.rotation.y = Math.PI / 2;
    g.add(c);
    return { group: g };
  }
  if (tier === 2) {
    const v = van();
    v.rotation.y = Math.PI / 2;
    g.add(v);
    return { group: g, tick: (t) => (v.position.y = Math.abs(Math.sin(t * 8)) * 0.05) };
  }
  if (tier === 1) {
    const bay = piece((k) => {
      k.box(-2.5, 0, -7, 5, 1.4, 14, 0x9aa0ab, { studs: true });
      k.box(-2.5, 1.4, -7, 0.3, 4.4, 14, 0x6f7684, { studs: false });
      k.box(-2.5, 5.8, -7.4, 5.4, 0.4, 14.8, C.roof, { studs: false });
    });
    g.add(bay);
    for (const z of [-3.5, 3.5]) {
      const t = truck();
      t.rotation.y = Math.PI;
      t.position.set(-6.5, 0, z);
      g.add(t);
    }
    return { group: g };
  }
  // 100: a small railway with a goods train.
  const track = piece((k) => {
    k.box(-0.9, 0, -20, 0.25, 0.3, 40, STEEL, { studs: false, edge: false });
    k.box(0.65, 0, -20, 0.25, 0.3, 40, STEEL, { studs: false, edge: false });
    for (let z = -19.5; z < 20; z += 1.5) k.box(-1.3, -0.05, z, 2.6, 0.15, 0.5, C.wood, { studs: false, edge: false });
  });
  g.add(track);
  const train = new Group();
  const engine = piece((k) => {
    k.box(-1.1, 0.4, -2.2, 2.2, 2.0, 4.4, RED, { studs: false });
    k.box(-1.0, 2.4, 0.2, 2.0, 1.6, 2.0, C.dark, { studs: true });
    k.cyl(0, 2.4, -1.4, 0.4, 1.4, C.dark, { seg: 8 });
  });
  train.add(engine);
  for (let i = 1; i <= 3; i++) {
    const wagon = piece((k) => {
      k.box(-1.0, 0.4, -2, 2.0, 1.8, 4, i % 2 ? C.blue : 0x6b7a5a, { studs: true });
    });
    wagon.position.z = -i * 4.6;
    train.add(wagon);
  }
  g.add(train);
  const smoke = puffs(g, 0, 4, 0, 4, 3);
  return {
    group: g,
    tick: (t) => {
      const z = Math.sin(t * 0.25) * 8;
      train.position.z = z + 6;
      smoke(t);
      g.children.slice(-4).forEach((p) => (p.position.z += z + 4.6));
    },
  };
}

// ---------- Q3: the right, making ----------

function right(tier: number): Feature {
  const g = new Group();
  if (tier === 3) {
    const bench = piece((k) => {
      k.box(-1.8, 1.4, -0.8, 3.6, 0.3, 1.6, C.woodHi, { studs: true });
      for (const x of [-1.6, 1.3]) for (const z of [-0.6, 0.4]) k.box(x, 0, z, 0.3, 1.4, 0.3, C.wood, { studs: false });
      k.box(-0.6, 1.7, -0.3, 1.2, 0.6, 0.6, C.tub, { studs: false });
    });
    g.add(bench);
    return { group: g, tick: puffs(g, 0, 2.4, 0, 2, 3) };
  }
  if (tier === 2) {
    const hut = piece((k) => {
      k.box(-2.8, 0, -2.4, 5.6, 4, 4.8, 0xc9b48a, { studs: false });
      k.slope(-3.1, 4, -2.7, 6.2, 1.8, 5.4, C.roof, "back");
      k.box(-0.9, 0, 2.41, 1.8, 2.8, 0.1, C.wood, { studs: false });
      k.box(1.6, 4, -1.6, 0.9, 2.6, 0.9, C.brick, { studs: false });
    });
    g.add(hut);
    return { group: g, tick: puffs(g, 2.05, 6.8, -1.15, 3, 4) };
  }
  if (tier === 1) {
    const wing = piece((k) => {
      k.box(-4.5, 0, -3.5, 9, 6, 7, C.brick, { studs: false });
      k.box(-4.7, 6, -3.7, 9.4, 0.5, 7.4, C.roof, { studs: true });
      for (const x of [-2.5, 2]) k.cyl(x, 6.5, -1.5, 0.8, 6, C.brickHi, { seg: 10 });
      for (let x = -3.8; x < 4; x += 2.4) k.box(x, 3, 3.51, 1.6, 1.6, 0.1, 0x9cc4dd, { studs: false });
    });
    g.add(wing);
    const a = puffs(g, -2.5, 12.6, -1.5, 3, 6);
    const b = puffs(g, 2, 12.6, -1.5, 3, 6);
    return { group: g, tick: (t) => (a(t), b(t + 1.7)) };
  }
  // 100: a glass production hall with moving belts.
  const hall = piece((k) => {
    k.box(-6, 0, -4, 12, 0.5, 8, 0xbfc5cf, { studs: false });
    for (const x of [-6, 5.6]) for (const z of [-4, 3.6]) k.box(x, 0.5, z, 0.4, 6, 0.4, STEEL, { studs: false });
    k.box(-6, 6.5, -4, 12, 0.4, 8, STEEL, { studs: true });
    k.box(-5, 1.6, -0.8, 10, 0.4, 1.6, C.dark, { studs: false });
    for (let x = -4.8; x < 5; x += 2) k.box(x, 0.5, -0.6, 0.3, 1.1, 0.3, STEEL, { studs: false, edge: false });
  });
  const glass = glassMat();
  glass.transparent = true;
  glass.opacity = 0.45;
  const walls = new Mesh(boxGeo(11.6, 6, 7.6), glass);
  walls.position.set(0, 3.5, 0);
  g.add(hall, walls);
  const boxes: Mesh[] = [];
  const pk = new MeshStandardMaterial({ color: C.white, flatShading: true });
  for (let i = 0; i < 5; i++) {
    const b = new Mesh(boxGeo(0.8, 0.7, 0.8), pk);
    g.add(b);
    boxes.push(b);
  }
  return { group: g, tick: (t) => boxes.forEach((b, i) => b.position.set(-4.6 + ((t * 1.4 + i * 2) % 10), 2.35, 0)) };
}

// ---------- Q4: the roof ----------

function roof(tier: number): Feature {
  const g = new Group();
  if (tier === 3) {
    const pole = piece((k) => k.box(-0.1, 0, -0.1, 0.2, 3.4, 0.2, C.rim, { studs: false }));
    const flag = piece((k) => k.box(0, 0, -0.05, 1.8, 1.1, 0.1, C.blue, { studs: false }));
    flag.position.set(0.1, 2.2, 0);
    g.add(pole, flag);
    return { group: g, tick: (t) => (flag.rotation.y = Math.sin(t * 2.5) * 0.3) };
  }
  if (tier === 2) {
    const board = piece((k) => {
      for (const x of [-2.6, 2.3]) k.box(x, 0, -0.15, 0.3, 2.2, 0.3, C.dark, { studs: false });
      k.box(-3.4, 2.2, -0.2, 6.8, 3.2, 0.4, 0xf2c230, { studs: true });
      k.box(-3.0, 2.6, 0.21, 6.0, 0.5, 0.05, C.blue, { studs: false, edge: false });
      k.box(-3.0, 4.3, 0.21, 6.0, 0.5, 0.05, C.blue, { studs: false, edge: false });
      k.cyl(0, 3.0, 0.2, 0.9, 0.12, GOLD, { seg: 12 });
    });
    g.add(board);
    return { group: g };
  }
  if (tier === 1) {
    // A big glowing sign: a frame of bulbs around a lit panel with stars (no name).
    const frame = piece((k) => {
      for (const x of [-3.6, 3.3]) k.box(x, 0, -0.15, 0.3, 1.6, 0.3, C.dark, { studs: false });
      k.box(-4.4, 1.6, -0.3, 8.8, 4, 0.5, C.dark, { studs: false });
    });
    const panel = new Mesh(boxGeo(8, 3.2, 0.1), new MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb02a, emissiveIntensity: 1.1, flatShading: true }));
    panel.position.set(0, 3.6, 0.25);
    g.add(frame, panel);
    const lamps: Mesh[] = [];
    for (let i = 0; i < 14; i++) {
      const b = new Mesh(new SphereGeometry(0.18, 6, 4), lampGlassMat());
      const top = i < 7;
      b.position.set(-3.9 + (i % 7) * 1.3, top ? 5.45 : 1.75, 0.3);
      g.add(b);
      lamps.push(b);
    }
    return { group: g, lamps };
  }
  // 100: an airship circling with searchlights.
  const ship = new Group();
  const hull = new Mesh(new SphereGeometry(1, 14, 10), new MeshStandardMaterial({ color: 0xe9e4d6, flatShading: true }));
  hull.scale.set(6, 2.2, 2.2);
  const gondola = piece((k) => {
    k.box(-1.6, -3.1, -0.7, 3.2, 1.0, 1.4, C.blue, { studs: false });
    k.box(-5.8, -0.3, -0.1, 1.4, 2.2, 0.2, RED, { studs: false });
    k.box(-5.8, -0.1, -1.2, 1.4, 0.2, 2.4, RED, { studs: false });
  });
  const band = new Mesh(new SphereGeometry(1, 14, 2, 0, Math.PI * 2, Math.PI / 2 - 0.12, 0.24), new MeshStandardMaterial({ color: C.blue, flatShading: true, side: DoubleSide }));
  band.scale.set(6.05, 2.25, 2.25);
  ship.add(hull, gondola, band);
  const beamMat = new MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  beamMat.userData.nightOnly = 0.16; // searchlights show from dusk (engine.applyDaylight)
  const beams = [0, 1].map((i) => {
    const b = new Mesh(new ConeGeometry(2.4, 16, 10, 1, true), beamMat);
    b.geometry.translate(0, -8, 0);
    b.position.set(i ? 1.5 : -1.5, -3.2, 0);
    ship.add(b);
    return b;
  });
  g.add(ship);
  return {
    group: g,
    tick: (t) => {
      const a = t * 0.18;
      ship.position.set(Math.cos(a) * 16, 12 + Math.sin(t * 0.7) * 0.6, Math.sin(a) * 10);
      ship.rotation.y = -a - Math.PI / 2;
      beams.forEach((b, i) => (b.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.35));
    },
  };
}

// ---------- Q5: the grounds ----------

function flowerBed(x: number, z: number, n = 6): Group {
  return piece((k) => {
    k.box(x - 0.2, 0, z - 0.2, n * 0.8 + 0.4, 0.4, 1.6, 0x6b4a2e, { studs: false });
    for (let i = 0; i < n; i++) {
      k.box(x + i * 0.8 + 0.25, 0.4, z + 0.2 + (i % 2) * 0.5, 0.15, 0.7, 0.15, C.leaf, { studs: false, edge: false });
      k.box(x + i * 0.8 + 0.05, 1.05, z + 0.0 + (i % 2) * 0.5, 0.55, 0.45, 0.55, [0xe04a6a, 0xf2c230, 0xffffff, 0x8a5cc2][i % 4], { studs: false });
    }
  });
}

function fountain(): Feature {
  const g = new Group();
  const base = piece((k) => {
    k.cyl(0, 0, 0, 2.4, 0.8, MARBLE, { seg: 16 });
    k.cyl(0, 0.8, 0, 0.45, 1.6, 0xe6e1d6, { seg: 10 });
    k.cyl(0, 2.4, 0, 1.1, 0.3, MARBLE, { seg: 12 });
  });
  const water = new Mesh(new ConeGeometry(0.55, 1.8, 8, 1, true), new MeshStandardMaterial({ color: 0x9fd6ff, transparent: true, opacity: 0.75, emissive: 0x16324a, side: DoubleSide }));
  water.position.set(0, 3.5, 0);
  const pool = new Mesh(boxGeo(3.8, 0.1, 3.8), new MeshStandardMaterial({ color: 0x7fc4ec, flatShading: true }));
  pool.position.set(0, 0.7, 0);
  g.add(base, water, pool);
  return { group: g, tick: (t) => water.scale.set(1 + Math.sin(t * 6) * 0.1, 1 + Math.sin(t * 4.1) * 0.18, 1 + Math.cos(t * 6) * 0.1) };
}

function grounds(tier: number): Feature {
  if (tier === 3) {
    const g = new Group();
    g.add(flowerBed(-2.4, 0));
    return { group: g };
  }
  if (tier === 2) return fountain();
  if (tier === 1) {
    const g = new Group();
    const garden = piece((k) => {
      for (const [x, z] of [[-5, -3], [1.5, -3], [-5, 2], [1.5, 2]]) k.box(x, 0, z, 3.5, 1.2, 3.5, HEDGE, { studs: true });
      k.box(-1.5, 0, -3, 3, 0.15, 8.5, 0xe6dcc2, { studs: false, edge: false });
      k.box(-1.0, 0, -0.5, 2, 1.6, 2, MARBLE, { studs: true });
    });
    const statue = figure(5);
    statue.position.set(0, 1.6, 0.5);
    statue.scale.setScalar(1.3);
    g.add(garden, statue);
    return { group: g };
  }
  // 100: marble gates, palace gardens and fireworks over the skyline.
  const g = new Group();
  const gates = piece((k) => {
    for (const x of [-5, 3.6]) {
      k.box(x, 0, 6, 1.4, 5.2, 1.4, MARBLE, { studs: true });
      k.box(x - 0.1, 5.2, 5.9, 1.6, 0.4, 1.6, GOLD, { studs: false });
    }
    for (let x = -3.4; x < 3.6; x += 0.7) k.box(x, 0.4, 6.5, 0.15, 3.8, 0.15, GOLD, { studs: false, edge: false });
    k.box(-3.6, 4.0, 6.4, 7.2, 0.3, 0.3, GOLD, { studs: false, edge: false });
    for (const [x, z] of [[-9, -2], [5, -2]]) k.box(x, 0, z, 4, 1.4, 6, HEDGE, { studs: true });
  });
  g.add(gates, flowerBed(-8.6, 1.5, 5), flowerBed(5.2, 1.5, 5));
  // Fireworks: one burst at a time, about one a second (well under three flashes a second).
  const sparks: Mesh[] = [];
  const colours = [0xffd35a, 0xff6a8a, 0x8ad4ff];
  const mats = colours.map((c) => new MeshBasicMaterial({ color: c, transparent: true, blending: AdditiveBlending, depthWrite: false }));
  for (let i = 0; i < 24; i++) {
    const s = new Mesh(new SphereGeometry(0.35, 5, 4), mats[0]);
    g.add(s);
    sparks.push(s);
  }
  return {
    group: g,
    tick: (t) => {
      const n = Math.floor(t / 1.1);
      const k = (t / 1.1) % 1;
      const cx = ((n * 37) % 5) * 7 - 14;
      const cy = 26 + ((n * 13) % 4) * 3;
      const m = mats[n % 3];
      m.opacity = k < 0.15 ? k / 0.15 : Math.max(0, 1 - (k - 0.15) / 0.7);
      sparks.forEach((s, i) => {
        const a = (i / sparks.length) * Math.PI * 2;
        const b = ((i * 7) % 5) / 5 - 0.5;
        s.material = m;
        s.position.set(cx + Math.cos(a) * k * 7, cy + Math.sin(a) * k * 6 * (1 + b * 0.4) - k * k * 3, -20 + Math.sin(a) * k * 3);
      });
    },
  };
}

function boxGeo(w: number, h: number, d: number) {
  return new BoxGeometry(w, h, d);
}

export function makeFeature(q: number, tier: number): Feature | null {
  if (tier < 0 || tier > 3) return null;
  return [front, left, right, roof, grounds][q - 1]?.(tier) ?? null;
}
