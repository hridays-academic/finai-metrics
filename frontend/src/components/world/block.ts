// Phase 31, step 2: the test block. The largest town with its final numbers of
// buildings, trees, cars and people, made of copies, to see that it holds
// sixty pictures a second before the rest is built. Previews only (#/studio?block).
import { BasicShadowMap, Color, Matrix4, Object3D, Vector3 } from "three";
import { Crowd, type Piece } from "./city";
import { Folk, type FolkInfo, type Goer } from "./folk";
import { groundShade, layGround } from "./ground";
import { lightAt, type HourLight } from "./hours";
import { MATS } from "./kit";
import { LIGHT, Materials } from "./materials";
import { LUX, Lux } from "./lux";
import { PAINTS, townPlan, type TownPlan } from "./plan";
import { REAL, loadModel, loadSheet } from "./real";
import { Side, type View } from "./studio";
import { Sky } from "./sky";

export const BLOCK_VIEWS: View[] = [
  { id: "town", name: "The whole town", at: [0, 42, 0], az: 17, el: 8, dist: 242, near: 20 },
  { id: "street", name: "The street", at: [40, 5, 40], az: 30, el: 6, dist: 60, near: 5 },
  { id: "corner", name: "A corner", at: [62, 6, 18], az: 24, el: 12, dist: 34, near: 3 },
  { id: "roofs", name: "Over the roofs", at: [-40, 12, -90], az: 40, el: 24, dist: 120, near: 10 },
  { id: "far", name: "From high up", at: [0, 0, -60], az: 10, el: 40, dist: 420, near: 30 },
];

/** Eight to a line, 26 apart; every other line shows its back. */
const lineUp = (kinds: string[]): Piece[] =>
  [0, Math.PI].flatMap((ry, r) => kinds.map((kind, i) => ({ kind, x: (i - (kinds.length - 1) / 2) * 22, z: 40 - r * 60, ry, tint: [0xb5563c, 0xf2dcb4, 0x9cc4c0, 0xe8a87c, 0x86b4c8][i % 5] })));

export class BlockSide extends Side {
  readonly ready: Promise<void>;
  readonly lux: Lux;
  car = null;
  walked = 0;
  focus = 0;
  plan!: TownPlan;
  /** Every kind in a row, for looking at them one by one (#/studio?block&row). */
  readonly row = /[?&]row/.test(window.location.hash);
  crowds: Record<string, Crowd> = {};
  folk: Folk | null = null;
  private still: Object3D[] = [];
  private moving: Object3D[] = [];
  private hourNow: HourLight | null = null;
  private lit = "";
  private stale = 3;
  private go: { i: number; dir: number; z: number; from: number; speed: number; wheels: number[] }[] = [];
  private hubs: Record<string, { r: number; at: [number, number][] }> = {};
  private cars: Piece[] = [];

  constructor(canvas: HTMLCanvasElement, base = "/models/") {
    super(canvas);
    this.renderer.shadowMap.type = BasicShadowMap;
    this.mats = new Materials("fine");
    MATS.current = this.mats;
    this.sky = new Sky(this.mats);
    this.film = true;
    this.scene.add(this.sky.root, this.glows.points);
    this.lux = new Lux(this.renderer, this.sky.key, 2048);
    this.ready = this.load(base);
  }

  private async load(base: string) {
    const json = (n: string) => fetch(`${base}${n}.json`).then((r) => r.json());
    const three = (n: string) => Promise.all([0, 1, 2].map((q) => loadModel(`${base}${n}${q}.glb`, this.lux)));
    const [, town, green, traffic, things, folk, sizes, small, wheels, who] = await Promise.all([loadSheet(`${base}sheet.png`), three("town"), three("green"), three("traffic"), three("things"), three("folk"), json("town"), json("things"), json("traffic"), json("folk")]);
    this.lux.detail();
    const p = (this.plan = townPlan({ type: 8, foot: [-26, -20, 26, 10], door: { x: 0, z: 12 }, radius: 44, height: 97, dist: 242, lean: false }));
    const build: Piece[] = this.row ? lineUp(Object.keys(sizes)) : [...p.build];
    // In place of the skyline itself: as many corners as it will have.
    if (this.row) {
      p.green = [];
      p.parked = Object.keys(wheels).map((kind, i) => ({ kind, x: -46 + i * 13, z: 64, ry: -0.5, tint: PAINTS[(i * 3) % 8] }));
    }
    else for (const [x, z, s] of [[0, -8, 1.3], [-16, -4, 0.95], [16, -4, 0.85]]) build.push({ kind: "towerA", x, z, s, tint: 0x9cc4d8 });
    if (!this.row) for (let i = 0; i < 4; i++) build.push({ kind: "shopA", x: -21 + i * 14, z: 9, tint: 0xf0e8d8 });
    this.crowds.build = new Crowd({ sizes: town, rooms: true }, Object.keys(sizes), this.lux, 700);
    this.crowds.build.set(build);
    this.crowds.green = new Crowd({ sizes: green }, ["round", "birch", "pine", "blossom", "bush", "hedge"], this.lux, 1600);
    this.crowds.green.px = [34, 9];
    this.crowds.green.set(p.green);
    this.crowds.things = new Crowd({ sizes: things, rooms: true }, Object.keys(small), this.lux, 300);
    this.crowds.things.px = [30, 9];
    this.crowds.things.set(this.row ? Object.keys(small).map((kind, i) => ({ kind, x: (i % 9) * 12 - 48, z: 92 + Math.floor(i / 9) * 24, tint: PAINTS[i % 8], y: kind === "arch" ? 7 : 0 })) : p.things);
    this.hubs = wheels;
    // Cars: those that are parked, then those that drive, and four wheels for each that is close enough to see them turn.
    const n = 14;
    const drive: Piece[] = Array.from({ length: n }, (_, i) => ({ kind: "hatch", x: 0, z: 0, tint: PAINTS[(i * 3 + 1) % 8] }));
    const cars = [...p.parked, ...drive];
    this.crowds.cars = new Crowd({ sizes: traffic, moves: true }, Object.keys(wheels), this.lux, cars.length, "none");
    this.crowds.cars.px = [34, 8];
    this.crowds.cars.set(cars);
    this.crowds.wheels = new Crowd({ sizes: traffic, moves: true }, Object.keys(wheels).map((k) => `${k}-wheel`), this.lux, cars.length * 4, "none");
    this.crowds.wheels.px = [40, 12];
    this.cars = cars;
    this.crowds.wheels.set(cars.flatMap((c) => [0, 1, 2, 3].map(() => ({ kind: this.hubs[c.kind].at.length ? `${c.kind}-wheel` : "hatch-wheel", x: 0, y: -50, z: 0 }))));
    p.parked.forEach((c, i) => this.roll(i, c.x, c.y ?? 0, c.z, c.ry ?? 0, 0, 0));
    drive.forEach((_, i) => {
      const lane = p.lanes[i % 2];
      this.go.push({ i: p.parked.length + i, dir: lane.dir, z: lane.z, from: lane.from + ((i * 0.618 + 0.12) % 1) * (lane.to - lane.from), speed: 4.6 + (i % 3) * 0.5, wheels: [] });
    });
    const f = (this.folk = new Folk(folk, who as FolkInfo, this.lux, 190));
    const looks = (who as FolkInfo).looks.length;
    const loop = (x0: number, x1: number, z0: number, z1: number): [number, number, number][] => [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]];
    const goers: Goer[] = [...p.walks.map((w, i) => ({ ...w, look: (i * 5) % looks })), ...Array.from({ length: 24 }, (_, i) => ({ path: loop(-24 + (i % 5), 24 - (i % 4), 13 + (i % 6) * 0.7, 20 + (i % 3)), start: (i * 0.618) % 1, speed: 1.4, look: (i * 7 + 3) % looks }))];
    f.set(goers);
    const floor = layGround(p.ground, this.lux);
    groundShade(
      [
        ...build.map((b) => ({ p: b, w: (sizes[b.kind]?.[0] ?? 8) * (b.s ?? 1), d: (sizes[b.kind]?.[1] ?? 8) * (b.s ?? 1), k: 1 })),
        ...p.green.map((b) => (b.kind === "hedge" ? { p: b, w: 4 * (b.s ?? 1), d: 0.9, k: 0.9 } : { p: b, w: 2.2, d: 2.2, k: 0.45 })),
        ...p.parked.map((b) => ({ p: b, w: 5.6, d: 2.3, k: 0.95 })),
      ],
      0,
      -60,
      360
    );
    this.still = [this.crowds.build.shade, this.crowds.green.shade, this.crowds.things.shade];
    this.moving = [this.crowds.cars.root, this.crowds.wheels.root, f.root];
    for (const c of Object.values(this.crowds)) this.scene.add(c.root, c.shade);
    this.scene.add(f.root, floor);
    for (const g of this.still) this.lux.casters.push(...g.children);
    this.lamps();
    this.lit = "";
    this.stale = 3;
    if (this.hourNow) this.hour(this.hourNow);
  }

  private lamps() {
    const near = [...this.plan.lamps].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    this.glows.set(this.plan.lamps.map((l) => ({ p: new Vector3(l.x, l.y, l.z), size: 3 })));
    near.slice(0, 6).forEach((l, i) => {
      REAL.uLampPos.value[i].set(l.x, l.y, l.z, 20);
      REAL.uLampCol.value[i].set(0xffb062).multiplyScalar(16);
    });
  }

  private m = new Matrix4();
  private r = new Matrix4();
  private roll(i: number, x: number, y: number, z: number, ry: number, gone: number, steer: number) {
    this.crowds.cars.move(i, x, y, z, ry);
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const hubs = this.hubs[this.cars[i].kind];
    hubs.at.forEach(([hx, hz], q) => {
      const m = this.m.makeRotationY(ry + (hx > 0 ? steer : 0) + (hz < 0 ? Math.PI : 0)).multiply(this.r.makeRotationZ((hz < 0 ? 1 : -1) * (gone / hubs.r)));
      m.setPosition(x + hx * c + hz * s, y + hubs.r, z - hx * s + hz * c);
      this.crowds.wheels.put(i * 4 + q, m);
    });
  }

  names() {
    return [];
  }

  hour(h: HourLight) {
    this.hourNow = h;
    if (!this.plan) return;
    this.clouds(h);
    this.exposure = h.exposure;
    this.sky.key.color.copy(h.colour);
    this.sky.key.intensity = Math.PI;
    LUX.uSunCol.value.copy(h.colour);
    LUX.uSkyK.value = h.sky;
    REAL.uLampOn.value = h.lamps;
    REAL.uHaze.value.copy(LIGHT.uHor.value).lerp(LIGHT.uMid.value, 0.12);
    LUX.uHazeSun.value.copy(REAL.uHaze.value).lerp(h.colour, 0.22);
    LUX.uHazeAt.value.set(210, 1000, 0.95 - 0.3 * h.daylight.p, h.mist);
    LUX.uRim.value.copy(LIGHT.uMid.value).lerp(new Color(1, 1, 1), 0.25).multiplyScalar(0.42 - 0.2 * h.daylight.p);
    REAL.uShadeTint.value.setRGB(1.14, 1.0, 0.86).lerp(new Color(1, 1, 1), h.daylight.p);
    REAL.uBounce.value.copy(h.bounce);
    this.post?.beam.copy(h.colour).multiplyScalar(h.beams);
    const now = `${h.key.toArray().map((v) => v.toFixed(5))} ${h.lamps}`;
    if (now === this.lit) return;
    this.lit = now;
    this.lux.aim(h.key, new Vector3(0, 10, 8), 68, 60);
    this.lux.farShadows(this.still, h.key, new Vector3(0, 0, -70), 330, 110);
    this.lux.stillOld = true;
    this.stale = Math.max(this.stale, 1);
  }

  private t = 0;
  private moved = false;
  crowd = true;
  tick(t: number, dt: number) {
    this.mats.tick(t);
    LUX.uTime.value = t;
    LUX.uMist.value.x = t * 0.004;
    if (!this.plan) return false;
    this.t += dt;
    for (const g of this.go) {
      const L = this.plan.lanes[0];
      const span = L.to - L.from;
      const gone = this.t * g.speed;
      const x = L.from + ((((g.from - L.from + gone * g.dir) % span) + span) % span);
      this.roll(g.i, x, 0.05, g.z, g.dir > 0 ? 0 : Math.PI, gone, 0);
    }
    this.moved = true;
    return true;
  }

  draw() {
    if (!this.plan) return super.draw();
    const px = this.h / 0.536;
    for (const c of Object.values(this.crowds)) c.see(this.camera, px);
    this.folk?.tick(this.t, this.moved ? 0.016 : 0, this.camera, false, px);
    this.lux.shadows(this.scene, this.moving, this.moved);
    this.moved = false;
    if (this.stale > 0) {
      this.stale--;
      void this.lux.reflect(this.scene, new Vector3(0, 6, 36), [this.glows.points]);
    }
    super.draw();
  }

  dispose() {
    this.lux.dispose();
    this.folk?.dispose();
    for (const c of Object.values(this.crowds)) c.dispose();
    super.dispose();
  }
}
export { lightAt };
