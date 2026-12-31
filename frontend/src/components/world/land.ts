// Phase 31: everything around your building, in the game. plan.ts says where
// things stand; here the models are fetched, copied into place, and kept
// moving: cars and their wheels, boats, the train, the windmill's sails.
//
// The usual and far sizes come first (a town can stand after about 3 MB); the
// close ones follow quietly while you think.
import { fetchAhead } from "./unpack";
import { skyLoad } from "../../lib/skyLoad";
import { Color, CustomBlending, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, type Material, PlaneGeometry, ShaderMaterial, SrcColorFactor, Vector3, Vector4, ZeroFactor, type BufferGeometry, type Camera, type DataTexture, type Object3D, type PerspectiveCamera, type IUniform, type Scene, type WebGLRenderer } from "three";
import { Crowd, type Piece } from "./city";
import { Folk, type FolkInfo, type Goer } from "./folk";
import { Smoke } from "./air";
import { layGround, layHill, layLand, layRiver, shadeOf, useShade, wearGround } from "./ground";
import { Falls } from "./falls";
import { Kit, scrap } from "./kit";
import { LUX, type Lux } from "./lux";
import { LIGHT } from "./materials";
import { loose } from "./mesher";
import { townPlan, type TownPlan, type TownSize } from "./plan";
import { fetchRange, wearCrags, type Range } from "./range";
import { loadModel, loadSheet, type Model } from "./real";
import type { Place } from "./places/place";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Glows } from "./sky";
import { downs, Village, VILLAGE_HAZE } from "./places/village";
import { Hulls, Shore, Water, type Wet } from "./water";
import { about, apart, BACK, comes, goes, GROWN, reach, smooth, span } from "./wave";

type Trio = [Model | null, Model | null, Model];
type Size = [number, number, number];
interface Info {
  town: Record<string, Size>;
  things: Record<string, Size>;
  traffic: Record<string, { r: number; at: [number, number][] }>;
  folk: FolkInfo;
}
export interface Parcels {
  /** The town's buildings; in another place, everything that place brings of its own. */
  town: Trio;
  green: Trio;
  things: Trio;
  traffic: Trio;
  folk: Trio;
  /** A place's own people. */
  guests?: Trio;
  info: Info;
  range?: Range | null;
}

const FILES = ["town", "green", "things", "traffic", "folk"] as const;

const joinUp = (all: BufferGeometry[]) => (all.length ? mergeGeometries(all) : null);
/** Where each parcel lies: a place's own things come instead of the village's buildings, never on top of them. */
const fileOf = (n: string, place: Place | null) => (n === "town" && place ? place.base : `/models/${n}`);

/** What a town needs to stand at all: the usual and the far sizes. `first`: only the far ones, the usual ones come after (Land.closer). */
export async function fetchLand(lux: Lux, place: Place | null = null, lean = false, first = false): Promise<Parcels> {
  const far = fetchRange(lux, place?.base ?? "", lean, place?.range ?? null);
  const base = "/models/";
  const json = (n: string) => skyLoad.wait("models", fetch(`${fileOf(n, place)}.json`).then((r) => r.json()));
  const pair = (n: string) => Promise.all([1, 2].map((q) => (first && q === 1 ? null : skyLoad.wait("models", loadModel(`${fileOf(n, place)}${q}.glb`, lux)))));
  const [, ...rest] = await Promise.all([loadSheet(`${base}sheet.png`), ...FILES.map(pair), json("town"), json("things"), json("traffic"), json("folk")]);
  const own = place?.folk ? `${place.base}-folk` : null;
  // (Without them the town's own people do.)
  const come = own ? await Promise.all([fetch(`${own}.json`).then((r) => r.json()), first ? null : loadModel(`${own}1.glb`, lux), loadModel(`${own}2.glb`, lux)]).catch(() => null) : null;
  lux.detail();
  const sets = rest.slice(0, 5) as (Model | null)[][];
  const [town, things, traffic, folk] = rest.slice(5) as [Info["town"], Info["things"], Info["traffic"], FolkInfo];
  const guests: Trio | undefined = come ? [null, come[1] as Model | null, come[2] as Model] : undefined;
  if (come) folk.looks = [...folk.looks, ...(come[0] as FolkInfo).looks];
  return { ...(Object.fromEntries(FILES.map((n, i) => [n, [null, sets[i][0], sets[i][1]]])) as unknown as Record<(typeof FILES)[number], Trio>), guests, range: await far, info: { town, things, traffic, folk } };
}

/** Soft dark patches under what moves. */
class Pads {
  readonly mesh: InstancedMesh;
  private at: InstancedBufferAttribute;
  constructor(readonly max: number) {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.at = new InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    g.setAttribute("iAt", this.at);
    this.mesh = new InstancedMesh(
      g,
      new ShaderMaterial({
        vertexShader: "attribute vec4 iAt; varying vec2 vP; varying vec2 vS; void main(){ vS = iAt.zw; vP = position.xz * (iAt.zw + 1.7); vec4 w = instanceMatrix * vec4(vP.x, 0.0, vP.y, 1.0); gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: "varying vec2 vP; varying vec2 vS; void main(){ vec2 q = abs(vP) - vS * 0.5 + 0.55; float d = length(max(q, 0.0)); float a = 1.0 - smoothstep(0.0, 1.35, d); gl_FragColor = vec4(vec3(1.0 - 0.62 * a * a), 1.0); }",
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: ZeroFactor,
        blendDst: SrcColorFactor,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
      max
    );
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  size(i: number, w: number, d: number) {
    this.at.setXYZW(i, 0, 0, w, d);
    this.at.needsUpdate = true;
    this.mesh.count = Math.max(this.mesh.count, i + 1);
  }
  put(i: number, m: Matrix4) {
    this.mesh.setMatrixAt(i, m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A town worked out ahead of time, ready to stand. */
export interface Ready {
  type: number;
  home: number[];
  plan: TownPlan;
  ground: BufferGeometry;
  banks: BufferGeometry;
  falls?: BufferGeometry;
  water: BufferGeometry;
  level: number;
  shelter?: [number, number];
  hill: BufferGeometry | null;
  shade: DataTexture;
}
const WIDE = 360;
const HUB_MAX = 60 * 4;
const UP = new Vector3(0, 1, 0);

export class Land {
  readonly root = new Group();
  /** The same things for the sun and moon only, on layer 1. */
  readonly shade = new Group();
  readonly folk: Folk;
  readonly crowds: Record<"town" | "green" | "things" | "cars" | "wheels" | "moving" | "own" | "stirs", Crowd>;
  now: Ready | null = null;
  /** The town whose cars, boats, lamps and people are about: a growing town's old ones, until they have stepped aside. */
  private runs: Ready | null = null;
  /** The town a bigger one is taking the place of (wave.ts), and the clock. */
  private past: Ready | null = null;
  private at_ = 0;
  private old: { floor: Mesh; banks: Mesh; hill: Mesh; water: Water };
  lamps: Vector3[] = [];
  readonly water = new Water(new PlaneGeometry(0.001, 0.001), 0);
  /** The tables on your plot: gone once an upgrade stands there. */
  tables = true;
  readonly pads = new Pads(40);
  private floor: Mesh;
  readonly banks: Mesh;
  readonly falls = new Falls();
  private hill: Mesh;
  private hills: Group;
  private range: Range | null;
  private cars: Piece[] = [];
  private go: { i: number; lane: number; at: number; kind: string }[] = [];
  private at: { sails: number; boats: number[]; train: number[] } = { sails: -1, boats: [], train: [] };
  private info: Info;
  readonly shore = new Shore();
  readonly hulls: Hulls;
  /** Every lamp by the water, as a soft round light only the water sees: its long broken streaks at night. */
  private gleam = new Glows();
  readonly smoke = new Smoke();
  private gleams: { p: Vector3; size: number; c: number }[] = [];
  private carried: { i: number; from: number; at: Vector3 }[] = [];
  private place: Place | null;
  private guests = false;

  constructor(private lux: Lux, p: Parcels, o: { people: number; place?: Place | null }) {
    this.place = o.place ?? null;
    wearGround(this.place?.ground);
    const roams = this.place?.movers ?? [];
    const stirs = this.place?.stirs ?? [];
    this.info = p.info;
    const kinds = Object.keys(p.info.traffic);
    const small = Object.keys(p.info.things);
    this.crowds = {
      town: new Crowd({ sizes: p.town, rooms: true, aged: this.place?.walls ?? null }, Object.keys(p.info.town).filter((n) => !roams.includes(n) && !stirs.includes(n)), lux, this.place ? 2300 : 700),
      green: new Crowd({ sizes: p.green }, ["round", "birch", "pine", "blossom", "bush", "hedge"], lux, 1700),
      things: new Crowd({ sizes: p.things, rooms: true }, small.filter((n) => !MOVE.includes(n)), lux, 700),
      cars: new Crowd({ sizes: p.traffic, moves: true }, kinds, lux, 60, "live"),
      wheels: new Crowd({ sizes: p.traffic, moves: true }, kinds.filter((k) => p.info.traffic[k].at.length).map((k) => `${k}-wheel`), lux, HUB_MAX, "none"),
      moving: new Crowd({ sizes: p.things, moves: true }, MOVE, lux, 16, "live"),
      own: new Crowd({ sizes: p.town, moves: true, rooms: true, rust: !!this.place?.floats }, roams, lux, 180, "live"),
      stirs: new Crowd({ sizes: p.town, rooms: true, cloth: true }, stirs, lux, 900),
    };
    this.crowds.town.bricks = true;
    this.crowds.green.px = [46, 14];
    this.crowds.things.px = [36, 11];
    this.crowds.cars.px = [34, 8];
    this.crowds.wheels.px = [40, 12];
    this.crowds.moving.px = [26, 8];
    this.crowds.own.px = [30, 8];
    this.crowds.stirs.px = [40, 12];
    this.folk = new Folk(p.folk, p.info.folk, lux, o.people, true, p.guests);
    const fits = this.place?.folk;
    if (fits && p.guests) {
      const ix = (l: string[]) => l.map((n) => p.info.folk.looks.findIndex((k) => k[0] === n)).filter((i) => i >= 0);
      const [own, town] = [ix(fits.own), ix(fits.town)];
      // One of the place's own after each of the others.
      this.folk.pick = town.flatMap((t, i) => [own[i % own.length], t]);
    }
    this.guests = !!p.guests;
    const land = lux.material("solid", null, { ground: true });
    const wet = lux.material("solid", null, { ground: true, pool: true });
    const none = new PlaneGeometry(0.001, 0.001);
    this.floor = new Mesh(none, land);
    this.banks = new Mesh(none, wet);
    this.hill = new Mesh(none, land);
    for (const m of [this.floor, this.banks, this.hill]) m.frustumCulled = false;
    // The same again for a town that is leaving: its ground, its water.
    const gone = (m: ShaderMaterial) => {
      m.uniforms.uSide = { value: -1 };
      m.uniforms.uBase = { value: null };
      m.uniforms.uBaseAt = { value: new Vector4() };
      return m;
    };
    const landWas = gone(lux.material("solid", null, { ground: true }));
    landWas.side = DoubleSide; // (a dune higher than the new ground is cut open: its underside, not the sky)
    this.old = { floor: new Mesh(none, landWas), banks: new Mesh(none, gone(lux.material("solid", null, { ground: true, pool: true }))), hill: new Mesh(none, landWas), water: new Water(none, 0).beside(this.water) };
    this.old.water.uniforms.uSide.value = -1;
    this.under = new Mesh(none, lux.material("solid", null, { ground: true }));
    this.under.visible = this.under.frustumCulled = false;
    for (const m of this.pastOnes) {
      m.frustumCulled = false;
      m.visible = false;
    }
    this.hills = loose(() => {
      const k = new Kit(5);
      this.place?.far(k);
      return k.finish({ town: true, shadow: false }).group;
    });
    const thin = this.place ? this.place.farHaze : VILLAGE_HAZE;
    if (thin !== undefined) {
      const own = new Map<Material, Material>();
      this.hills.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const m = o.material as ShaderMaterial;
        if (!own.has(m)) own.set(m, this.lux.inAir(m, { uHaze: { value: this.farHaze }, uHazeAt: { value: this.farAt } }));
        o.material = own.get(m)!;
      });
    }
    this.range = p.range ?? null;
    if (this.range) this.root.add(this.range.root);
    this.water.mesh.frustumCulled = false;
    this.hulls = new Hulls(120, this.water.uniforms.uMap);
    this.hulls.foam.value = this.place?.wet ? Math.min(1, 0.2 + (this.place.wet.foam ?? 0)) : 0.6;
    this.gleam.points.visible = false;
    this.root.add(this.smoke.points, this.gleam.points, this.falls.mesh, this.water.mesh, ...this.pastOnes, this.under, this.hulls.mesh, this.floor, this.banks, this.hill, this.hills, this.pads.mesh, this.folk.root, ...Object.values(this.crowds).map((c) => c.root));
    this.shade.add(...(["town", "green", "things", "stirs"] as const).map((n) => this.crowds[n].shade));
  }

  /** The close sizes (or, on a weak phone, the usual ones: `q` 1), one parcel at a time, nearest things first. `calm` waits for a quiet moment, and says no once the world is gone. */
  async closer(calm: () => Promise<boolean>, came: () => void, q = 0, phone = false) {
    const order = [["green", ["green"]], ["things", ["things", "moving"]], ["town", ["town", "own", "stirs"]], ["traffic", ["cars", "wheels"]], ["folk", []]] as const;
    for (const [n, to] of order) {
      if (phone) await fetchAhead(`${fileOf(n, this.place)}${q}.glb`);
      if (phone && !(await calm())) return;
      const m = await loadModel(`${fileOf(n, this.place)}${q}.glb`, this.lux).catch(() => null);
      if (!m || !(await calm())) return;
      if (n === "folk") {
        this.folk.give(q, m);
        const own = this.guests ? await loadModel(`${this.place!.base}-folk${q}.glb`, this.lux).catch(() => null) : null;
        if (own) this.folk.give(q, own);
      }
      for (const c of to) for (const _ of this.crowds[c].give(q, m)) if (!(await calm())) return;
      came();
    }
  }

  /** How many things are drawn close, middle and far just now. */
  drawn(): number[] {
    return Object.values(this.crowds).reduce((a, c) => a.map((n, i) => n + c.drawn[i]), [0, 0, 0]);
  }
  /** Slow machines never draw the close sizes. */
  set plain(on: boolean) {
    for (const c of Object.values(this.crowds)) c.plain = on;
  }

  /** Works a town out in small steps, so nothing waits for it. */
  *make(o: TownSize): Generator<void, Ready> {
    const plan = townPlan(o, this.place?.plan ?? Village);
    yield;
    const ground = layGround(plan.ground, this.lux, this.floor.material as ShaderMaterial).geometry;
    yield;
    const { banks, water, level, shelter }: ReturnType<NonNullable<Place["water"]>> = this.place?.water?.(plan, o) ?? layRiver(plan.water, o.type >= 5);
    yield;
    const laid = this.place?.land?.(plan, o);
    const hill = laid && "next" in laid ? yield* laid : this.place?.land ? (laid as BufferGeometry | null) : joinUp([...(this.place ? [] : [downs(o)]), ...(plan.mill ? [layHill(plan.mill.x, plan.mill.z)] : [])]);
    yield;
    const falls = this.place?.falls?.(plan, o);
    const size = (b: Piece): Size => this.info.town[b.kind] ?? this.info.things[b.kind] ?? [2, 2, 2];
    const [x0, z0, x1, z1] = o.foot;
    const glows = this.place?.glows ?? [];
    const own: Piece = { kind: "", x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    const shade = yield* shadeOf(
      [
        ...plan.build.filter((b) => (b.y ?? 0) > -20).map((b) => ({ p: b, w: size(b)[0] * (b.s ?? 1), d: size(b)[1] * (b.s ?? 1), k: 1, lit: b.y ? 0 : 1 })),
        ...plan.green.map((b) => (b.kind === "hedge" ? { p: b, w: 4 * (b.s ?? 1), d: 0.9, k: 0.9 } : { p: b, w: 2.2, d: 2.2, k: 0.45 })),
        ...plan.parked.map((b) => ({ p: b, w: 5.6, d: 2.3, k: 0.95 })),
        ...plan.things.filter((b) => !/fence|pole|net|arch|roadlight|bridgeL/.test(b.kind)).map((b) => ({ p: b, w: size(b)[0] * 0.8, d: size(b)[1] * 0.8, k: 0.6, lit: glows.includes(b.kind) ? 0.9 : 0 })),
        { p: own, w: x1 - x0 - 1, d: z1 - z0 - 1, k: 0.75 },
      ],
      0,
      -60,
      WIDE
    );
    yield;
    const home = [x0 - 26, z0 - 12, x1 + 16, z1 + 38];
    return { type: o.type, home, plan, ground, falls, banks, water, level, shelter, hill, shade };
  }
  /** All at once: the first town, or one nobody saw coming. */
  build(o: TownSize): Ready {
    const g = this.make(o);
    for (;;) {
      const r = g.next();
      if (r.done) return r.value;
    }
  }
  static drop(r: Ready) {
    for (const g of [r.ground, r.banks, r.water, r.hill, r.falls]) g?.dispose();
    r.shade.dispose();
  }

  private get pastOnes(): Mesh[] {
    return [this.old.floor, this.old.banks, this.old.hill, this.old.water.mesh];
  }
  private get sides(): IUniform[] {
    return [(this.floor.material as ShaderMaterial).uniforms.uSide, (this.banks.material as ShaderMaterial).uniforms.uSide, this.water.uniforms.uSide];
  }
  /** A new town is on its way, and its cars and people haven't come yet. */
  get ahead() {
    return this.runs !== this.now;
  }
  /** This town will take the other's place: both are here now, and `wave` says how far it has come. */
  grow(r: Ready) {
    this.grown();
    const was = this.now;
    if (!was) return this.use(r);
    const { old } = this;
    this.past = was;
    old.floor.geometry = was.ground;
    old.banks.geometry = was.banks;
    if (was.hill) old.hill.geometry = was.hill;
    old.floor.visible = old.banks.visible = old.water.mesh.visible = true;
    old.hill.visible = !!was.hill;
    for (const m of [old.floor, old.banks]) {
      const u = (m.material as ShaderMaterial).uniforms;
      u.uBase.value = was.shade;
      (u.uBaseAt.value as Vector4).copy(LUX.uBaseAt.value);
    }
    this.shore.turn();
    old.water.show(was.water, was.level, this.wetOf(was));
    old.water.mesh.position.y = was.level;
    old.water.over(this.shore.was, 0, -60, Shore.WIDE);
    for (const s of this.sides) s.value = 1;
    LUX.uWaveAt.value.set(...r.plan.plot);
    // Where one town's land is lower than the other's beside it, there is earth under the step, not sky.
    if (!this.place?.hangs) {
      const [a, b] = [was.plan.water, r.plan.water];
      this.under.geometry = layLand(Math.min(a.a, b.a, -720), -760, Math.max(a.b, b.b, 720), Math.max(a.z + a.w, b.z + b.w) + 40, 40, () => -5.2, () => ["grass"]);
      this.under.visible = true;
    }
    for (const n of STILL) this.crowds[n].grow(r.plan.plot);
    this.now = r;
    this.stand(r);
    // Boats and birds that do the same in both towns simply go on.
    const same = (a: Ready, b: Ready) => a.plan.movers.map((m) => b.plan.movers.some((q) => q.kind === m.kind && way(q) === way(m)));
    this.crowds.own.stay = same(was, r);
    this.stayNext = same(r, was);
    this.wave(-1);
  }
  private stayNext: boolean[] = [];
  private under: Mesh;
  /** The clock of wave.ts. True once, when the new town's own cars, lamps and people may come. */
  wave(t: number): boolean {
    if (!this.past || !this.now) return false;
    const came = this.at_ < BACK && t >= BACK;
    this.at_ = t;
    LUX.uWave.value = reach(t, this.now.plan.plot);
    const tall = this.place?.tall ?? 0;
    if (tall) LUX.uTall.value.set(tall, tall + 220 * smooth(span(t, 0.75, GROWN - 0.1)), tall + 220 * (1 - smooth(span(t, 0, 0.85))));
    for (const n of STILL) this.crowds[n].wave(t);
    if (came) {
      this.crowds.own.stay = this.stayNext;
      this.stir(this.now);
    }
    const k = about(t);
    this.falls.show(this.now.falls, came || this.at_ >= BACK ? k : 0);
    for (const n of ["cars", "wheels", "moving", "own"] as const) this.crowds[n].big = k;
    this.pads.mesh.visible = k > 0.5;
    this.smoke.here = k;
    this.folk.big = k;
    if (t >= GROWN) this.grown();
    return came;
  }
  /** The new town stands alone. */
  grown() {
    const was = this.past;
    if (!was) return;
    if (this.at_ < BACK) {
      this.crowds.own.stay = this.stayNext;
      this.stir(this.now!);
    }
    this.past = null;
    this.at_ = 0;
    this.falls.show(this.now?.falls);
    for (const n of STILL) this.crowds[n].grown();
    for (const n of ["cars", "wheels", "moving", "own"] as const) this.crowds[n].big = 1;
    this.crowds.own.stay = [];
    this.pads.mesh.visible = true;
    this.smoke.here = this.folk.big = 1;
    for (const s of this.sides) s.value = 0;
    LUX.uWave.value = -1e4;
    LUX.uTall.value.set(0, 0, 0);
    this.under.visible = false;
    this.under.geometry.dispose();
    for (const m of this.pastOnes) {
      m.visible = false;
      m.geometry = this.none;
    }
    Land.drop(was);
  }
  private none = new PlaneGeometry(0.001, 0.001);
  /** The street lamps that stand at this moment: each lights as it comes up. */
  lit(): Vector3[] {
    if (!this.past || !this.now) return this.lamps;
    const plot = this.now.plan.plot;
    const at = (l: { x: number; y: number; z: number }) => new Vector3(l.x, l.y, l.z);
    const key = (l: { x: number; y: number; z: number }) => `${l.x.toFixed(1)} ${l.z.toFixed(1)}`;
    const both = new Set(this.past.plan.lamps.map(key));
    const next = new Set(this.now.plan.lamps.map(key));
    return [
      ...this.past.plan.lamps.filter((l) => next.has(key(l)) || this.at_ < goes(apart(plot, l.x, l.z), 0.5, 0)[0]),
      ...this.now.plan.lamps.filter((l) => !both.has(key(l)) && this.at_ > comes(apart(plot, l.x, l.z), 5, 1)[1]),
    ].map(at);
  }
  /** Shadows of a town that is changing. */
  recast() {
    for (const n of STILL) this.crowds[n].recast();
  }
  private wetOf(r: Ready): Wet {
    const wet: Wet = this.place?.wet ?? (r.type >= 5 ? CANAL : STREAM);
    return r.shelter ? { ...wet, shelter: r.shelter } : wet;
  }

  /** This town stands from now on. */
  use(r: Ready) {
    this.grown();
    if (this.now && this.now !== r) Land.drop(this.now);
    this.now = r;
    this.stand(r);
    this.stir(r);
  }
  private stand(r: Ready) {
    const size = (b: Piece): Size => this.info.town[b.kind] ?? this.info.things[b.kind] ?? [2, 2, 2];
    for (const c of Object.values(this.crowds)) c.home = r.home;
    this.folk.home = r.home;
    const { plan } = r;
    this.floor.geometry = r.ground;
    this.banks.geometry = r.banks;
    this.hill.visible = !!r.hill;
    if (r.hill) this.hill.geometry = r.hill;
    useShade(r.shade, 0, -60, WIDE);
    const wet = this.wetOf(r);
    this.water.show(r.water, r.level, wet);
    this.water.mesh.position.y = r.level;
    this.falls.show(r.falls, this.past ? 0 : 1);
    // Where the water ends, seen from above; with whatever this place stands in it.
    const stand = this.place?.stands ?? [];
    this.shore.draw(this.lux.renderer, [r.ground, r.banks, r.hill], plan.things.filter((p) => stand.includes(p.kind)).map((p) => [p.x, p.z, size(p)[0] * 0.92, size(p)[1]]), r.level, 0, -60);
    this.water.over(this.shore.map, 0, -60, Shore.WIDE);
    LUX.uBed.value.set(wet.ice ? -99 : r.level, plan.water.z);
    const w = plan.water;
    LUX.uPool.value[1].set(0, w.z + w.w / 2, w.b, w.w / 2 + w.bend + 1);
    LUX.uPoolY.value.y = wet.ice ? -99 : r.level; // (no light dances under ice)
    this.dress();
  }
  /** What moves, what shines and what smokes. */
  private stir(r: Ready) {
    this.runs = r;
    const { plan } = r;
    // Cars: parked, then driving, each with its own four wheels.
    const drive = plan.drive.map((d) => ({ kind: d.kind, x: 0, z: 0, tint: d.tint }));
    const parked = plan.parked.slice(0, 60 - drive.length);
    this.cars = [...parked, ...drive];
    this.crowds.cars.set(this.cars);
    this.crowds.wheels.set(this.cars.flatMap((c) => [0, 1, 2, 3].map((q) => ({ kind: `${this.info.traffic[c.kind].at[q] ? c.kind : "hatch"}-wheel`, x: 0, y: -60, z: 0 }))));
    parked.forEach((c, i) => this.roll(i, c.x, c.y ?? 0, c.z, c.ry ?? 0, 0, 0));
    this.go = plan.drive.map((d, i) => ({ i: parked.length + i, lane: d.lane, at: d.at, kind: d.kind }));
    this.pads.mesh.count = 0;
    this.go.forEach((_, i) => {
      const L = LONG[this.go[i].kind] ?? 6;
      this.pads.size(i, L, 2.4);
    });
    // Everything else that moves.
    const list: Piece[] = [];
    this.at = { sails: -1, boats: [], train: [] };
    if (plan.mill) {
      this.at.sails = list.length;
      list.push({ kind: "sails", x: plan.mill.x, z: plan.mill.z });
    }
    for (const b of plan.boats) {
      this.at.boats.push(list.length);
      list.push({ kind: "boat", ...b, y: r.level });
    }
    if (plan.rails)
      for (let i = 0; i < 6; i++) {
        this.at.train.push(list.length);
        list.push({ kind: i ? "coach" : "engine", x: 0, z: plan.rails.z, y: plan.rails.h });
      }
    this.crowds.moving.set(list);
    this.crowds.own.set(plan.movers.map((m) => ({ kind: m.kind, x: 0, y: -60, z: 0, tint: m.tint })));
    this.hulls.mesh.count = 0;
    const afloat = this.place?.floats ?? {};
    this.ride = plan.movers.map((m) => (afloat[m.kind] ? this.moor(...afloat[m.kind]) : -1));
    this.at.boats.forEach(() => this.moor(5, 1.7, 0.14));
    this.lamps = plan.lamps.map((l) => new Vector3(l.x, l.y, l.z));
    // The lamps the water mirrors: along the streets, on what stands by it, and on what floats.
    const shine = this.place?.lights ?? {};
    this.gleams = plan.lamps.map((l) => ({ p: new Vector3(l.x, l.y, l.z), size: 2.6, c: 0xffa648 }));
    for (const b of [...plan.build, ...plan.things]) if (shine[b.kind]) this.gleams.push({ p: new Vector3(b.x, (b.y ?? 0) + shine[b.kind][1], b.z), size: shine[b.kind][3], c: 0xffb860 });
    this.carried = [];
    plan.movers.forEach((m, from) => {
      const l = shine[m.kind];
      if (!l) return;
      this.carried.push({ i: this.gleams.length, from, at: new Vector3(l[0], l[1], l[2]) });
      this.gleams.push({ p: new Vector3(0, -60, 0), size: l[3], c: 0xffb060 });
    });
    this.gleam.set(this.gleams);
    // Chimneys and pans: the ones nearest you.
    const from: [number, number, number, number][] = [];
    for (const b of [...plan.build, ...plan.things]) for (const [x, y, z, k] of this.place?.smoke?.[b.kind] ?? []) {
      const [s, a] = [b.s ?? 1, b.ry ?? 0];
      from.push([b.x + (x * Math.cos(a) + z * Math.sin(a)) * s, (b.y ?? 0) + y * s, b.z + (z * Math.cos(a) - x * Math.sin(a)) * s, k]);
    }
    this.smoke.set(from.sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2])).slice(0, 26));
    this.tick(this.t);
  }

  /** Which mark on the water belongs to each thing that moves (-1: it isn't afloat). */
  private ride: number[] = [];
  private moor(l: number, w: number, speed: number) {
    const i = this.hulls.mesh.count;
    if (i >= this.hulls.max) return -1;
    this.hulls.size(i, l, w, speed);
    return i;
  }
  /** Lamps are on. */
  private get dark() {
    return LIGHT.uNight.value > 0.12;
  }
  private rock = new Matrix4();
  /** What floats goes up and down, and leans, with the swell that is under it. */
  private float(m: Matrix4, mark: number, t: number, gone = false) {
    const e = m.elements;
    const [x, z] = [e[12], e[14]];
    const [h, sx, sz] = this.water.swellAt(x, z, t);
    this.hulls.put(mark, m, gone ? -60 : this.runs!.level + h + 0.02);
    if (!h && !sx) return;
    // (A long hull lies over the short waves: it leans less than the water does.)
    this.rock.set(1, sx * 0.55, 0, 0, -sx * 0.55, 1, -sz * 0.55, 0, 0, sz * 0.55, 1, 0, 0, 0, 0, 1);
    const y = e[13] + h;
    m.setPosition(0, 0, 0).premultiply(this.rock).setPosition(x, y, z);
  }

  private taken: number[][] = [];
  private dress() {
    if (!this.now) return;
    const { build, things, spare, green } = this.now.plan;
    const own = (p: Piece) => !!this.place && p.kind in this.info.town;
    const half = (p: Piece): [number, number] => {
      const s = p.s ?? 1;
      if (p.kind === "hedge") return Math.abs(Math.sin(p.ry ?? 0)) > 0.7 ? [0.8 * s, 2.1 * s] : [2.1 * s, 0.8 * s];
      const r = { round: 2.3, birch: 1.9, pine: 1.9, blossom: 2.3, bush: 0.8, table: 1.6, pump: 1.2, topiary: 0.8 }[p.kind] ?? (own(p) ? Math.max(this.info.town[p.kind][0], this.info.town[p.kind][1]) / 2 : 1);
      return [r * s, r * s];
    };
    const free = (p: Piece) => {
      const [w, d] = half(p);
      return !this.taken.some((b) => p.x + w + 0.5 > b[0] && p.x - w - 0.5 < b[2] && p.z + d + 0.5 > b[1] && p.z - d - 0.5 < b[3]);
    };
    const near = (l: Piece[]) => (this.taken.length ? l.filter(free) : l);
    const small = near(this.tables ? [...things, ...spare] : things);
    const leafy = near(green);
    this.crowds.things.set(small.filter((p) => !own(p)));
    this.crowds.green.set(leafy.filter((p) => !own(p)));
    // (Buildings first, so each keeps its own seed whatever stands on your plot.)
    const stirs = (p: Piece) => !!this.place?.stirs?.includes(p.kind);
    const mine = [...build, ...small.filter(own), ...leafy.filter(own)];
    this.crowds.town.set(mine.filter((p) => !stirs(p)));
    this.crowds.stirs.set(mine.filter(stirs));
  }
  /** Where the answers' upgrades stand (x0, z0, x1, z1): the hedges, beds and trees there go, and the tables with the third one. */
  clear(taken: number[][], tables: boolean) {
    if (tables === this.tables && taken.length === this.taken.length && taken.every((b, i) => b.every((v, k) => Math.abs(v - this.taken[i][k]) < 0.01))) return false;
    this.taken = taken;
    this.tables = tables;
    this.dress();
    return true;
  }

  /** Where people who belong to the town are. */
  goers(): Goer[] {
    const p = this.now?.plan;
    if (!p) return [];
    return [...p.walks, ...p.still];
  }

  private m = new Matrix4();
  private r = new Matrix4();
  private roll(i: number, x: number, y: number, z: number, ry: number, gone: number, steer: number) {
    this.crowds.cars.move(i, x, y, z, ry);
    const h = this.info.traffic[this.cars[i].kind];
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    h.at.forEach(([hx, hz], q) => {
      const m = this.m.makeRotationY(ry + (hx > 0 ? steer : 0) + (hz < 0 ? Math.PI : 0)).multiply(this.r.makeRotationZ((hz < 0 ? 1 : -1) * (gone / h.r)));
      m.setPosition(x + hx * c + hz * s, y + h.r, z - hx * s + hz * c);
      this.crowds.wheels.put(i * 4 + q, m);
    });
  }

  private t = 0;
  tick(t: number) {
    this.t = t;
    const p = this.runs?.plan;
    if (!p) return;
    this.go.forEach((g, i) => {
      const L = p.lanes[g.lane];
      const long = L.to - L.from;
      const gone = t * 5 + g.at * long;
      const k = ((gone % long) + long) % long;
      const x = L.dir > 0 ? L.from + k : L.to - k;
      // A slight drift in the lane, and the front wheels with it.
      const w = t * 0.35 + i * 2.1;
      const off = Math.sin(w) * 0.12;
      const turn = (Math.cos(w) * 0.12 * 0.35) / 5;
      const ry = (L.dir > 0 ? 0 : Math.PI) - turn;
      this.roll(g.i, x, 0.05, L.z + off, ry, gone, -Math.sin(w) * 0.06);
      this.pads.put(i, this.m.makeRotationY(ry).setPosition(x, 0.08, L.z + off));
    });
    const lit = this.dark ? this.carried : [];
    p.movers.forEach((q, i) => {
      q.at(t, this.m.identity());
      if (this.ride[i] >= 0) this.float(this.m, this.ride[i], t, this.crowds.own.big < 0.5 && !this.crowds.own.stay[i]);
      // (With reduced motion a gull would hang in front of your building for good.)
      const [x, y, z] = this.m.elements.slice(12, 15);
      if (this.frozen && y > 3 && z > 4 && z < 80 && Math.abs(x) < 40) this.m.scale(NIL);
      const l = lit.find((c) => c.from === i);
      if (l) this.gleam.move(l.i, V.copy(l.at).applyMatrix4(this.m));
      this.crowds.own.put(i, this.m);
    });
    const mv = this.crowds.moving;
    if (this.at.sails >= 0 && p.mill) {
      const ry = 0.35;
      this.m.makeRotationY(ry).multiply(this.r.makeRotationZ(-t * 0.35));
      this.m.setPosition(p.mill.x + Math.sin(ry) * 4.3, 7 + 12.4, p.mill.z + Math.cos(ry) * 4.3);
      mv.put(this.at.sails, this.m);
    }
    this.at.boats.forEach((q, i) => {
      const b = p.boats[i];
      const x = b.x + Math.sin(t * 0.05 + i * 2) * 9;
      this.m.makeRotationAxis(UP, b.ry + Math.sin(t * 0.21 + i) * 0.05).multiply(this.r.makeRotationX(Math.sin(t * 0.9 + i * 1.7) * 0.03));
      this.m.setPosition(x, this.runs!.level + 0.06 * Math.sin(t * 1.1 + i), b.z);
      this.float(this.m, p.movers.filter((_, k) => this.ride[k] >= 0).length + i, t, this.crowds.moving.big < 0.5);
      mv.put(q, this.m);
    });
    if (p.rails) {
      const from = -p.wide - 90;
      const long = p.wide * 2 + 260;
      const x = from + ((t * 13 + long * 0.42) % long);
      this.at.train.forEach((q, i) => mv.move(q, x - i * 13.1, p.rails!.h + 0.05, p.rails!.z, 0));
    }
  }

  // What stands far off keeps some of its own colour, and the air in front of it is bluer than the sky right behind it.
  frozen = false; // reduced motion: nothing goes anywhere
  private farHaze = new Color();
  private farAt = new Vector4();
  /** Before each picture: which copies are in sight, and how large they look. px: pixels for one unit, one unit away. */
  see(camera: Camera, px: number, dt = 0) {
    const thin = this.place ? this.place.farHaze : VILLAGE_HAZE;
    if (thin !== undefined) {
      const day = 1 - LIGHT.uNight.value;
      this.farHaze.copy(LUX.uHaze.value as Color).lerp(LIGHT.uMid.value, 0.5 * day).multiplyScalar(1 - 0.22 * day);
      const h = LUX.uHazeAt.value;
      this.farAt.set(h.x, h.y, h.z * thin, h.w * 0.5);
    }
    this.range?.see();
    if (!this.range && this.place?.rock) wearCrags(this.place.rock);
    for (const c of Object.values(this.crowds)) c.see(camera, px, dt);
  }

  /** One of everything the town is painted with (city.ts samples). */
  samples(): Object3D[] {
    return Object.values(this.crowds).flatMap((c) => c.samples());
  }

  /** What moves, for the shadow picture. */
  get movers(): Object3D[] {
    return [this.crowds.cars.root, this.crowds.moving.root, this.crowds.own.root, this.folk.root];
  }

  /** The river mirrors the town when you are near enough to see it. */
  mirror(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, w: number, h: number, scale: number, hide: Object3D[], k = 1) {
    this.gleam.points.visible = this.dark && this.gleams.length > 0;
    this.gleam.fit(h * scale, camera.fov, 2.6);
    this.water.reflect(r, scene, camera, w, h, scale, [...hide, this.hills, this.hulls.mesh, this.old.water.mesh], k);
    this.gleam.points.visible = false;
  }

  dispose() {
    for (const c of Object.values(this.crowds)) c.dispose();
    this.folk.dispose();
    this.grown();
    if (this.now) Land.drop(this.now);
    this.water.dispose();
    this.old.water.dispose();
    this.shore.dispose();
    this.hulls.dispose();
    this.gleam.dispose();
    this.smoke.dispose();
    this.pads.mesh.geometry.dispose();
    (this.pads.mesh.material as ShaderMaterial).dispose();
    this.pads.mesh.dispose();
    scrap(this.hills);
  }
}
/** The village's stream, and the same water between stone walls once the town is a city. */
const STREAM: Wet = { body: [0.05, 0.3, 0.33], shore: [0.2, 0.52, 0.46], calm: 0.05, foam: 0.35, murk: 1.5 };
const CANAL: Wet = { body: [0.04, 0.24, 0.32], shore: [0.14, 0.44, 0.44], calm: 0.07, foam: 0.4, murk: 1.0 };
/** What stands still, and so comes up or folds away. */
const STILL = ["town", "green", "things", "stirs"] as const;
/** Where something goes, in two moments: enough to tell that two of them do the same. */
const NIL = new Vector3();
const way = (m: TownPlan["movers"][number]) => [3, 17].map((t) => (m.at(t, W.identity()), W.elements.map((v) => Math.round(v * 5)).join(" "))).join("|");
const W = new Matrix4();
const V = new Vector3();
const MOVE = ["sails", "boat", "engine", "coach"];
const LONG: Record<string, number> = { hatch: 6, saloon: 7, jeep: 6.2, van: 7, lorry: 7.8, bus: 11.4, auto: 3.2, tram: 18 };
