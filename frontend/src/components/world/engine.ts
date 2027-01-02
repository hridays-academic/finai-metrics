// Skyline's one 3D world (phase 25; rebuilt in phase 27). Loaded only with
// the game and Home's scene (a dynamic import).
//
// - The canvas covers the page behind the panels; the camera frames the
//   building inside the page's stage box (a view offset), so the building
//   moves with the page while sky and ground stay one picture.
// - Drawn at the screen's own sharpness (up to 2x) with smooth edges. Three
//   qualities (lib/graphics.ts): High, Medium (1x, simpler shadows) and Low
//   (fewer pixels, no shadows). Auto starts from what the machine is and
//   follows its measured speed; it never changes during an effect.
// - Everything you can tap reacts with one small, physical animation. These
//   are decoration only: no points, counts or prizes, and taps never take
//   the keyboard focus (pointerdown is cancelled outside the panels).
// - Reduced motion: no drift, no effects; a result shows its end at once.
import { BufferAttribute, AdditiveBlending, BasicShadowMap, Box3, CanvasTexture, Color, Frustum, Group, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Raycaster, RingGeometry, Scene, Vector4, SRGBColorSpace, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector2, Vector3, WebGLRenderer, type Material, type Object3D } from "three";
import { getDaylight, onDaylight, type Daylight } from "../../lib/daylight";
import { getGraphics, onGraphics, tellQuality, type GraphicsPref, type Quality } from "../../lib/graphics";
import { skyLoad } from "../../lib/skyLoad";
import { SKY_SOUND } from "../../lib/skySound";
import { BUILDING_NAMES, LEVEL_MAX, LEVEL_MOVE, TIER_COLOURS, TIER_POINTS } from "../../lib/skyline";
import { MATS, S, piece, scrap, type Tap } from "./kit";
import { setTrade } from "./trade";
import { LIGHT, Materials, SPACE_DIP } from "./materials";
import { FIT, Mesher, PAT, WEAR } from "./mesher";
import { Post } from "./post";
import { Rest } from "./rest";
import type { Rider } from "./steady";
import { Keep } from "./keep";
import { Pace, isWeak, steps } from "./pace";
import { Glows, Pools, Sky } from "./sky";
import { CoinPile, pileSize, POUR } from "./coins";
import { BUILDING_LOW, buildingFor, makeBuilding, type Built } from "./buildings";
import { Upgrades, type Feature } from "./features";
import { Puffs, type P3 } from "./props";
import type { Goer } from "./folk";
import { lightAt, type HourLight } from "./hours";
import { heightOf, Heroes, ownKit } from "./heroes";
import { Land, fetchLand, type Ready } from "./land";
import { FRONT, NEAR_SIDE, groundAt, stroll } from "./plan";
import { HAZE, wearHour, worldHour } from "./light";
import { LAMPS, LUX, Lux, type Skin } from "./lux";
import { Cones } from "./mist";
import { flightTimes, getSeat, LIGHT_UP } from "../../lib/rise";
import { BACK, GROWN } from "./wave";
import { Birds } from "./birds";
import { Air } from "./air";
import { Isles, LANES, spotAt, type View } from "./isles";
import { Circuit, MIDDLE, Tiny, TINY } from "./tiny";
import { loadPlace, type Place } from "./places/place";
import { atOnce, wearGround } from "./ground";
import { Flight, ROLL, type Site } from "./flight";
import { earth, home } from "./globe";
import { Plane } from "./plane";
import { REAL, loadModel, loadSheet, type Baked } from "./real";
import { Rebuild, wallsOf } from "./rebuild";

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => 1 - (1 - clamp01(t)) ** 3;
const smooth = (t: number) => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const bounce = (t: number) => Math.sin(Math.PI * clamp01(t)) * (1 - clamp01(t)) * 2.2;
const DEG = Math.PI / 180;

export interface WorldOptions {
  reduced: boolean;
  onSlow?: () => void;
  /** The page's stage box: the building is framed inside it. */
  frame: () => DOMRect | null;
  /** What the day's company makes ("factory", "shop" or "tech"): its colours, goods and signs. */
  trade?: string;
  /** The sign says what the building is, from the start: no cloth and nothing to reveal (phase 33). */
  named?: boolean;
  /** Where the day happens (phase 36, world/places): none, or one that didn't arrive, is the green village. */
  place?: string;
  /** Just the world, nothing to tap. */
  quiet?: boolean;
  /** Home (phase 41): only the shed, a tree and the plane on a block of land, until `enter`. */
  tiny?: boolean;
  /** Where the building stands to begin with, so its model is fetched first. */
  level?: number;
}

export interface WorldState {
  level: number;
  features: (number | null)[];
  tiers: number[];
}

interface Anim {
  at: number; // milliseconds played so far
  ms: number;
  step: (t: number) => void;
  done: () => void;
}

export function webglAvailable(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

function softwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  return /swiftshader|llvmpipe|software|basic render/i.test(chipOf(gl));
}
function chipOf(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
  } catch {
    return "";
  }
}
const smallScreen = () => Math.min(window.innerWidth, window.innerHeight) < 600;

/** A device that should always look its best: an Apple chip, a real desktop card, a recent phone. */
function isStrong(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  let name = "";
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  } catch {
    // no name given: judged by the rest
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  return /apple/i.test(name) || ((nav.deviceMemory ?? 0) >= 8 && (nav.hardwareConcurrency ?? 0) >= 8 && !/intel|uhd|hd graphics/i.test(name));
}

/** Which way something is looking. */
const ahead = (q: Quaternion, out: Vector3) => out.set(0, 0, -1).applyQuaternion(q);

/** How far before the door question 1's upgrade begins, where that isn't the usual 0.4. */
const STEP: Record<number, number> = { 0: 1.4, 2: 1.5, 4: 1.1, 5: 1.8, 7: 1.4 };

/** Each building's radius, height and the camera's angle (degrees), so Low knows its distance before building. */
const SIZES: readonly (readonly [number, number, number])[] = [[11, 7.8, 8], [12, 11, 8], [14, 15.4, 7.5], [17, 21.1, 7], [21, 22.6, 9], [22, 54.4, 5.5], [38, 32, 12], [36, 97, 5], [44, 97, 8]];

/** How high the clouds are above a building this tall. */
/** An 85's clouds, as seen from its furthest point: x, y, z, size. None stands on its way. */
const WIDE_CLOUDS: [number, number, number, number][] = [
  [-8, 14, -70, 0.55], [46, 20, -110, 0.7], [-62, 24, -130, 0.8], [104, 12, -150, 0.9], [-128, 16, -160, 1], [14, 40, -170, 0.8], [-30, 34, -230, 0.9], [84, 46, -240, 1.1],
  [-104, 52, -250, 1.1], [168, 34, -260, 1.3], [-190, 38, -280, 1.4], [30, 66, -320, 1.2], [-60, 78, -360, 1.4], [120, 80, -390, 1.5],
  [-112, -10, 60, 0.6], [118, -14, 74, 0.6], [6, -26, 96, 0.6], [-14, -34, 150, 0.55],
];
const cloudsOver = (height: number) => Math.max(74, height * 0.9 + 48);
/** The Earth's size, as seen from above the clouds. */
const GLOBE = 2200;
/** How long one picture takes to melt into the other in a 100 (seconds). */
const UP = new Vector3(0, 1, 0);

/** The red ball on your grass: round from every side, a little darker underneath. */
function rubberBall() {
  const g = new SphereGeometry(0.62, 40, 26);
  const n = g.getAttribute("normal");
  const red = new Color(0xe23a34);
  const col = new Float32Array(n.count * 4);
  const mat = new Float32Array(n.count * 4);
  for (let i = 0; i < n.count; i++) {
    col.set([red.r, red.g, red.b, 0.5 + 0.5 * Math.min(1, n.getY(i) + 1)], i * 4);
    mat.set([33.5 / 64, 0.3, 0, 0], i * 4); // (the clean picture, a dull shine)
  }
  g.setAttribute("color", new BufferAttribute(col, 4));
  g.setAttribute("_mat", new BufferAttribute(mat, 4));
  return g;
}

/** One of the day's upgrades, moving to its place beside a new building. */
interface Moved {
  q: number;
  g: Object3D;
  at: Vector3;
  s: number;
  to: Vector3;
  s2: number;
}
/** What is above zero of a number, with a round corner this wide instead of a sharp one. */
const soft = (d: number, w: number) => (d <= -w ? 0 : d >= w ? d : (d + w) ** 2 / (4 * w));
/** Up softly, held, and down again: from 0 at the start to 0 at `long`. */
const bump = (t: number, long: number) => (t <= 0 || t >= long ? 0 : smooth(span(t, 0, Math.min(1.1, long * 0.4))) * (1 - smooth(span(t, long - Math.min(1.5, long * 0.45), long))));

export class WorldEngine {
  canvas: HTMLCanvasElement;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(34, 1, 1.5, 2400);
  private mats: Materials;
  private sky: Sky;
  private glows = new Glows();
  private readonly pools = new Pools();
  private readonly cones = new Cones([], 60);
  private lux: Lux;
  private land!: Land;
  private heroes: Heroes;
  /** The world can be shown from here on: its town has arrived. */
  readonly ready: Promise<void>;
  /** Home: the town has arrived too, though it isn't seen yet. */
  readonly whole: Promise<void>;
  isWhole = false;
  private tiny: Tiny | null = null;
  private circuit: Circuit | null = null;
  private isles: Isles | null = null;
  private entering = false;
  private shown: () => void = () => undefined;
  private wanted: () => void = () => undefined;
  private spin = 0;
  private post: Post | null = null;
  private quality: Quality = "high";
  private density = 1; // canvas pixels per CSS pixel
  private fine = 1; // the moving picture's pixels per CSS pixel: at most the canvas's

  private townType = -1;
  private stage = new Group();
  private built: Built | null = null;
  private trim: Group | null = null;
  private featureRoot = new Group();
  private made: { q: number; f: Feature; tier: number }[] = [];
  private upgrades: Upgrades;
  private coins: CoinPile;
  private deck = new Group(); // the clouds an 85 and a 100 fly through
  private high = new Group(); // a 100's
  private wide = new Group(); // an 85's
  private veil: HTMLDivElement; // a 100: white for a moment, going through the clouds
  private starRow = new Group();
  private stars = 0;
  private ball: Mesh;
  private ballV = new Vector2();

  private level = 0;
  private features: (number | null)[] = [null, null, null, null, null];
  private cloth: Group | null = null;
  private plate: Mesh | null = null;
  private revealed: string | null = null;

  private anims: Anim[] = [];
  private hurry = false; // a tap skipped the rest of this result
  private raf = 0;
  private lastDraw = 0;
  private lastTick = 0;
  private clock = 0; // the world's own time: it can stop
  private timeScale = 1;
  private shadowDirty = true;
  private reduced: boolean;
  private opts: WorldOptions;
  private night = 0;
  private disposed = false;
  private offs: (() => void)[] = [];

  // The camera.
  private yaw = 0;
  private tilt = new Vector2();
  private dist = 60;
  private view = { pull: 1, rise: 0, turn: 0, pan: 0, lift: 0, heap: 0 };
  private skyUp = 14;
  private hf = 1;

  private ray = new Raycaster();
  private drag: { x: number; y: number; yaw: number; moved: boolean; coins: boolean } | null = null;
  /** No graphics card at all: thinner models and the kept picture (keep.ts). Never on an ordinary computer. */
  private bare = false;
  /** A weak phone (pace.ts), or no graphics card: the lighter models, and the town first in its smallest size. */
  private light = false;
  private pace!: Pace;
  private newStep = false; // the pace changed: applied at the next quiet moment
  private inEffect = 0;
  private builtAt = 0;

  constructor(host: HTMLElement, opts: WorldOptions) {
    this.opts = opts;
    setTrade(opts.trade);
    this.reduced = opts.reduced;
    this.renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV; // (asking makes the page wait for each one)
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = true;
    this.canvas = this.renderer.domElement;
    this.canvas.className = "world-canvas";
    host.appendChild(this.canvas);
    const gl = this.renderer.getContext();
    const pref = getGraphics();
    this.bare = softwareGl(gl);
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    this.light = this.bare || (pref !== "high" && isWeak({ small: smallScreen(), touch: nav.maxTouchPoints > 0, memory: nav.deviceMemory, chip: chipOf(gl), saves: nav.connection?.saveData }));
    this.early = !this.light && smallScreen() && (nav.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches);
    this.choose(pref);
    this.quality = this.pace.step.quality;
    const low = this.quality === "low";
    this.renderer.shadowMap.enabled = !low;
    this.renderer.shadowMap.type = BasicShadowMap; // (the reading of it is our own, lux.ts)
    this.renderer.shadowMap.autoUpdate = false;

    // The sky and its clouds keep their own way of being drawn; everything else wears the studio's.
    WEAR.lux = false;
    this.mats = new Materials(this.detail());
    MATS.current = this.mats;
    FIT.on = false; // clouds are few and their round edges are what makes them clouds
    this.sky = new Sky(this.mats);
    const kinds = this.sky.clouds;
    const stand = (group: Group, at: [number, number, number, number][], kind: (i: number) => number, turned: (i: number) => number) =>
      at.forEach(([x, y, z, k], i) => {
        const c = kinds[kind(i) % kinds.length].clone(true);
        c.position.set(x, y, z);
        c.rotation.y = turned(i);
        c.scale.setScalar(k);
        c.visible = true;
        group.add(c);
      });
    // The clouds a 100 goes through: some close beside the way up, a field of them to the horizon. The way itself is clear.
    stand(this.high, [[-30, -7, 14, 0.55], [31, -3, 0, 0.6], [-46, 2, -36, 0.9], [44, -6, -48, 0.9], [-62, -4, -84, 1.1], [60, -5, -92, 1.2], [-96, -6, -130, 1.5], [104, -4, -136, 1.5], [-84, -8, -190, 1.8], [150, -8, -205, 2.1], [-190, -8, -220, 2.2], [92, -10, -270, 2.4], [-120, -12, -330, 2.6]], (i) => i, (i) => i * 1.3);
    // An 85's: some it passes on the way, and at its furthest point a field of them below, close together as far as you see.
    const wild = (i: number) => [0.1, -0.5, 0.7, 3.0, -0.2, 2.5, 0.4][i % 7] + i * 0.05;
    stand(this.wide, WIDE_CLOUDS, (i) => i * 4 + 1, wild);
    this.deck.add(this.high, this.wide);
    this.deck.visible = false;
    WEAR.lux = true;
    this.lux = new Lux(this.renderer, this.sky.key, this.shadowPx(), this.quality);
    this.resting = new Rest(this.lux);
    this.mats.wear(this.lux);
    this.heroes = new Heroes(this.lux);
    this.heroes.lean = this.light;
    this.heroes.early = this.early;
    this.upgrades = new Upgrades(this.lux, ownKit(this.opts.place));
    this.upgrades.lean = this.light;

    this.aimLow(0);
    {
      const gold = this.lux.material("solid", null, { moves: true });
      this.coins = new CoinPile(this.bare, { gold, heap: gold }, { sun: LUX.uSunDir, time: LUX.uTime, night: LIGHT.uNight });
    }
    this.scene.add(this.sky.root, this.stage, this.coins.root, this.starRow, this.featureRoot, this.deck, this.glows.points, this.pools.mesh, this.cones.mesh);

    this.ball = new Mesh(rubberBall(), this.mats.hero);
    this.ball.visible = !opts.quiet;
    this.ball.castShadow = true;
    this.scene.add(this.ball);

    this.veil = document.createElement("div");
    this.veil.className = "world-veil";
    host.appendChild(this.veil);

    this.rebuild = new Rebuild(this.mats);
    this.scene.add(this.rebuild.root, this.rebuild.standIns);
    if (!opts.quiet) {
      this.globe = earth(GLOBE);
      this.globe.visible = false;
      this.scene.add(this.globe);
    }

    this.thrift.k = this.bare ? 0.6 : 1;
    this.applyQuality();
    this.offs.push(onDaylight((d) => this.applyDaylight(d)));
    this.offs.push(
      onGraphics((v) => {
        this.choose(v);
        this.takeStep();
      })
    );
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      window.addEventListener(k, f, o);
      this.offs.push(() => window.removeEventListener(k, f, o));
    };
    on("resize", () => this.resize());
    on("scroll", () => this.kick(), { capture: true, passive: true });
    if (!opts.quiet) {
      on("pointerdown", this.onDown, { capture: true });
      on("pointermove", this.onMove, { passive: true });
      on("pointerup", this.onUp);
      on("pointercancel", () => (this.drag = null));
    }
    // A phone short of memory takes the graphics back: still pictures at once, and 3D again at the next chance.
    const lost = () => !this.disposed && this.opts.onSlow?.();
    this.canvas.addEventListener("webglcontextlost", lost);
    this.offs.push(() => this.canvas.removeEventListener("webglcontextlost", lost));
    document.addEventListener("visibilitychange", this.onVisible);
    this.offs.push(() => document.removeEventListener("visibilitychange", this.onVisible));
    const shown = new Promise<void>((ok) => (this.shown = ok));
    this.whole = this.settleIn();
    this.ready = opts.tiny ? Promise.race([shown, this.whole]) : this.whole;
    if (opts.tiny) this.whole.catch(() => undefined);
  }

  /** The town's models arrive, then the world stands. The close-up ones follow while nothing is moving. */
  private async settleIn() {
    // The day's place comes with its own things instead of the village's; if they can't be fetched, it's the village.
    let place = await loadPlace(this.opts.place);
    this.heroes.dress(place?.id); // (some have buildings of their own)
    if (this.opts.tiny) {
      const wanted = new Promise<void>((ok) => (this.wanted = ok));
      await this.settleTiny(place);
      if (this.disposed) return;
      this.shown();
      await wanted;
      if (this.disposed) return;
    }
    const [parcels] = await Promise.all([fetchLand(this.lux, place, this.light, (this.light && !this.bare) || this.early).catch(() => ((place = null), fetchLand(this.lux))), skyLoad.wait("models", this.heroes.load(buildingFor(this.opts.level ?? 0)))]);
    if (this.disposed) return;
    if (!this.tiny || place !== this.where) this.wearPlace(place);
    this.land = new Land(this.lux, parcels, { people: 190, place });
    this.land.frozen = this.reduced;
    this.land.plain = this.light;
    this.scene.add(this.land.root, this.land.shade);
    if (this.tiny) this.land.root.visible = this.land.shade.visible = false;
    if (this.tiny) await this.layTown();
    if (this.disposed) return;
    this.stand({ level: this.opts.level ?? 0, features: [], tiers: [] });
    if (this.tiny) this.land.root.visible = this.land.shade.visible = false;
    await this.prime();
    if (this.disposed) return;
    this.isWhole = true;
    if (!this.tiny) this.begin();
    if (!this.opts.quiet && !this.plane) void this.board().catch(() => undefined); // (no plane: the camera still flies)
    if (!this.opts.quiet) void this.upgrades.load().then(() => this.shelve(), () => undefined);
    const came = () => (this.cold = [...(this.cold ?? this.effects()), ...this.land.samples()]);
    if (this.early) void this.sharpen().then(() => this.land.closer(this.calm, came, 1, true)).then(() => this.sharpen()).then(() => (this.disposed ? undefined : this.land.closer(this.calm, came, 0, true)));
    else if (!this.bare) window.setTimeout(() => void this.land.closer(this.calm, came, this.light ? 1 : 0), this.light ? 0 : 300);
  }

  /** A phone that isn't a weak one: Play comes with the light models, and the full ones take their places one by one while nothing moves (31 Dec). */
  private early = false;
  private sharpening: Promise<void> | null = null;
  private wants = new Set<number>();
  private sharpen(): Promise<void> {
    return (this.sharpening ??= this.sharper().finally(() => (this.sharpening = null)));
  }
  private async sharper() {
    const failed = new Set<number>();
    if (!(await this.calm())) return;
    this.heroes.forget(new Set([this.builtType, ...this.wants]));
    for (;;) {
      // Yours first, then those the next answer could lead to.
      const type = [this.builtType, ...this.stock.keys()].find((t) => !failed.has(t) && !this.heroes.isFine(t));
      if (type === undefined) return;
      if (!(await this.heroes.finer(type, this.calm))) failed.add(type);
      if (failed.has(type)) continue;
      if (!(await this.calm())) return;
      const s = this.stock.get(type);
      if (!s && this.builtType !== type) continue;
      const b = this.heroes.make(type);
      if (!b) return;
      // Out of sight first, drawn once, so the change itself costs nothing.
      b.group.visible = false;
      this.scene.add(b.group);
      this.cold = [...(this.cold ?? this.effects()), ...this.rebuild.prepare(b), b.group];
      this.kick();
      for (let i = 0; i < 60 && !this.settled; i++) if (!(await this.calm())) return;
      if (this.builtType === type) {
        this.stock.set(type, { ...this.stock.get(type), b });
        this.fresh = true;
        this.place(this.level);
      } else if (this.stock.has(type)) {
        // (The same entry: its town may still be on the way.)
        const was = this.stock.get(type)!;
        was.b.group.removeFromParent();
        scrap(was.b.group);
        was.b = b;
      } else {
        b.group.removeFromParent();
        scrap(b.group);
      }
    }
  }
  private begin() {
    this.lastTick = 0;
    if (document.hidden || this.asleep) return;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.frame);
  }

  // ---------- Home: a block of land in the sky (phase 41) ----------

  /** The shed, a tree, the plane and what they stand on: all that Home waits for. */
  private async settleTiny(place: Place | null) {
    wearGround(place?.ground);
    const [, , plane] = await Promise.all([loadSheet("/models/sheet.png"), skyLoad.wait("models", this.heroes.load(0)), this.board(true).catch(() => undefined), skyLoad.wait("models", Tiny.load(this.lux, place).then((t) => (this.tiny = t)))]);
    void plane;
    if (this.disposed) return;
    this.lux.detail();
    this.wearPlace(place);
    this.scene.add(this.tiny!.root);
    this.ball.visible = false;
    const b = this.heroes.make(0) ?? makeBuilding(0);
    this.built = b;
    this.builtType = 0;
    this.stage.add(b.group);
    this.pour(b);
    this.cover(b);
    this.mend();
    this.openSky(0);
    this.circuit = new Circuit();
    this.circuit.lanes = () => {
      if (!this.isles?.here || !this.tiny || this.entering) return null;
      const view = this.page();
      return { at: (view.h > view.w ? LANES.tall : LANES.wide).map((l) => spotAt(l, view, new Vector3())), turned: this.yaw };
    };
    if (this.plane) this.scene.add(this.plane.root);
    this.parkPlane();
    this.resize();
    this.lights();
    this.lux.stillOld = true;
    this.stale = 2;
    this.isles = new Isles(this.sky, this.mats, place);
    this.scene.add(this.isles.root);
    await this.prime();
    if (this.disposed) return;
    this.begin();
    void this.fillSky(place).catch(() => undefined);
  }
  /** The small islands behind the block: nobody waits for them, and on a line that saves data they stay away. */
  private async fillSky(place: Place | null) {
    const isles = this.isles;
    if (!isles || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const all = await isles.load(this.lux, place);
    if (this.disposed || this.isles !== isles) return scrap(all);
    for (const o of all.children) o.visible = true;
    await this.program(all);
    if (this.disposed || this.isles !== isles) return scrap(all);
    // (Drawn one at a time first, so the block never stops turning.)
    for (const o of all.children) {
      this.once(o);
      await this.drawn();
      if (this.disposed || this.isles !== isles) return;
    }
    isles.come(all, this.reduced);
    this.kick();
  }
  private page(): View {
    const box = this.opts.frame() ?? new DOMRect(0, 0, this.vw, this.vh);
    return { camera: this.camera, box, w: this.vw, h: this.vh, dist: this.framedWas?.dist ?? this.dist, az: this.baseAz() };
  }
  /** How much of the usual sky there is: around the block it is clear, and blue below as well. */
  private openSky(k: number) {
    LIGHT.uLift.value = 0.5 * (1 - k);
    this.sky.clouds.forEach((c, i) => {
      const full = (c.userData.full ??= c.scale.x) as number;
      c.visible = k > 0 && i < this.sky.few;
      c.scale.setScalar(full * Math.max(0.001, k));
    });
  }
  /** What only lies over the town, and is drawn its own way: it comes once the ground is there. */
  private dressing(on: boolean) {
    const { land } = this;
    for (const o of [land.pads.mesh, land.hulls.mesh, land.smoke.points, land.folk.root, this.pools.mesh, this.cones.mesh]) o.visible = on;
  }
  /** Play is likely: the town may come now, while nobody waits for it. */
  prepare() {
    this.wanted();
  }
  /** Works the first town out a step a picture, so the block never stops turning. */
  private async layTown() {
    const b = this.heroes.make(0) ?? makeBuilding(0);
    const g = this.land.make(this.townSize(0, b));
    for (;;) {
      const r = g.next();
      if (r.done) {
        this.stock.set(0, { b, town: r.value });
        return;
      }
      await this.drawn();
      if (this.disposed) return;
    }
  }
  /** Another page has the world now. */
  adopt(o: Partial<WorldOptions>) {
    Object.assign(this.opts, o);
    this.kick();
  }
  /** Play: the town rolls out from under the block while the camera comes in, in one move. `still`: it is simply there. */
  async enter(still = false): Promise<void> {
    this.prepare();
    await this.whole;
    const tiny = this.tiny;
    if (!tiny || this.entering || this.disposed) return;
    this.entering = true;
    this.inEffect++;
    this.drag = null;
    document.documentElement.style.cursor = "";
    this.land.root.visible = this.land.shade.visible = true;
    this.resize();
    this.lights();
    this.lux.stillOld = this.farOld = true;
    this.stale = Math.max(1, this.stale);
    if (this.circuit) this.circuit.last = true;
    const turn = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
    const full = this.ball.scale.x;
    this.ball.visible = !this.opts.quiet;
    await this.run(still ? 0 : 1000 + 300 * (Math.abs(turn) / Math.PI), (t) => {
      const e = smooth(t);
      this.framed = e;
      this.yaw = turn * (1 - e);
      LUX.uGrow.value = t >= 1 ? 1e6 : 2 * 1300 ** t;
      this.openSky(e);
      this.dressing(t > 0.55);
      this.ball.scale.setScalar(Math.max(0.001, full * smooth(span(t, 0.3, 0.7))));
      tiny.leave(smooth(span(t, 0.05, 0.4)));
      this.isles?.leave(smooth(span(t, 0, 0.5)));
    });
    this.framedWas = null;
    this.framed = 1;
    this.yaw = 0;
    this.tiny = null;
    tiny.dispose();
    this.isles?.dispose();
    this.isles = null;
    this.entering = false;
    this.inEffect--;
    this.builtAt = performance.now();
    this.shadowDirty = this.lux.stillOld = true;
    this.stale = Math.max(1, this.stale);
    this.lights();
    this.begin();
  }
  private drawTiny() {
    const { lux } = this;
    this.plane?.look(!this.bare);
    if (this.renderer.shadowMap.enabled) {
      this.aimSun();
      if (lux.stillOld) {
        lux.casters = [];
        for (const g of [this.stage, this.tiny!.root]) g.traverseVisible((o) => o.castShadow && lux.casters.push(o));
      }
      lux.shadows(this.scene, this.plane ? [this.plane.root] : [], true);
    }
    if (this.stale > 0) {
      this.stale--;
      lux.reflect(this.scene, new Vector3(0, 6, 22), [this.glows.points]);
    }
    this.paint();
  }

  /** Its sky, and what it leaves on things and in the air. */
  private where: Place | null = null;
  private wearPlace(p: Place | null) {
    this.where = p;
    this.sky.wear(p?.sky);
    this.reach = p?.sky?.haze ?? 1;
    const lay = (to: Vector4, c?: number, much = 0) => {
      const k = new Color(c ?? 0xffffff);
      to.set(k.r, k.g, k.b, c === undefined ? 0 : much);
    };
    lay(LUX.uTop.value, p?.top?.colour, p?.top?.much);
    lay(LUX.uFoot.value, p?.foot?.colour, p?.foot?.high);
    if (p?.air && !this.reduced && !this.bare) {
      this.air = new Air(p.air);
      this.scene.add(this.air.points);
      this.dots(this.fine);
    }
  }
  private air: Air | null = null;
  private reach = 1;
  /**
   * Every program the first pictures need, asked for at once and made side by
   * side, away from the page (phase 36). Drawing first made each of them while
   * the page stood still: on a first visit that was over five seconds, and
   * eight more of stops up to a second long.
   */
  private async prime() {
    const r = this.renderer;
    if (this.bare) return;
    const behind = !!this.tiny && !!this.land;
    const cards = (list: Material[]) => {
      const g = new Group();
      for (const m of list) g.add(new Mesh(this.card, m));
      return g;
    };
    const inside = [...(this.post?.inks() ?? []), ...this.resting.inks(), ...this.lux.inks()];
    r.setRenderTarget(this.post?.target ?? null);
    const near = (this.land as Land | undefined)?.samples() ?? []; // (the close-up kinds that come later wear these)
    const asked: Promise<unknown>[] = [r.compileAsync(cards(inside), this.camera)];
    r.setRenderTarget(null);
    for (const o of [this.scene, ...near]) asked.push(this.program(o));
    if (this.post) asked.push(r.compileAsync(cards(this.post.pageInks()), this.camera));
    for (const a of asked) void skyLoad.wait("programs", a).catch(() => undefined);
    // (Never for ever: a device that can't say when a program is ready still starts.)
    await Promise.race([Promise.allSettled(asked), new Promise((ok) => window.setTimeout(ok, 15000))]);
    // The card finishes a program the first time something is drawn with it: a few a picture, still behind the still picture.
    const seen = new Set<string>();
    const first: Object3D[] = near.filter((o) => o.parent);
    this.scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.geometry || !m.material) return;
      const i = o as InstancedMesh;
      const key = `${(m.material as Material).uuid} ${i.isInstancedMesh ? `i${!!i.instanceColor}` : ""} ${Object.keys(m.geometry.attributes)}`;
      if (!seen.has(key)) first.push(o);
      seen.add(key);
    });
    // (More at a time while it goes quickly: a computer that has seen the game before is through in a moment.)
    for (let i = 0, n = 1; i < first.length; ) {
      if (this.disposed) return;
      const from = performance.now();
      for (const o of first.slice(i, i + n)) this.once(o);
      i += n;
      skyLoad.say("pictures", (0.7 * i) / first.length);
      await this.drawn();
      // (Behind Home's block a few at a time, for it is turning meanwhile.)
      n = performance.now() - from < (behind ? 9 : 40) ? n * 2 : 1;
    }
    if (behind) {
      // One whole picture of the town, drawn over by the block's own before anybody sees it.
      this.land.root.visible = this.land.shade.visible = this.entering = true;
      this.draw();
      this.entering = this.land.root.visible = this.land.shade.visible = false;
      this.lux.stillOld = this.farOld = true;
      this.draw();
      return;
    }
    // Then a whole picture, and a few more while the light and the first kept picture are made.
    for (let i = 0; i < 4 && !this.disposed; i++) {
      this.quiet = i > 1;
      this.placeCamera();
      this.draw();
      skyLoad.say("pictures", 0.7 + 0.1 * i);
      await this.drawn();
    }
  }
  /** The card works through a queue of its own: this waits, away from the page, until it has really done what it was given. */
  private async drawn() {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const from = performance.now();
    do await new Promise((ok) => (document.hidden ? window.setTimeout(ok, 8) : requestAnimationFrame(ok)));
    while (done && gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost() && performance.now() - from < 2000);
    gl.deleteSync(done);
  }
  /** The programs one thing needs, made away from the page. */
  private program(o: Object3D): Promise<unknown> {
    const r = this.renderer;
    const was = r.getRenderTarget();
    r.setRenderTarget(this.post?.target ?? null);
    const made = r.compileAsync(o, this.camera, this.scene);
    r.setRenderTarget(was);
    return Promise.all([made, r.shadowMap.enabled ? this.lux.askShade(o) : null]);
  }
  private card = new PlaneGeometry(2, 2);
  /** The upgrades wait out of sight, each drawn once before it is needed. */
  private shelf = new Group();
  private shelve() {
    const all = this.upgrades.samples();
    if (!all || this.disposed) return;
    this.shelf.clear();
    this.shelf.add(all);
    this.shelf.visible = false;
    this.scene.add(this.shelf);
    this.cold = [...(this.cold ?? this.effects()), ...all.children];
    this.kick();
  }
  /** A quiet picture, for work that would be felt in a busy one. */
  private calm = async (): Promise<boolean> => {
    do await new Promise((r) => window.setTimeout(r, 60));
    while (!this.disposed && (this.inEffect > 0 || this.anims.length > 0 || !!this.town || document.hidden));
    return !this.disposed;
  };

  // ---------- Quality ----------

  private detail() {
    return this.quality === "high" ? "fine" : this.quality === "medium" ? "plain" : "low";
  }

  /** A weak phone, or any phone on a slow line: it waited long enough, so the loading scene opens at once, without its show. */
  get isLight(): boolean {
    return this.light || (this.early && performance.now() - this.made0 > 8000);
  }
  private made0 = performance.now();
  get qualityNow(): Quality {
    return this.quality;
  }

  private device() {
    return { light: this.light, small: smallScreen(), dpr: window.devicePixelRatio || 1, strong: isStrong(this.renderer.getContext()), bare: this.bare };
  }
  /** Which steps this device may use: all of them (Auto), or only High's or Low's (Settings). */
  private choose(pref: GraphicsPref) {
    const all = steps({ ...this.device(), ...(pref === "high" ? { strong: true } : {}) });
    const low = pref === "low" ? steps({ ...this.device(), strong: false }).filter((x) => x.quality === "low") : [];
    this.pace = new Pace(low.length ? low : all);
    this.newStep = false;
  }
  /** Draws at the pace's step from now on. */
  private takeStep() {
    this.newStep = false;
    if (this.pace.step.quality === this.quality && (this.post || this.quality === "low")) return this.resize();
    this.quality = this.pace.step.quality;
    this.applyQuality();
  }

  setQuality(q: Quality) {
    this.pace = new Pace(steps({ ...this.device(), strong: false }).filter((x) => x.quality === q));
    this.takeStep();
  }

  /** Tells the shape builder how big things will be on screen beside a building of this type. */
  private aimLow(type: number) {
    FIT.on = true;
    FIT.coarse = this.bare;
    FIT.eye = null;
    const [radius, high, pitch] = SIZES[type];
    const h = this.vh;
    const portrait = h > this.vw;
    const tan = Math.tan(((portrait ? 40 : 32) * DEG) / 2);
    const r = this.opts.frame();
    const box = r && r.width > 40 && r.height > 40 ? r : { width: this.vw, height: h * 0.62 };
    FIT.far = this.fit(radius, high, box, tan, h);
    // (On good machines, with something in hand for when the camera comes closer.)
    const density = FIT.coarse ? (this.vw < 700 ? 0.8 : 0.5) : 2;
    FIT.k = (h * density) / 2 / tan;
    const az = (portrait ? 24 : 28) * DEG * (radius > 30 ? 0.62 : 1);
    const beta = (pitch + (portrait ? 1.5 : 0)) * DEG;
    FIT.eye = new Vector3(Math.sin(az) * Math.cos(beta) * FIT.far, high * 0.46 + Math.sin(beta) * FIT.far, Math.cos(az) * Math.cos(beta) * FIT.far);
  }

  private applyQuality() {
    const q = this.quality;
    this.mats.setDetail(this.detail());
    this.renderer.shadowMap.enabled = q !== "low";
    this.lux.setLevel(q, this.shadowPx());
    this.lit = "";
    this.scene.traverse((o) => {
      if (o.userData.studs) o.visible = q !== "low";
    });
    this.coins.thin = q === "low";
    this.post?.dispose();
    this.post = null;
    LIGHT.uPost.value = q === "low" ? 0 : 1;
    tellQuality(q);
    this.resize();
    if (this.built) this.lights();
  }

  private shadowPx() {
    return this.quality === "high" ? 2048 : this.quality === "medium" ? 1024 : 0;
  }

  private watch(now: number) {
    // The first seconds include loading; judge after that. (A step waiting for a quiet moment is judged once it is taken.)
    this.bornAt ||= now;
    if (this.newStep || now - this.bornAt < 5000 || now - this.builtAt < 700) return this.pace.forget();
    this.newStep = this.quality === "high" && this.resting.still >= 2 ? this.pace.rested(now) : this.pace.drew(now);
    // Fewer or more pixels for moving pictures: at once, nobody sees it. Another quality waits for a quiet moment.
    if (this.newStep && this.pace.step.quality === "high" && this.quality === "high") this.refine();
    if (this.pace.spent) this.opts.onSlow?.();
  }

  private bornAt = 0;
  private refine() {
    this.newStep = false;
    if (this.photo) return;
    this.fine = this.pace.step.density;
    this.post?.size(Math.ceil(this.vw * this.fine), Math.ceil(this.vh * this.fine), this.fine, { w: this.canvas.width, h: this.canvas.height });
    this.dots(this.fine);
  }

  /** What this device was given, in one line (Test tools). */
  report(): string {
    const c = this.canvas;
    const dpr = window.devicePixelRatio || 1;
    const sizes = this.land ? this.land.drawn() : [0, 0, 0];
    const hz = Math.round(1000 / this.pace.last);
    return `${this.bare ? "No graphics card, " : this.light ? "Light, " : this.early ? "Phone, " : ""}${this.quality} ${this.pace.at + 1} of ${this.pace.list.length} · drawn ${c.width}x${c.height}, moving ${Math.round(this.vw * this.fine)}x${Math.round(this.vh * this.fine)}, screen ${Math.round(window.innerWidth * dpr)}x${Math.round(window.innerHeight * dpr)} · near ${sizes[0]}, middle ${sizes[1]}, far ${sizes[2]} · light picture ${this.heroes.lightSize(this.builtType)}, shadows ${this.shadowPx()} · ${hz} a second · change: ${this.pace.why}`;
  }

  // ---------- Size and framing ----------

  /** While the share picture is taken, the world is drawn for its size instead of the window's. */
  private photo: { w: number; h: number; density: number; box: DOMRect } | null = null;
  private get vw() {
    return this.photo?.w ?? window.innerWidth;
  }
  private get vh() {
    return this.photo?.h ?? window.innerHeight;
  }

  resize() {
    const w = this.vw;
    const h = this.vh;
    // On High the page always has its own fineness: what changes with the pace is how finely the world is drawn while it moves (rest.ts).
    this.fine = this.photo?.density ?? this.pace.step.density;
    if (this.tiny && !this.entering && this.quality === "high") this.fine = Math.max(this.fine, Math.min(2, window.devicePixelRatio || 1)); // (so little is drawn that it can always be sharp)
    this.density = this.photo || this.quality !== "high" ? this.fine : Math.max(this.fine, Math.min(2, window.devicePixelRatio || 1));
    const pw = Math.ceil(w * this.density);
    const ph = Math.ceil(h * this.density);
    this.renderer.setSize(pw, ph, false);
    if (this.quality !== "low") {
      const fw = Math.ceil(w * this.fine);
      const fh = Math.ceil(h * this.fine);
      this.post ??= new Post(fw, fh, 4, true, this.quality === "high", true);
      this.post.size(fw, fh, this.fine, this.quality === "high" && !this.photo ? { w: pw, h: ph } : null);
    }
    this.camera.fov = h > w ? 40 : 32;
    this.camera.aspect = w / h;
    this.placeCamera();
    this.applyDaylight(getDaylight());
    this.dots(this.fine);
  }
  /** Lights and stars are drawn as dots: how large, in a picture this fine. */
  private dots(k: number) {
    this.glows.fit(Math.ceil(this.vh * k), this.camera.fov, this.quality === "high" ? 0.32 : 0.7);
    this.sky.fit(this.camera.fov, k, this.vh > this.vw);
    const one = (0.5 * this.vh * k) / Math.tan((this.camera.fov * DEG) / 2);
    this.air?.fit(one);
    this.land?.smoke.fit(one);
    this.coins.fit((0.125 * this.vh * k) / Math.tan((this.camera.fov * DEG) / 2));
  }

  private framing() {
    const w = this.vw;
    const h = this.vh;
    const r = this.photo?.box ?? this.opts.frame();
    const want = r && r.width > 40 && r.height > 40 ? r : new DOMRect(0, h * 0.12, w, h * 0.62);
    // When the box moves (a panel steps aside, the keyboard opens), the view follows smoothly.
    const box = this.eased(want);
    const b = this.built;
    const tan = Math.tan((this.camera.fov * DEG) / 2);
    const radius = b?.radius ?? 12;
    const high = b?.height ?? 10;
    this.dist = this.fit(radius, high, box, tan, h);
    this.aside = this.withPile(box, tan, h);
    if (this.tiny && !this.entering) {
      this.framedWas = { dist: this.fit(TINY.radius * (h > this.vw ? 1.16 : 1), TINY.height, box, tan, h), pitch: TINY.pitch, height: 5, radius: TINY.radius, x: 0, y: 0 };
      this.framed = 0;
    }
    return { cx: box.left + box.width / 2, cy: box.top + box.height / 2, w, h };
  }

  /** Fit the width and the height, whichever needs more room. */
  private fit(radius: number, high: number, box: { width: number; height: number }, tan: number, h: number) {
    const dW = (radius * 2 * h) / (2 * tan * box.width * (h > this.vw ? 1.12 : 0.9)); // (a phone is narrow: the yard's edges may go, not the building's)
    const dH = ((high * 1.06 + radius * 0.22) * h) / (2 * tan * box.height * 0.94);
    return Math.max(dW, dH, 22);
  }

  /** How far the view steps aside and back (in widths of nothing: units, and times the distance) so the whole pile is in it. */
  private aside = { x: 0, y: 0, far: 1 };
  /** The score whose pile the view makes room for: a pour's result, before it is poured. */
  private pileAim = 0;
  private heapAt = { x: 0, y: 0 };
  private withPile(box: { width: number; height: number }, tan: number, h: number) {
    const b = this.built;
    const none = { x: 0, y: 0, far: 1 };
    if (!b || this.pileAim < 20 || this.opts.quiet) return none;
    const s = this.pileSpot(this.pileAim);
    const az = this.baseAz();
    const beta = ((b.pitch ?? 8) + (h > this.vw ? 1.5 : 0)) * DEG;
    const ty = b.height * 0.46 - b.radius * 0.05;
    const f = h / (2 * tan); // pixels for one unit, one unit away
    const [sa, ca, sb, cb] = [Math.sin(az), Math.cos(az), Math.sin(beta), Math.cos(beta)];
    // Across, up and towards you, for the building's name and top, its door, and the pile's four sides.
    const see = (x: number, y: number, z: number) => [x * ca - z * sa, (y - ty) * cb - (x * sa + z * ca) * sb, (y - ty) * sb + (x * sa + z * ca) * cb];
    const pts = [see(0, b.height * 1.02, 0), see(-b.sign.w / 2, b.sign.y, b.sign.z), see(b.sign.w / 2, b.sign.y, b.sign.z), see(b.door.x - 3, 0, b.door.z), see(s.x - s.wide, 0, s.z), see(s.x + s.wide, 0, s.z), see(s.x, 0, s.z + s.front), see(s.x, s.h, s.z)];
    const c = see(s.x, s.h * 0.55, s.z);
    this.heapAt = { x: c[0], y: c[1] };
    const [W, H] = [box.width * 0.465, box.height * 0.5];
    let out = none;
    for (let far = 1; far < 1.6; far += 0.01) {
      const d = this.dist * far;
      let [x0, x1, y0, y1] = [-1e9, 1e9, -1e9, 1e9];
      for (const [a, u, t] of pts) {
        const k = (d - t) / f;
        x0 = Math.max(x0, a - W * k);
        x1 = Math.min(x1, a + W * k);
        y0 = Math.max(y0, u - H * k);
        y1 = Math.min(y1, u + H * k);
      }
      const mid = (lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, 0)));
      out = { x: mid(x0, x1), y: mid(y0, y1), far };
      if (x0 <= x1 && y0 <= y1) break;
    }
    return out;
  }

  private boxAt: { left: number; top: number; width: number; height: number } | null = null;
  private boxSize = "";
  private boxDt = 0;
  private boxMoving = false;
  private eased(want: DOMRect) {
    const size = `${this.vw}x${this.vh}`;
    const k = this.boxAt && size === this.boxSize && !this.reduced ? 1 - Math.exp(-this.boxDt * 5) : 1;
    const over = this.inEffect && !this.photo ? 1 : 0;
    this.over = Math.abs(over - this.over) < 0.002 ? over : this.over + (over - this.over) * k;
    const at = this.boxAt ?? { left: want.left, top: want.top, width: want.width, height: want.height };
    let far = 0;
    for (const key of ["left", "top", "width", "height"] as const) {
      const d = want[key] - at[key];
      // Scrolling moves the building with the page, at once.
      at[key] += (key === "top" && Math.abs(d) < 3) || Math.abs(d) < 0.5 ? d : d * k;
      far = Math.max(far, Math.abs(want[key] - at[key]));
    }
    this.boxAt = at;
    this.boxSize = size;
    this.boxDt = 0;
    this.boxMoving = far > 0.5 || (this.over !== over && this.vh > this.vw);
    return at;
  }

  /** Out of view: nothing is drawn. */
  sleep(on: boolean) {
    this.asleep = on;
    cancelAnimationFrame(this.raf);
    if (!on && !document.hidden && !this.disposed) {
      this.lastTick = 0;
      this.pace.forget();
      this.raf = requestAnimationFrame(this.frame);
    }
  }
  private asleep = false;

  private baseAz() {
    return ((this.vh > this.vw ? 24 : 28) * DEG) * (this.built && this.built.radius > 30 ? 0.62 : 1);
  }

  private placeCamera() {
    const { cx, cy, w, h } = this.framing();
    const portrait = h > w;
    const b = this.built;
    const v = this.view;
    // While the town grows it stands back a little, and comes in again as the wave runs out.
    const g = this.town ? smooth(span(this.town.t, 0, 1)) * (1 - smooth(span(this.town.t, 1.5, GROWN))) : 0;
    const F = this.framedWas;
    const k = this.framed;
    const beta = ((F ? F.pitch + ((b?.pitch ?? 8) - F.pitch) * k : b?.pitch ?? 8) + (portrait ? 1.5 + 7 * this.over : 0)) * DEG + this.tilt.y + v.rise + 0.045 * g;
    const az = this.baseAz() + this.yaw + this.tilt.x + v.turn;
    const A = this.aside;
    const now = this.dist * A.far;
    const d = (F ? F.dist + (now - F.dist) * k : now) * v.pull * (1 + 0.22 * g) * (1 - 0.17 * v.heap);
    let [ax, ay] = F ? [F.x + (A.x - F.x) * k, F.y + (A.y - F.y) * k] : [A.x, A.y];
    // While the coins pour it leans towards the pile.
    ax += (this.heapAt.x - ax) * 0.4 * v.heap;
    ay += (this.heapAt.y - ay) * 0.3 * v.heap;
    const high = F ? F.height + ((b?.height ?? 10) - F.height) * k : b?.height ?? 10;
    const wide = F ? F.radius + ((b?.radius ?? 10) - F.radius) * k : b?.radius ?? 10;
    const home = this.tiny ? 1 - k : 0;
    const tx = v.pan + ax * Math.cos(az) + MIDDLE.x * home;
    const ty = high * 0.46 - wide * 0.05 + v.lift + ay;
    const tz = -ax * Math.sin(az) + MIDDLE.z * home;
    this.camera.position.set(tx + Math.sin(az) * Math.cos(beta) * d, Math.max(1.5, ty + Math.sin(beta) * d), tz + Math.cos(az) * Math.cos(beta) * d);
    this.camera.lookAt(tx, ty, tz);
    // However far back it stands (a small space for the picture on a phone), the haze begins behind the building.
    this.haze = Math.max(0, d - 230);
    LUX.uHazeAt.value.x = HAZE[0] / this.reach + this.haze;
    LUX.uHazeAt.value.y = HAZE[1] / this.reach + this.haze;
    this.camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    this.camera.updateMatrixWorld();
    this.camera.updateProjectionMatrix();
    // How many degrees of open sky sit above the horizon.
    const horizon = new Vector3(Math.sin(az) * -1500, this.camera.position.y, Math.cos(az) * -1500).project(this.camera);
    const hy = ((1 - horizon.y) / 2) * h;
    this.skyUp = Math.max(4, ((hy - h * (portrait ? 0.13 : 0.12)) / h) * this.camera.fov);
    this.hf = 2 * Math.atan(Math.tan((this.camera.fov * DEG) / 2) * this.camera.aspect);
    this.offset = { x: (cx / w) * -2 + 1, y: (cy / h) * 2 - 1 };
  }
  private haze = 0;
  /** On a tall screen a result is watched from a little higher, so the town fills it and not the park (0 to 1). */
  private over = 0;
  private offset = { x: 0, y: 0 };
  /** How the last building was framed, and how far the camera has moved to the new one's framing (0 to 1). */
  private framedWas: { dist: number; pitch: number; height: number; radius: number; x: number; y: number } | null = null;
  private framed = 1;
  /** In flight the plane is the middle of the picture, wherever the building's box is. */
  private recentre(k: number) {
    const w = this.vw;
    const h = this.vh;
    const cx = (((1 - this.offset.x) / 2) * w) * (1 - k) + (w / 2) * k;
    const cy = (((1 + this.offset.y) / 2) * h) * (1 - k) + h * 0.55 * k;
    this.camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    this.camera.updateProjectionMatrix();
    this.offset = { x: (cx / w) * -2 + 1, y: (cy / h) * 2 - 1 };
  }

  /** Where the building's top centre is on screen. */
  screenPoint(): { x: number; y: number } {
    const v = new Vector3(0, (this.built?.height ?? 10) * 0.7, 0).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.vw, y: ((1 - v.y) / 2) * this.vh };
  }

  // ---------- Daylight ----------

  private applyDaylight(d: Daylight) {
    this.spoil();
    this.sky.set(d, this.mats, this.baseAz(), this.skyUp, this.hf, this.dist);
    this.dots(this.fine);
    this.night = LIGHT.uNight.value;
    // The sign is lit by a lamp at night, not a lamp itself.
    if (this.plate) (this.plate.material as MeshBasicMaterial).color.setRGB(1 - 0.5 * this.night, 1 - 0.58 * this.night, 1 - 0.7 * this.night);
    const h = (this.hour = lightAt(worldHour(d)));
    wearHour(h, this.sky, this.post, [HAZE[0] / this.reach + this.haze, HAZE[1] / this.reach + this.haze]);
    if (this.quality !== "high") this.post?.beam.setRGB(0, 0, 0);
    this.cones.set(this.quality === "high" ? h.lamps * h.beamsLamp : 0);
    this.nightOnly();
    this.kick();
  }
  private hour: HourLight = lightAt(12);
  private lit = "";
  private turning = 0; // pictures since the light last moved the shadows
  private stale = 0; // how many more times shiny things must look around them
  private farOld = true;
  private wasPile = false;
  private wasEffect = false;
  private stillness = -1;

  /** The sun or moon where it stands now. While the hours run by, the shadows follow every few pictures. */
  private aimSun() {
    const b = this.built!;
    const r = Math.max(20, b.radius * 1.5, b.height * 0.55 + b.radius * 0.4);
    const key = this.hour.key;
    const now = `${key.x.toFixed(4)} ${key.y.toFixed(4)} ${key.z.toFixed(4)} ${r} ${b.height}`;
    const running = getDaylight().moving;
    this.turning++;
    if (now !== this.lit && (!running || this.turning >= 3)) {
      this.lit = now;
      this.turning = 0;
      this.lux.aim(key, new Vector3(0, Math.min(b.height * 0.3, 26), ((b.foot[1] + b.foot[3]) / 2) * 0.5), r, b.height * 0.6 + 14);
      this.lux.stillOld = this.farOld = true;
      if (!running || ++this.stillness % 4 === 0) this.stale = Math.max(this.stale, 1);
    }
  }

  /** Everything that throws a shadow, before the picture is drawn. What stands still is kept from last time. */
  private castShadows() {
    const { lux, land } = this;
    this.aimSun();
    if (!this.renderer.shadowMap.enabled || !land.root.visible) return;
    const busy = this.inEffect > 0;
    // Coins that move throw a moving shadow; the town's own is drawn again only when they start and when they lie still.
    const pile = this.coins.active;
    if (busy !== this.wasEffect || pile !== this.wasPile || (this.shadowDirty && !busy)) {
      this.wasEffect = busy;
      this.wasPile = pile;
      lux.stillOld = true;
    }
    this.shadowDirty = false;
    const movers: Object3D[] = [...land.movers, this.ball];
    if (this.plane) movers.push(this.plane.root);
    if (!busy) for (const { f } of this.made) if (f.movers) movers.push(...f.movers);
    if (pile && !busy) movers.push(this.coins.root);
    if (busy) movers.push(this.stage, this.featureRoot, this.coins.root, this.rebuild.root);
    if (this.farOld) {
      this.farOld = false;
      lux.farShadows(busy ? [land.shade] : [land.shade, this.stage], this.hour.key, new Vector3(0, 0, -70), 330, 110);
    }
    if (lux.stillOld) {
      this.resting.spoil();
      lux.casters = [];
      this.scene.traverseVisible((o) => {
        if (o.castShadow && o !== lux.key) lux.casters.push(o);
      });
      const moving = new Set<Object3D>();
      for (const m of movers) m.traverse((o) => moving.add(o));
      lux.casters = lux.casters.filter((o) => !moving.has(o));
    }
    if (++this.shadowTick >= (this.quality === "high" ? 1 : 2) || lux.stillOld) {
      this.shadowTick = 0;
      lux.shadows(this.scene, movers, true);
    }
  }

  /** Searchlights show only from dusk, fading in with the evening. */
  private nightOnly() {
    const k = clamp01((this.night - 0.25) / 0.35);
    this.featureRoot.traverse((o) => {
      const m = (o as Mesh).material as Material | undefined;
      if (m && !Array.isArray(m) && typeof m.userData.nightOnly === "number") {
        m.opacity = m.userData.nightOnly * k;
        o.visible = k > 0.01;
      }
    });
  }

  /** Lamps: soft glows on all of them, and real light from the few nearest the door. */
  private lights() {
    this.spoil();
    const b = this.built;
    if (!b) return;
    const own = b.lamps.map((l) => l.clone().applyMatrix4(b.group.matrixWorld));
    for (const { f } of this.made) for (const l of f.lamps ?? []) own.push(l.clone().applyMatrix4(f.group.matrixWorld));
    const street = (this.tiny && !this.entering ? [] : this.land.lit().slice()).sort((p, q) => p.distanceTo(b.door) - q.distanceTo(b.door));
    const size = b.radius > 24 ? 4 : 3.2;
    this.glows.set([...own, ...street].map((p) => ({ p, size })));
    const near = own.slice().sort((p, q) => p.distanceTo(b.door) - q.distanceTo(b.door));
    this.warmFull = [];
    const put = (p: Vector3, reach: number, power: number, c = 0xffb062) => {
      const i = this.warmFull.length;
      REAL.uLampPos.value[i].set(p.x, p.y, p.z, reach);
      this.warmFull.push(new Color(c).multiplyScalar(power * 16 * (reach / 20) ** 2));
    };
    const s = Math.max(1, b.radius / 14);
    put(new Vector3(b.door.x, 3.4 * s, b.door.z + 2.4 * s), 14 * s, 0.75);
    const pile = this.coins.root.position;
    if (this.coins.count) put(new Vector3(pile.x, this.coins.height + 2.5, pile.z + 3), 9 + this.coins.size, 0.8, 0xffc860);
    for (const p of near.slice(0, 2)) put(p.clone().add(new Vector3(0, 0, 0.6)), 11 * Math.sqrt(s), 0.95);
    const real = LAMPS - this.warmFull.length;
    for (const p of street.slice(0, real)) put(p, 18, 1);
    while (this.warmFull.length < LAMPS) put(new Vector3(0, -100, 0), 1, 0);
    const on = REAL.uLampPos.value.filter((l) => l.y > -50);
    LUX.uLampsIn.value.set(Math.min(...on.map((l) => l.x - l.w)), Math.min(...on.map((l) => l.z - l.w)), Math.max(...on.map((l) => l.x + l.w)), Math.max(...on.map((l) => l.z + l.w)));
    // The rest only paint a pool on the ground.
    this.pools.set(street.slice(real));
    this.cones.put(street.filter((p) => p.y > 2.5 && p.y < 12));
    this.warmNow();
  }
  private warmFull: Color[] = [];
  private warmNow(k = 1) {
    this.warmFull.forEach((c, i) => REAL.uLampCol.value[i].copy(c).multiplyScalar(k));
  }

  // ---------- Building the scene ----------

  /** The building for a level, with its cloth or name, and small extras for each level within a type. */
  private place(level: number) {
    const type = buildingFor(level);
    if (type !== this.builtType || !this.keep) this.townStands();
    const old = this.built;
    this.aimLow(type);
    // The same building again only needs its trimmings; a new one was usually made ready beforehand.
    if (!old || type !== this.builtType || this.fresh) {
      if (old && this.keep) this.leaving = old;
      else if (old) {
        this.stage.remove(old.group);
        scrap(old.group);
      }
      const b = this.stock.get(type)?.b ?? this.make(type);
      b.group.removeFromParent();
      b.group.visible = true;
      this.built = b;
      this.builtType = type;
      this.stage.add(b.group);
      this.pour(b);
      this.cover(b);
      this.quieten(b.group);
    }
    this.fresh = false;
    this.addTrim(level - BUILDING_LOW[type]);
    this.setTown(type);
    this.stock.delete(type);
    this.due = null;
    this.placePile();
    this.parkPlane();
    this.placeFeatures();
    this.mend();
    this.gather();
    this.placeCamera();
    this.applyDaylight(getDaylight());
    this.lights();
    this.builtAt = performance.now();
    this.foresee(level);
  }
  private builtType = 0;
  private fresh = false;
  /** The model if it is here; until then the plainer one, changed for it in the first quiet moment. */
  private make(type: number): Built {
    const b = this.heroes.make(type);
    if (b) return b;
    void this.heroes.load(type).then(async (ok) => {
      if (!ok || !(await this.calm()) || this.builtType !== type || !this.built || this.built.group.userData.real) return;
      this.fresh = true;
      this.place(this.level);
    });
    return makeBuilding(type);
  }

  // ---------- The next building, ahead of time ----------

  /** Buildings the next answer could lead to, made in small slices while nothing moves. */
  private stock = new Map<number, { b: Built; town?: Ready; making?: Generator<void, Ready> }>();
  private job: Generator<void | "wait", void> | null = null;
  /** The building an answer is flying to: its town is finished during the flight, a little each picture, if it wasn't ready. */
  private due: number | null = null;
  private foresee(level: number) {
    if (this.opts.quiet || this.reduced) return;
    // (The smaller steps first: they come most often.)
    const want = new Set(LEVEL_MOVE.filter((m) => m > 0).sort((a, b) => a - b).map((m) => buildingFor(Math.min(LEVEL_MAX, level + m))));
    want.delete(this.builtType);
    for (const [type, s] of this.stock) if (!want.has(type)) this.unstock(type, s);
    this.job = this.ahead([...want]);
    this.wants = want;
    if (this.early && this.isWhole) void this.sharpen();
  }
  /** An answer came before its town was ready: that one first, and it may use the flight's own time. */
  private hasten(type: number) {
    if (this.reduced || type === this.builtType || !this.wants.has(type) || this.stock.get(type)?.town) return;
    this.due = type;
    this.job = this.ahead([type, ...[...this.wants].filter((t) => t !== type)]);
  }
  private unstock(type: number, s: { b: Built; town?: Ready }) {
    s.b.group.removeFromParent();
    scrap(s.b.group);
    if (s.town) Land.drop(s.town);
    this.stock.delete(type);
  }
  private *ahead(types: number[]): Generator<void | "wait", void> {
    for (const type of types) {
      if (this.stock.get(type)?.town) continue;
      this.aimLow(type);
      if (!this.heroes.has(type)) {
        let back = false;
        void this.heroes.load(type).finally(() => (back = true));
        while (!back) yield "wait";
        this.aimLow(type);
      }
      const s: { b: Built; town?: Ready; making?: Generator<void, Ready> } = this.stock.get(type) ?? { b: this.heroes.make(type) ?? makeBuilding(type) };
      this.stock.set(type, s);
      yield;
      this.cold = [...(this.cold ?? this.effects()), ...this.rebuild.prepare(s.b)];
      yield;
      // (Kept with it: whoever comes back to this one goes on where it stopped.)
      const g = (s.making ??= this.land.make(this.townSize(type, s.b)));
      for (;;) {
        this.aimLow(type);
        const r = g.next();
        if (r.done) {
          s.town = r.value;
          s.making = undefined;
          break;
        }
        yield;
      }
      // To the graphics card as well.
      s.b.group.visible = false;
      this.scene.add(s.b.group);
      yield;
      this.cold = [...(this.cold ?? this.effects()), s.b.group];
      yield;
    }
  }
  /** A few milliseconds of that, between two pictures. */
  private work() {
    const until = performance.now() + 4;
    do {
      const type = this.builtType;
      const step = this.job?.next();
      if (step?.done) this.job = null;
      if (step?.value === "wait") return this.aimLow(type);
      this.aimLow(type);
    } while (this.job && performance.now() < until);
  }

  private townSize(type: number, b: Built) {
    const { foot, door, radius, height } = b;
    return { type, foot, door, radius, height, dist: Math.max(radius * 3.1, height * 2.5), lean: this.bare };
  }

  /** Where the building's own water lies, for the light that dances on its bottom. The river has the middle place. */
  private pour(b: Built) {
    [0, 2].forEach((slot, i) => {
      const p = b.pools?.[i];
      LUX.uPool.value[slot].set(p?.x ?? 0, p?.z ?? 0, p?.w ?? 0, p?.d ?? 0);
      LUX.uPoolY.value.setComponent(slot, p?.y ?? -99);
    });
  }

  private quieten(g: Object3D) {
    if (!this.bare) return;
    g.traverse((o) => {
      if (o.userData.studs) o.visible = false;
    });
  }

  private setTown(type: number) {
    if (this.townType === type || !this.built) return;
    this.townType = type;
    const had = this.stock.get(type);
    const next = had?.town ?? (had?.making && had.b === this.built ? atOnce(had.making) : this.land.build(this.townSize(type, this.built)));
    if (this.keep && this.land.now) {
      // The old town stands until your building is finished; then the new one grows out from it.
      this.land.grow(next);
      this.town = { t: -1, clear: false, go: false, n: 0 };
      return;
    }
    this.land.use(next);
    this.land.root.visible = true;
    this.lux.stillOld = this.farOld = true;
    this.stale = 2;
    this.dropBall();
  }
  private dropBall() {
    const f = this.built!.foot;
    if (this.features[4] == null) this.ball.position.set(Math.max(f[0], -20) + 1.5, 0.62, f[3] + 1.6);
    this.ballV.set(0, 0);
  }

  // ---------- The town grows (phase 43, wave.ts) ----------

  /** The wave's clock, whether your plot may be cleared, and whether the wave may roll. It keeps its own time: pressing Next doesn't stop it. */
  private town: { t: number; clear: boolean; go: boolean; n: number } | null = null;
  private growTown(dt: number) {
    const g = this.town;
    if (!g?.clear || (!g.go && g.t >= 0)) return;
    const t = g.t < 0 ? Math.min(0, g.t + dt / 0.7) : g.t + dt;
    g.t = t;
    const came = this.land.wave(t);
    if (came) {
      this.gather();
      this.dropBall();
    }
    this.ball.scale.setScalar(Math.max(0.001, t < BACK ? 1 - clamp01((t + 1) / 0.4) : ease(clamp01((t - BACK) / (GROWN - BACK)))));
    g.n++;
    if (g.n % 5 === 0) this.lights();
    // The still shadows follow a few times a second; between two of them nobody sees the steps.
    if (g.n % 4 === 0) {
      this.land.recast();
      this.lux.stillOld = true;
      if (g.n % 12 === 0) this.farOld = true;
    }
    if (t >= GROWN) this.townStands();
  }
  /** At once, if it must (another scene, or a next result that is faster than the wave). */
  private townStands() {
    if (!this.town) return;
    const late = this.land.ahead;
    this.town = null;
    this.land.grown();
    if (late) {
      this.gather();
      this.dropBall();
    }
    this.ball.scale.setScalar(1);
    this.lux.stillOld = this.farOld = true;
    this.stale = 2;
    this.lights();
    this.kick();
  }

  /** Within one type, more levels show more: flags, then bunting, then flower tubs by the door. */
  private addTrim(sub: number) {
    if (this.trim) {
      this.stage.remove(this.trim);
      scrap(this.trim);
      this.trim = null;
    }
    const b = this.built;
    if (!b || sub <= 0) return;
    const w = Math.min(9, Math.max(4.2, b.radius * 0.36));
    const z = b.door.z + 1.6;
    const h = Math.min(9, 5 + b.radius * 0.1);
    this.trim = piece((k) => {
      for (const s of [-1, 1]) {
        k.pole(b.door.x + s * w, 0, z, h, 0.09);
        for (let i = 0; i < 3; i++) k.m.use(i % 2 ? S.white : S.blue).push(b.door.x + s * w, h - 0.5 - i * 0.55, z, s > 0 ? Math.PI : 0).prism([[0.08, -0.5], [1.5 - i * 0.1, -0.25], [0.08, 0]], -0.03, 0.06).pop();
      }
      // Down both sides of the path, never across the front: the sign stays clear.
      if (sub > 1) {
        const n = 10;
        const run = Math.min(9, 5 + b.radius * 0.12);
        const low = h * 0.62;
        for (const s of [-1, 1]) {
          const p = (i: number): P3 => {
            const t = i / n;
            return [b.door.x + s * (w + t * 1.2), h - 0.3 + (low - h) * t - Math.sin(t * Math.PI) * 0.7, z + run * t];
          };
          k.pole(b.door.x + s * (w + 1.2), 0, z + run, low, 0.08);
          for (let i = 0; i < n; i++) {
            k.rod(p(i), p(i + 1), 0.03, S.dark, 4);
            const q = p(i);
            if (i) k.m.use({ c: [0xffc93c, S.blue.c, 0xe8432e, 0xffffff][i % 4], r: 0.6 }).push(q[0], q[1], q[2], s * 0.9).prism([[-0.3, 0], [0.3, 0], [0, -0.7]], -0.02, 0.04).pop();
          }
        }
      }
      if (sub > 2) for (const s of [-1, 1]) k.planter(b.door.x + s * w - (s > 0 ? -0.6 : 2.6), z - 0.5, 2.0, 1.0, S.blueDark);
    });
    this.stage.add(this.trim);
  }

  /**
   * The pile stands beside the building on the right, its front edge short of the people's way along the pavement.
   * (The estate has no room beside it: there the heap lies against the front wall, right of the gates.)
   */
  private pileSpot(score: number) {
    const b = this.built!;
    const f = b.foot;
    const { h, r } = pileSize(score);
    const wide = r * 1.07;
    const front = wide * (1 + 0.14 * clamp01((score - 320) / 120));
    const walk = Math.max(b.door.z, f[3]) + FRONT + NEAR_SIDE[0] - 1.1;
    const grand = this.builtType === 6 || this.builtType === 8;
    // (The skyscraper stands on narrower legs than its steps are wide.)
    const side = this.builtType === 7 ? 13.8 : f[2];
    const x = grand ? 16.5 + wide : Math.max(side + 0.4, b.door.x + 5.5) + wide;
    const z = Math.min(walk - front, f[3] + (grand ? 1 + wide : 3.6));
    return { x, z, h, wide, front, walk };
  }
  /** The score its place is worked out for. */
  private pileAt = 0;
  private placePile() {
    if (!this.built) return;
    const { x, z, walk } = this.pileSpot(this.pileAt);
    this.coins.root.position.set(x, 0, z);
    if (this.heapFrom) this.coins.root.position.lerp(this.heapFrom.at, 1 - this.heapFrom.k);
    this.coins.room = walk - z;
    this.starRow.position.copy(this.coins.root.position).setY(this.coins.height + 2.4);
  }

  private placeFeatures() {
    const b = this.built;
    if (!b) return;
    const f = b.foot;
    // Each has ground of its own (plan.ts keeps it free): question 2 beside the building, no further forward than its front,
    // question 5 in front of that, left of the door and short of the pavement.
    const front = Math.max(f[3], b.door.z);
    const grand = this.builtType === 6 || this.builtType === 8;
    for (const { f: x } of this.made) x.fit?.(front - f[1] + 9.5);
    const own = (q: number) => this.made.find((m) => m.q === q)?.f.size ?? [0, 0, 0, 0];
    const [q1, q2, q5] = [own(1), own(2), own(5)];
    const at = [
      new Vector3(b.door.x, 0, b.door.z + (STEP[this.builtType] ?? 0.4)), // (clear of the steps and the pots by the door)
      new Vector3(f[0] - 0.6 - q2[2], 0, Math.min((f[1] + f[3]) / 2, 0, front - 0.6 - q2[3])),
      new Vector3(f[2] + 7.5, 0, Math.min(f[1] + 6, -2, f[3] - 5)),
      b.roof.clone(),
      new Vector3(Math.min(b.door.x + Math.min(q1[0], -4.9) - 0.4, grand ? -9 : 0) - q5[2], 0, front + 11.7 - q5[3]),
    ];
    for (const { q, f: x } of this.made) {
      x.group.position.copy(at[q - 1]);
      // On the shed a 25 is the repair itself, nothing more.
      if (this.builtType === 0 && this.features[q - 1] === 3) x.group.visible = false;
      // (Beside the mansion's dome there is no room for a sign: it stands on the terrace next to it.)
      const beside = q === 4 && this.builtType === 6 && (this.features[3] === 1 || this.features[3] === 2);
      if (beside && !b.deck) x.group.position.add(new Vector3(-6.4, -4.3, -0.5));
      x.group.scale.setScalar(beside ? 0.75 : q === 4 && b.radius > 30 ? 1.5 : 1);
      x.group.updateMatrixWorld(true);
    }
    // The helicopter makes way for what stands on the roof, and the ball rolls clear of the garden.
    for (const n of ["heli", "rotor", "tailrotor"]) {
      const o = b.group.getObjectByName(`spire-${n}`);
      if (o) o.visible = this.features[3] == null;
    }
    if (this.features[4] != null) {
      const p = this.pileSpot(this.pileAim);
      // (Straight to its left: the coins that roll away go further forward.)
      this.ball.position.set(p.x - p.wide - 1.5, 0.62, Math.max(p.z - 0.4, f[3] + 1.4));
    }
    // What grew where something now stands goes.
    const taken = this.made.filter((m) => m.f.group.visible).flatMap(({ f: x }) => (x.ground ?? []).map((g) => [g[0] + x.group.position.x, g[1] + x.group.position.z, g[2] + x.group.position.x, g[3] + x.group.position.z]));
    if (this.pileAim) {
      const p = this.pileSpot(this.pileAim);
      const r = p.wide * 0.9;
      taken.push([p.x - r, p.z - r, p.x + r, p.z + p.front * 0.95]);
    }
    if (this.features[4] != null) taken.push([this.ball.position.x - 0.6, this.ball.position.z - 0.6, this.ball.position.x + 0.6, this.ball.position.z + 0.6]);
    if (this.land.clear(taken, this.features[2] == null)) this.lux.stillOld = this.farOld = true;
    // Any answer on the first question straightens the shed's crooked sign.
    if (b.crooked && this.features[0] != null) b.crooked.rotation.z = 0;
  }

  /** The shed: each small repair stays (a 25 mends one thing). */
  private mend() {
    this.built?.repairs?.forEach((r, i) => {
      const done = this.features[i] != null;
      r.good.visible = done;
      if (r.bad) r.bad.visible = !done;
    });
  }

  private addFeature(q: number, tier: number): Feature | null {
    const f = this.upgrades.make(q, tier, () => {
      if (this.disposed || !this.made.some((m) => m.f === f)) return;
      this.placeFeatures();
      this.gather();
      this.nightOnly();
      this.lights();
      this.shadowDirty = true;
      this.kick();
    });
    if (!f) return null;
    this.made.push({ q, f, tier });
    this.featureRoot.add(f.group);
    this.nightOnly();
    return f;
  }

  /** Everyone: the crowd (it grows with the building), the upgrades' own people and the town's. */
  private gather() {
    const b = this.built;
    if (!b || this.land.ahead) return; // (nobody new before the streets are there)
    const list: Goer[] = [];
    const n = Math.min(26, 1 + this.level);
    // They keep to the pavement by the road, off the flower beds and the coins (plan.ts sets where it runs).
    const z = Math.max(b.door.z, b.foot[3]) + FRONT;
    const w = Math.max(9, Math.min(26, b.radius * 0.95)) * 1.4;
    const [x0, x1] = [Math.max(-w, b.foot[0] - 12), Math.min(w, b.foot[2] + 13)];
    const own = this.land.now?.plan.front;
    if (own) for (let i = 0; i < n; i++) list.push(stroll(own[0], own[1], own[2], own[3], i, n, 1.3));
    else for (let i = 0; i < n; i++) list.push(stroll(x0, x1, z + NEAR_SIDE[0], z + NEAR_SIDE[1], i, n, 1.5));
    const v = new Vector3();
    for (const { f } of this.made) {
      const m = f.group.matrix.compose(f.group.position, f.group.quaternion, new Vector3(1, 1, 1));
      const move = (p: P3): P3 => {
        v.set(...p).applyMatrix4(m as Matrix4);
        return [v.x, v.y, v.z];
      };
      for (const p of f.people ?? []) list.push({ ...p, at: p.at && move(p.at), path: p.path?.map(move) });
    }
    list.push(...this.land.goers());
    // Nobody's shoes are in the paving.
    const plan = this.land.now?.plan;
    if (plan) {
      const up = (p: P3): P3 => (Math.abs(p[1]) < 0.05 ? [p[0], groundAt(plan.ground, p[0], p[2]), p[2]] : p);
      for (const g of list) {
        if (g.at) g.at = up(g.at);
        if (g.path) g.path = g.path.map(up);
      }
    }
    this.land.folk.set(list);
  }

  /** Straight to a scene (a refresh, the test tools, Home, or the end). */
  world(state: WorldState) {
    if (this.tiny) {
      // (Home's block becomes the shed's own town: the first question starts there anyway.)
      if (!this.isWhole) this.opts.level = state.level;
      if (!this.isWhole || (state.level === this.level && !state.features.some((f) => f != null))) return;
    }
    this.stand(state);
  }
  private stand(state: WorldState) {
    this.stop();
    this.townStands();
    this.level = Math.max(0, Math.min(LEVEL_MAX, state.level));
    this.fresh = true; // repairs, cloth and sign start again
    for (const { f } of this.made) scrap(f.group);
    this.featureRoot.clear();
    this.made = [];
    this.aimLow(buildingFor(this.level));
    this.features = [null, null, null, null, null];
    state.features.forEach((tier, i) => {
      if (tier === null || tier === undefined || tier > 3) return;
      this.features[i] = tier;
      this.addFeature(i + 1, tier);
    });
    this.setCoins(state.tiers);
    this.place(this.level);
    this.stars = 0;
    for (const t of state.tiers) if (t === 0) this.stars++;
    this.drawStars();
    this.kick();
  }

  show(level: number) {
    this.world({ level, features: this.features, tiers: [] });
  }

  setCoins(tiers: number[]) {
    this.coins.set(tiers.reduce((a, t) => a + (TIER_POINTS[t] ?? 0), 0));
    this.pileAim = this.pileAt = this.coins.count;
    this.placePile();
    this.placeCamera();
    this.kick();
  }

  setBall(_colour: string) {}

  /** The lamps dim a little as the clock runs down (the number is the clock; this is only mood). */
  setLamp(level: number, _warn: boolean) {
    this.warmNow(0.55 + 0.45 * clamp01(level));
    this.kick();
  }

  get levelNow() {
    return this.level;
  }

  // ---------- The five results (Part F) ----------

  /**
   * What an answer earned, straight after it (phase 30): the flight. The
   * better the answer, the further the plane goes, and the camera with it;
   * then home, where the building comes apart and goes up again. The times are
   * in lib/rise.ts, which the word on the page shares. A tap skips it.
   */
  async result(q: number, tier: number, level?: number, onQuiet?: () => void): Promise<void> {
    if (!this.built) return;
    const to = Math.max(this.level, Math.min(LEVEL_MAX, level ?? this.level + (LEVEL_MOVE[tier] ?? 0)));
    this.hasten(buildingFor(to));
    this.inEffect++;
    try {
      if (tier >= 4) return await this.nothing();
      if (this.reduced) {
        this.melt();
        this.swap(q, tier, to);
        this.setCoinsBy(tier);
        this.drawStars();
        return;
      }
      await this.fly(q, tier, to, onQuiet);
    } finally {
      this.due = null;
      this.settle();
      this.inEffect--;
    }
  }

  /** Less motion: the picture there was fades softly into the new one. */
  private melt() {
    this.draw();
    const was = document.createElement("canvas");
    was.width = this.canvas.width;
    was.height = this.canvas.height;
    was.getContext("2d")?.drawImage(this.canvas, 0, 0);
    was.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    this.canvas.after(was);
    const gone = was.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 800, easing: "ease-in-out", fill: "forwards" });
    if (gone) gone.onfinish = () => was.remove();
    else was.remove();
  }

  private settle() {
    this.hurry = false;
    this.view = { pull: 1, rise: 0, turn: 0, pan: 0, lift: 0, heap: 0 };
    this.framedWas = null;
    this.framed = 1;
    this.rebuild.end();
    this.heapFrom = null;
    if (this.leaving) {
      this.stage.remove(this.leaving.group);
      scrap(this.leaving.group);
      this.leaving = null;
    }
    this.sky.space(0);
    this.sky.clouds.forEach((c, i) => (c.visible = i < this.sky.few));
    this.stage.visible = this.featureRoot.visible = this.coins.root.visible = this.starRow.visible = this.glows.points.visible = this.pools.mesh.visible = this.cones.mesh.visible = true;
    this.ball.visible = !this.opts.quiet;
    this.land.root.visible = true;
    this.farOld = true;
    this.stale = Math.max(this.stale, 1);
    if (this.globe) this.globe.visible = false;
    if (this.plane) this.plane.throttle = 0;
    this.planeMove = { ...this.planeMove, bank: 0, climb: 0 };
    this.roofReady(true);
    this.parkPlane();
    this.timeScale = 1;
    LIGHT.uDim.value = 1;
    LIGHT.uRing.value.set(0, 0, 0, 0);
    this.deck.visible = false;
    this.veil.style.opacity = "0";
    if (this.trim) this.trim.visible = true;
    this.shadowDirty = true;
    this.placePile();
    this.drawStars();
    this.lights();
    this.kick();
  }

  private setCoinsBy(tier: number) {
    this.coins.set(this.coins.count + TIER_POINTS[tier]);
    this.pileAim = this.pileAt = this.coins.count;
    this.placePile();
    this.placeCamera();
  }

  /** The new building, its upgrade and its town, all at once. */
  private swap(q: number, tier: number, to: number): Feature | null {
    this.features[q - 1] ??= tier;
    this.aimLow(buildingFor(to));
    const f = this.made.some((m) => m.q === q) ? null : this.addFeature(q, tier);
    this.level = to;
    if (tier === 0) this.stars++;
    if (buildingFor(to) === this.builtType && !this.fresh) {
      this.addTrim(to - BUILDING_LOW[this.builtType]);
      this.placeFeatures();
      this.mend();
      this.gather();
      this.lights();
      this.foresee(to);
    } else this.place(to);
    return f;
  }

  private popIn(g: Object3D | null | undefined, k: number) {
    if (!g) return;
    g.visible = k > 0;
    const s = k >= 1 ? 1 : ease(k) * (1 + 0.16 * Math.sin(k * Math.PI));
    g.scale.setScalar(Math.max(0.001, s) * (g.userData.full ?? 1));
  }

  // ---------- The plane ----------

  private plane: Plane | null = null;
  private birds: Birds | null = null;
  private cough: Puffs | null = null;
  private readonly planeSize = 0.8;

  private async board(first = false) {
    const paint = { material: (skin: Skin, baked: Baked | null) => this.lux.material(skin, baked, { moves: true }) };
    const low = this.light;
    const m = await loadModel(low ? "/models/plane-far.glb" : "/models/plane.glb", paint);
    const far = await loadModel(low ? "/models/plane-lean.glb" : "/models/plane-far.glb", paint).catch(() => null);
    if (this.disposed) return;
    const plane = new Plane(m);
    if (far) plane.plainer(far);
    this.birds = new Birds();
    this.cough = new Puffs(4, [[0, 0, 0]], 2.2, 0.42, -0.9, 0x8a8f99, 1);
    this.cough.mesh.visible = false;
    // (Nothing joins the picture before its programs are there: the page would stop for them.)
    if (!first) await this.ready;
    await Promise.all([plane.root, this.birds.root, this.cough.mesh].map((o) => this.program(o)));
    if (this.disposed) return;
    this.plane = plane;
    this.plane.root.scale.setScalar(this.planeSize);
    if (!first) this.parkPlane();
    this.scene.add(this.plane.root, this.birds.root, this.cough.mesh);
    this.cold = [...(this.cold ?? this.effects()), this.birds.root, this.cough.mesh, this.plane.root];
    this.shadowDirty = true;
    this.kick();
  }

  private site(): Site {
    const b = this.built!;
    const f = b.foot;
    const az = this.baseAz();
    const big = b.radius > 30;
    // On the grass to the left of the building, in front of its line.
    const tall = this.vh > this.vw; // a phone sees less to the side, so it stands nearer
    const at = new Vector3(Math.max(f[0], -30) - (tall ? 0.5 : big ? 6 : 5.5), 0.02, f[3] + (big ? 8 : tall ? 4.4 : 3.6));
    at.applyAxisAngle(new Vector3(0, 1, 0), -az);
    return { radius: b.radius, height: b.height, az, park: at, clouds: cloudsOver(b.height) };
  }

  private parkPlane() {
    if (!this.plane || !this.built || this.circuit?.flying) return;
    new Flight(2, 1, this.site()).plane(0, this.plane.root.position, this.plane.root.quaternion);
    this.circuit?.home.copy(this.plane.root.position);
    this.plane.pad.visible = true;
    this.plane.root.scale.setScalar(this.planeSize);
    this.plane.root.visible = !this.taken();
    this.shadowDirty = true;
  }
  /** The last question's garden or gates stand where the plane was: it has done its day's work. */
  private taken() {
    const g = this.features[4];
    return g !== null && g < 3 && this.builtType !== 6 && this.builtType !== 8;
  }

  /** The Earth from above, for a 100: made once, during the intro. */
  private globe: Mesh<SphereGeometry, ShaderMaterial> | null = null;

  /**
   * The flight and the way home, on one clock. The camera's two places, with
   * the plane and at home, are mixed by how much it has joined, so it is a
   * single move from start to end.
   */
  private async fly(q: number, tier: number, to: number, onQuiet?: () => void) {
    if (this.circuit) {
      this.circuit = null;
      this.parkPlane();
    }
    const F = flightTimes(tier);
    const changed = buildingFor(to) !== this.builtType || this.fresh;
    const start = this.site();
    // Clouds stand above whichever building is taller, so the way home clears them too.
    // (An 85 sees the ground all the way, so its clouds can't move when the building grows.)
    if (tier === 1) start.clouds = Math.max(start.clouds, cloudsOver(heightOf(buildingFor(to))));
    const flight = new Flight(tier, q, start);
    const seat = getSeat();
    const cam = this.camera;
    const at = new Vector3();
    const turn = new Quaternion();
    const pAt = new Vector3();
    const pTurn = new Quaternion();
    const chase = new Matrix4();
    const side = new Vector3();
    let wall = wallsOf(this.built!);
    let parked: Quaternion | null = null;
    let C = start.clouds;
    const above = tier <= 1;
    // When it keeps its shape nothing is built: a band of light runs up it once.
    const calm = above ? 0.45 : 0.1; // (the light waits until the camera has come to rest)
    const still = changed ? F.home : calm + LIGHT_UP;
    const wave = changed ? GROWN - 0.15 : 0;
    const all = F.away + still + wave + F.pour;
    const swapAt = flight.swapAt;
    flight.clouds(false, C, this.deck.position);
    this.deck.rotation.y = start.az;
    this.deck.visible = above;
    this.high.visible = tier === 0;
    this.wide.visible = tier === 1;
    if (this.globe) {
      this.globe.visible = false;
    }
    let swapped = false;
    let quiet = false;
    let building = false;
    let feature: Feature | null = null;
    let pileWas = 0;
    let poured = false;
    let bricks = 0;
    let was = 0;
    let moved: Moved[] = [];
    let trimmed = false;
    if (this.plane) {
      this.plane.root.visible = true;
      this.plane.throttle = 1;
    }
    if (!this.hurry) SKY_SOUND.fly(tier);

    await this.run(all * 1000, (tt) => {
      const s = tt * all;
      const t = s / F.away;
      if (!swapped && (t >= swapAt || tt >= 1)) {
        swapped = true;
        this.keep = changed;
        const b = this.built!;
        this.framedWas = { dist: this.dist * this.aside.far, pitch: b.pitch ?? 8, height: b.height, radius: b.radius, x: this.aside.x, y: this.aside.y };
        pileWas = this.pileAt;
        this.pileAim = this.coins.count + TIER_POINTS[tier];
        if (above) this.pileAt = this.pileAim; // (nobody sees it from up there)
        this.framed = above ? 1 : 0;
        const stood = this.made.map(({ q, f }) => ({ q, g: f.group, at: f.group.position.clone(), s: f.group.scale.x }));
        const heap = this.coins.root.position.clone();
        const sub = this.level - BUILDING_LOW[this.builtType];
        feature = this.swap(q, tier, to);
        trimmed = changed || Math.min(3, sub) === Math.min(3, to - BUILDING_LOW[this.builtType]);
        this.keep = false;
        // What you earned before moves to the new building's own places: folded away, and out again there.
        if (changed) {
          moved = stood.filter((m) => m.g.position.distanceTo(m.at) > 0.3).map((m) => ({ ...m, to: m.g.position.clone(), s2: m.g.scale.x }));
          this.heapFrom = { at: heap, k: 0 };
        }
        if (feature) feature.group.userData.full = feature.group.scale.x;
        this.popIn(feature?.group, 0);
        const site = this.site();
        if (tier === 1) site.clouds = C;
        flight.land(site);
        new Flight(2, 1, site).plane(0, at, (parked = new Quaternion()));
        wall = wallsOf(this.built!);
        if (tier === 0) {
          C = site.clouds;
          flight.clouds(true, C, this.deck.position);
        }
        const colour = new Color(TIER_COLOURS[tier]).getHex();
        if (changed) this.rebuild.begin(this.leaving, this.built!, this.builtType, colour);
        else this.rebuild.light(this.built!, colour, tier);
        this.placePile();
      }
      if (!quiet && s >= F.word) {
        quiet = true;
        if (!this.hurry) {
          onQuiet?.(); // the word on the page starts from here
          SKY_SOUND.result(tier);
        }
      }

      if (!above && swapped) this.framed = smooth(span(t, swapAt, 1.1));

      // The plane, a little past "back": it is still rolling to its place.
      if (this.plane) {
        const m = flight.plane(Math.min(t, ROLL), pAt, pTurn);
        // It comes to stand just as it will stay.
        if (parked) pTurn.slerp(parked, smooth(span(t, 0.93, ROLL)));
        this.plane.root.visible = true; // (the change below may have put it away)
        this.plane.root.position.copy(pAt);
        this.plane.root.quaternion.copy(pTurn);
        this.plane.throttle = t < 1.02 ? 1 : 0;
        this.plane.pad.visible = pAt.y < 0.5;
        const go = pAt.y < 0.6 ? m.speed * Math.max(0, (t - was) * 1) : 0;
        this.planeMove = { bank: m.bank, climb: m.climb, roll: this.planeMove.roll + go / this.planeSize };
      }
      was = t;
      if (tier === 3) this.birds?.tick(this.clock, pAt, pTurn, t < 0.9 ? smooth(span(t, 0.16, 0.42)) * (1 - smooth(span(t, 0.66, 0.88))) : 0);

      // The camera.
      const w = flight.joined(t);
      if (!above) this.view = { ...flight.view(t), heap: 0 };
      this.placeCamera();
      if (w > 0) {
        this.recentre(w);
        flight.camera(t, seat, this.planeSize * (seat === "behind" && this.vh > this.vw ? 1.8 : 1), at, turn);
        if (tier === 0) {
          // At the very top it looks a little down, to where the Earth curves away.
          const k = smooth(span(s, F.out - 1.1, F.out + 0.5)) * (1 - smooth(span(s, F.out + F.top - 0.6, F.away - 0.7)));
          turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.13 * k));
        }
        cam.position.lerp(at, w);
        cam.position.y += soft(1.4 - cam.position.y, 1.2);
        // Setting off and coming in, it stays in front of the walls. (All of it comes and goes softly: a push that starts at once is felt as a jolt.)
        const by = Math.max(1 - smooth(span(t, 0.14, 0.34)), smooth(span(t, 0.62, 0.86))) * smooth(span(wall.top + 9 - cam.position.y, 0, 9));
        if (by > 0) {
          side.copy(cam.position).applyAxisAngle(UP, -start.az);
          const near = by * smooth(span(Math.min(side.x - wall.x0, wall.x1 - side.x), -9, 0));
          side.z += soft(wall.z1 + 4 - side.z, 9) * near;
          cam.position.copy(side.applyAxisAngle(UP, start.az));
        }
        // Never so close that a wing is cut off.
        side.copy(cam.position).sub(pAt);
        const room = 11 * this.planeSize * (seat === "behind" ? 1 : 0) * smooth(Math.min(1, w * 3));
        const apart = side.length();
        cam.position.addScaledVector(side.divideScalar(apart || 1), soft(room - apart, 4));
        // While it is catching up it looks at the plane, so the plane never leaves the picture.
        // Where it looks is mixed, not how it is turned, so the horizon stays level.
        const look = ahead(cam.quaternion, new Vector3());
        const then = ahead(turn, new Vector3());
        const up = new Vector3(0, 1, 0).applyQuaternion(turn).lerp(UP, 1 - w);
        if (t < swapAt && w < 1) {
          const to = pAt.clone().sub(cam.position).normalize();
          look.lerp(to, smooth(Math.min(1, w * 2.2))).normalize().lerp(then, smooth(span(w, 0.72, 1)));
        } else if (tier === 1 && w < 1) {
          // (Coming home ahead of the plane, it keeps the plane in the picture until both are there.)
          const home = look.clone();
          look.lerp(then, w).lerp(pAt.clone().sub(cam.position).normalize(), 0.75 * smooth(span(w, 0, 0.35)) * (1 - smooth(span(w, 0.6, 1)))).normalize();
          look.lerp(home, 1 - smooth(span(w, 0, 0.2)));
        } else look.lerp(then, w);
        chase.lookAt(cam.position, look.normalize().add(cam.position), up.normalize());
        cam.quaternion.setFromRotationMatrix(chase);
        cam.updateMatrixWorld();
      }
      if (tier === 1) this.wide.position.y = 52 * (1 - smooth(span(t, 0.02, 0.3))); // (They come down into the picture on the way up.)
      this.steered = true;

      if (tier === 0) {
        // Clouds: white for a moment going through them, the whole sky changed above.
        const y = cam.position.y;
        this.veil.style.opacity = String(Math.round(smooth((1 - Math.abs(y - C - 3) / 15) * 1.35) * 50) / 50);
        const over = y > C + 3;
        if (this.globe) {
          this.globe.visible = over;
          // It keeps its distance: from up here the Earth is always far below.
          this.globe.position.set(cam.position.x, y - GLOBE / Math.sqrt(1 - SPACE_DIP * SPACE_DIP), cam.position.z);
          if (this.globe.visible) {
            // Where you live lies ahead and to one side, and comes slowly nearer.
            const way = ahead(cam.quaternion, new Vector3());
            const l = Math.hypot(way.x, way.z) || 1;
            const far = 0.235 - 0.055 * span(s, F.out, F.out + F.top);
            const off = -0.036;
            const g = this.where?.globe ?? { land: 0x6fae3c };
            home(this.globe.material, [(way.x * far - way.z * off) / l, (way.z * far + way.x * off) / l], g.land, "sea" in g && g.sea, "bare" in g && g.bare);
          }
        }
        this.sky.clouds.forEach((c, i) => (c.visible = !over && i < this.sky.few));
        this.sky.space(over ? smooth(span(s, F.out - 0.9, F.out + 0.7)) * (1 - smooth(span(s, F.out + F.top - 0.7, F.away - 0.9))) : 0);
        this.stage.visible = !over;
        this.land.root.visible = !over;
        for (const o of [this.featureRoot, this.coins.root, this.starRow, this.ball, this.glows.points, this.pools.mesh, this.cones.mesh, ...(this.air ? [this.air.points] : [])]) o.visible = !over;
      }

      // Home: apart, together, coins, and last of all the question's upgrade.
      if (swapped && s > F.away - 0.1) {
        const h = span(s, F.away - 0.1, F.away + still);
        if (changed) {
          const up = this.rebuild.at(h);
          const n = Math.floor(up * (this.rebuild.floors + 3));
          if (n > bricks && h > 0.27) {
            bricks = n;
            if (!this.hurry) SKY_SOUND.brick();
          }
          if (this.town) {
            this.town.clear = true;
            if (h >= 1) this.town.go = true;
          }
        } else {
          const k = span(s, F.away + calm, F.away + still);
          this.rebuild.rise(k);
          this.popIn(this.trim, trimmed ? 1 : span(k, 0.1, 0.5));
        }
        building = true;
        if (!above && this.pileAt !== this.pileAim) {
          // The heap moves over a little, to have room to grow.
          this.pileAt = pileWas + (this.pileAim - pileWas) * smooth(span(h, 0, 0.6));
          this.placePile();
        }
        // The coins come when the building stands, and the view leans towards them.
        const p = s - F.away - still - wave;
        if (p >= 0 && !poured) {
          poured = true;
          void this.pourCoins(tier);
        }
        this.view.heap = tier === 3 ? 0.5 * bump(p, F.pour) : bump(p, F.pour);
        if (this.plane && this.taken()) {
          const k = smooth(span(h, 0.5, 0.78));
          this.plane.root.scale.setScalar(this.planeSize * Math.max(0.001, 1 - k));
          this.plane.root.visible = k < 1;
        }
        this.popIn(feature?.group, span(h, 0.8, 1));
        this.roofReady(!changed || h > 0.74);
        if (changed) {
          this.heapFrom = h < 0.6 ? { at: this.heapFrom!.at, k: smooth(span(h, 0, 0.6)) } : null;
          this.placePile();
          for (const m of moved) this.shift(m, h);
        }
      } else if (swapped && !building) {
        if (changed) {
          this.rebuild.at(0);
          for (const m of moved) this.shift(m, 0);
        }
      }
      this.shadowDirty = true;
    });
  }
  /** Something you earned earlier, from the old building's side to the new one's. */
  private shift(m: Moved, h: number) {
    const gone = h < 0.5;
    m.g.position.copy(gone ? m.at : m.to);
    const k = gone ? 1 - smooth(span(h, 0, 0.2)) : smooth(span(h, 0.74, 0.96));
    m.g.scale.setScalar(Math.max(0.001, k * (gone ? m.s : m.s2)));
    m.g.visible = k > 0.001;
    m.g.updateMatrixWorld(true);
  }
  /** Where the pile stood before the building changed: it slides over from there. */
  private heapFrom: { at: Vector3; k: number } | null = null;
  /** The pour. It goes on by itself after the last of the stream, while you read on: the last coins are still settling. */
  private async pourCoins(tier: number) {
    const { long, step } = this.coins.pour(TIER_POINTS[tier], tier);
    const folk = this.land.folk;
    const { x, z } = this.coins.root.position;
    if (!this.hurry && tier < 3) folk.gaze = { x, z, stop: tier === 0 };
    let landed = 0;
    await this.run(long * 1000, (t) => {
      const got = step(t >= 1 ? long : t * long);
      if (got > landed) {
        landed = got;
        if (!this.hurry && t < 1) SKY_SOUND.land();
      }
      if (t * long > POUR[tier].s + 1) folk.gaze = null;
      this.starRow.position.y = this.coins.height + 1.6;
    });
    folk.gaze = null;
    this.lights();
    this.placeFeatures();
  }
  private planeMove = { bank: 0, climb: 0, roll: 0 };
  private rebuild!: Rebuild;
  private keep = false; // the old building stays until it has come apart
  private leaving: Built | null = null;
  /** What stands on the roof waits until there is a roof. */
  private roofReady(on: boolean) {
    for (const m of this.made) if (m.q === 4) m.f.group.visible = on;
  }
  private steered = false; // this picture's camera was set by the flight

  /**
   * A 0 changes nothing, and that is the joke: the world goes still, the
   * camera doesn't move, a fly lands on the sign, rubs its legs and leaves.
   * No coins, nothing built, nothing taken away.
   */
  private async nothing(): Promise<void> {
    const b = this.built;
    if (!b || this.reduced) return;
    const s = b.sign;
    const z = Math.max(1, b.radius / 13);
    const blades = this.plane?.part("prop")?.rotation.x ?? 0;
    if (this.cough && this.plane) {
      this.cough.mesh.position.set(1.3, 1.7, 0).multiplyScalar(this.planeSize).applyQuaternion(this.plane.root.quaternion).add(this.plane.root.position);
      this.cough.mesh.visible = true;
    }
    const fly = piece((k) => {
      k.m.use({ c: 0x16171d, r: 0.3 }).ball(0, 0, 0, 0.42, 0.26, 0.26, 12, 8).ball(0.42, 0.04, 0, 0.18, 0.18, 0.2, 10, 7);
      k.m.use({ c: 0xb3202a, r: 0.2 }).ball(0.52, 0.1, 0.13, 0.09, 0.11, 0.09, 8, 6).ball(0.52, 0.1, -0.13, 0.09, 0.11, 0.09, 8, 6);
      for (const d of [-0.2, 0.05, 0.28]) for (const q of [-1, 1]) k.rod([d, -0.1, q * 0.15], [d + 0.05, -0.38, q * 0.34], 0.022, S.black, 4);
    });
    const wings = [-1, 1].map((q) => {
      const w = piece((k) => k.g.use({ c: 0xe8f2fa, r: 0.1 }).quad([-0.65, 0, q * 0.1], [0.05, 0, q * 0.1], [0.0, 0, q * 0.62], [-0.55, 0, q * 0.5]));
      w.position.y = 0.2;
      fly.add(w);
      return w;
    });
    fly.scale.setScalar(z * 1.15);
    this.scene.add(fly);
    const land = new Vector3(s.x + s.w * 0.22, s.y + s.h + 0.42 * z, s.z - 0.1);
    const from = new Vector3(land.x - 24 * z, land.y + 6 * z, land.z + 10 * z);
    const to = new Vector3(land.x + 24 * z, land.y + 9 * z, land.z + 4 * z);
    this.timeScale = 0;
    if (!this.hurry) SKY_SOUND.cough();
    await this.run(flightTimes(4).away * 1000, (t) => {
      // The propeller coughs once, turns over, and stops.
      if (this.plane) {
        const u = span(t, 0.03, 0.42);
        const prop = this.plane.part("prop");
        if (prop) prop.rotation.x = blades + (1 - (1 - u) ** 3) * 7.4 - 0.35 * Math.sin(span(t, 0.42, 0.6) * Math.PI);
        this.plane.body.position.y = 0.03 * Math.sin(u * 40) * (1 - u);
        this.cough?.tick(Math.min(0.999, span(t, 0.05, 0.9)) * 0.75);
      }
      const flap = Math.sin(t * 260) * 0.8;
      if (t < 0.4) {
        const k = t / 0.4;
        fly.position.lerpVectors(from, land, 1 - (1 - k) ** 2);
        fly.position.y += Math.sin(k * 9) * 0.6 * (1 - k) * z;
      } else if (t < 0.72) {
        fly.position.copy(land);
        fly.rotation.y = Math.sin(t * 60) * 0.12;
      } else fly.position.lerpVectors(land, to, ((t - 0.72) / 0.28) ** 2);
      wings.forEach((w, i) => (w.rotation.x = t < 0.4 || t > 0.72 ? (i ? -1 : 1) * flap : 0.1));
    });
    if (this.cough) this.cough.mesh.visible = false;
    this.scene.remove(fly);
    scrap(fly);
  }

  // ---------- The ending ----------

  /** Every window lights at the end; by day only a little, or the glass turns white. */
  private litMost() {
    return this.night > 0.3 ? 1 : 0.18;
  }

  private lightUp(ms: number): Promise<void> {
    return this.run(ms, (t) => (LIGHT.uLitAll.value = Math.max(LIGHT.uLitAll.value, t * this.litMost())));
  }

  /** What the sign says: the building's own name on a day of ideas, or the company's once it is revealed. */
  private get onSign(): string | null {
    return this.opts.named ? BUILDING_NAMES[this.builtType] : this.revealed;
  }

  /** A canvas cloth tied over the sign, or the name. */
  private cover(b: Built) {
    this.cloth = null;
    this.plate = null;
    const says = this.onSign;
    if (says) {
      this.plate = namePlate(says, b.sign);
      (this.plate.material as MeshBasicMaterial).opacity = 1;
      b.group.add(this.plate);
      return;
    }
    this.cloth = this.cloak(b);
  }

  private cloak(b: Built): Group {
    const s = b.sign;
    const g = piece((k) => {
      const w = s.w + 0.9;
      const over = Math.min(0.55, s.h * 0.3);
      const h = s.h + over + 0.3;
      const nx = Math.max(12, Math.round(w * 5));
      const ny = 7;
      const m = k.m;
      m.use({ c: 0xf0e6d2, r: 0.92, p: PAT.cloth });
      const pt = (i: number, j: number): P3 => {
        const u = i / nx;
        const v = j / ny;
        // Folds that deepen towards the bottom, and a hem that dips between ties.
        const fold = Math.sin(u * w * 3.1) * 0.5 + Math.sin(u * w * 1.7 + 1) * 0.5;
        const hem = v * v * (0.12 * Math.sin(u * w * 3.1 + 0.6) + 0.1);
        return [-w / 2 + u * w + Math.sin(v * 3 + u * 9) * 0.02, -v * h - hem, 0.16 + fold * 0.13 * (0.25 + v) + Math.sin(v * Math.PI) * 0.06];
      };
      const id: number[][] = [];
      for (let i = 0; i <= nx; i++) {
        id.push([]);
        for (let j = 0; j <= ny; j++) {
          const p = pt(i, j);
          const a = new Vector3(...pt(Math.min(nx, i + 1), j)).sub(new Vector3(...pt(Math.max(0, i - 1), j)));
          const c = new Vector3(...pt(i, Math.min(ny, j + 1))).sub(new Vector3(...pt(i, Math.max(0, j - 1))));
          const n = c.cross(a).normalize();
          id[i].push(m.vert(...p, n.x, n.y, n.z, 0.86 + 0.14 * (n.x * 0.5 + 0.5)));
        }
      }
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        m.tri(id[i][j], id[i][j + 1], id[i + 1][j + 1]);
        m.tri(id[i][j], id[i + 1][j + 1], id[i + 1][j]);
      }
      k.rod([-w / 2 - 0.1, 0.02, 0.1], [w / 2 + 0.1, 0.02, 0.1], 0.09, { c: 0xb08a54, r: 0.9 }, 8);
      for (const q of [-1, 0, 1]) k.ball(q * w * 0.46, -0.02, 0.2, 0.15, { c: 0x9a7544, r: 0.9 });
    });
    g.position.set(s.x, s.y + s.h + 0.22, s.z + 0.08);
    b.group.add(g);
    return g;
  }

  /**
   * The end of a day: the camera settles on the finished building while its
   * windows light up, then the cloth drops from the sign and the name is there.
   */
  reveal(name: string): Promise<void> {
    if (this.revealed !== name) {
      this.revealed = name;
      this.revealing = this.uncover(name);
    }
    return this.revealing;
  }
  private revealing: Promise<void> = Promise.resolve();

  private async uncover(name: string): Promise<void> {
    this.hurry = false;
    const b = this.built;
    if (!b) return;
    if (this.opts.named) {
      // Nothing to uncover: the camera settles and the windows light up.
      if (this.reduced) return void this.lightUp(0);
      this.inEffect++;
      await this.run(1400, (t) => {
        this.view.pull = 1 + 0.1 * (1 - ease(t));
        LIGHT.uLitAll.value = Math.max(LIGHT.uLitAll.value, smooth(t) * this.litMost());
      });
      this.inEffect--;
      this.settle();
      return;
    }
    const cloth = this.cloth;
    this.plate = namePlate(name, b.sign);
    b.group.add(this.plate);
    const mat = this.plate.material as MeshBasicMaterial;
    if (this.reduced) {
      if (cloth) cloth.visible = false;
      mat.opacity = 1;
      void this.lightUp(0);
      return;
    }
    this.inEffect++;
    const y0 = cloth?.position.y ?? 0;
    const z0 = cloth?.position.z ?? 0;
    // It lands on the ground in front of the door, or out of sight past the edge of a tall roof.
    const fall = Math.min(b.sign.y + 0.6, 14);
    // The sign of a very large building is tiny from here: come close enough to read it, then back.
    const sign = b.sign;
    const wide = sign.w / (2 * Math.tan((this.camera.fov * DEG) / 2) * this.dist * (this.vw / this.vh));
    const want = this.vh > this.vw ? 0.42 : 0.2;
    const near = Math.max(0.12, Math.min(1, wide / want));
    const from = b.height * 0.46 - b.radius * 0.05;
    const lean = (k: number) => {
      this.view.pull = 1 - (1 - near) * k;
      this.view.pan = near < 1 ? sign.x * k : 0;
      this.view.lift = near < 1 ? (sign.y + sign.h / 2 - from) * (1 - near) * k : 0;
    };
    await this.run(near < 0.8 ? 1700 : 1400, (t) => {
      lean(smooth(t));
      this.view.pull += 0.1 * (1 - ease(t));
      LIGHT.uLitAll.value = Math.max(LIGHT.uLitAll.value, smooth(t) * this.litMost());
    });
    await this.run(850, (t) => {
      const drop = t * t;
      if (cloth) {
        cloth.position.y = y0 - drop * fall;
        cloth.position.z = z0 + t * 1.6;
        cloth.scale.y = 1 - 0.6 * drop;
        cloth.rotation.x = t * 0.5;
        cloth.visible = t < 1;
      }
      mat.opacity = ease(span(t, 0.15, 0.6));
    });
    // Back to the whole building while the card arrives.
    void this.run(near < 0.8 ? 1500 : 600, (t) => lean(1 - smooth(span(t, 0.2, 1)))).then(() => {
      this.inEffect--;
      this.settle();
    });
  }

  /** Small gold stars over the pile, one for each 100. */
  private drawStars() {
    this.starRow.clear();
    for (let i = 0; i < this.stars; i++) {
      const g = piece((k) => {
        const pts: [number, number][] = [];
        for (let j = 0; j < 10; j++) {
          const r = j % 2 ? 0.26 : 0.62;
          const a = Math.PI / 2 + (j / 10) * Math.PI * 2;
          pts.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        k.m.use({ ...S.gold, g: 0x9a7020, at: 0 }).prism(pts, -0.12, 0.24);
      });
      g.position.set((i - (this.stars - 1) / 2) * 1.5, 0, 0);
      this.starRow.add(g);
    }
    this.starRow.position.y = this.coins.height + 1.6;
    this.kick();
  }

  // ---------- Taps ----------

  private get trees() {
    return (this.land as Land | undefined)?.now?.plan.trees ?? [];
  }

  private worldTarget(e: PointerEvent): boolean {
    const el = e.target as Element | null;
    if (!el || !(el instanceof Element)) return false;
    if (this.tiny && !el.closest(".sky-home")) return false;
    return !el.closest("button, a, input, textarea, select, label, summary, [role=dialog], .g-panel, .app-header, .sky-hud, .tab-bar, .site-footer, .sky-clock, .toast-stack, .sg-panel");
  }

  private aim(x: number, y: number) {
    this.ray.setFromCamera(new Vector2((x / this.vw) * 2 - 1, -(y / this.vh) * 2 + 1), this.camera);
    return this.ray.ray;
  }

  private pick(x: number, y: number): { kind: string; point: Vector3; tap?: Tap; coin?: number; i?: number } | null {
    const ray = this.aim(x, y);
    const hit = new Vector3();
    let best: { kind: string; point: Vector3; tap?: Tap; coin?: number; i?: number; d: number } | null = null;
    const take = (kind: string, p: Vector3 | null, more: { tap?: Tap; coin?: number; i?: number } = {}) => {
      if (!p) return;
      const d = p.distanceTo(ray.origin);
      if (!best || d < best.d) best = { kind, point: p.clone(), d, ...more };
    };
    const box = new Box3();
    const tapsOf = (list: Tap[], m: Matrix4) => {
      for (const t of list) take(t.kind, ray.intersectBox(box.copy(t.box).applyMatrix4(m), hit), { tap: t });
    };
    if (this.built) tapsOf(this.built.taps, this.built.group.matrixWorld);
    {
      this.trees.forEach((t, i) => take("tree", ray.intersectBox(box.set(new Vector3(t.x - 2.2 * t.s, 1.5 * t.s, t.z - 2.2 * t.s), new Vector3(t.x + 2.2 * t.s, 8 * t.s, t.z + 2.2 * t.s)), hit), { i }));
    }
    if (this.plane?.root.visible && !this.inEffect) take("plane", ray.intersectBox(box.setFromObject(this.plane.body), hit));
    if (this.ball.visible) take("ball", ray.intersectBox(box.setFromCenterAndSize(this.ball.position, new Vector3(1.8, 1.8, 1.8)), hit));
    take("coin", this.coins.hit(ray));
    if (best) return best;
    for (const [i, c] of this.sky.clouds.entries()) {
      box.setFromCenterAndSize(c.position, new Vector3(46, 22, 14).multiplyScalar(c.scale.x));
      if (ray.intersectBox(box, hit)) return { kind: "cloud", point: hit.clone(), i };
    }
    const towards = (o: Object3D) => ray.direction.angleTo(o.position.clone().normalize());
    if (this.sky.sun.visible && towards(this.sky.sun) < 0.06) return { kind: "sun", point: this.sky.sun.position.clone() };
    if (this.sky.moon.visible && towards(this.sky.moon) < 0.05) return { kind: "moon", point: this.sky.moon.position.clone() };
    if (this.night > 0.6 && this.sky.starDir.some((s) => ray.direction.angleTo(s) < 0.03)) return { kind: "star", point: ray.origin.clone().addScaledVector(ray.direction, 700) };
    if (ray.direction.y < -0.02) {
      const d = -ray.origin.y / ray.direction.y;
      if (d < 220) return { kind: "grass", point: ray.origin.clone().addScaledVector(ray.direction, d) };
    }
    return null;
  }

  private onDown = (e: PointerEvent) => {
    if (!this.worldTarget(e)) return;
    // Taps on the world never move the keyboard focus away from the answer box.
    e.preventDefault();
    this.drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, moved: false, coins: !this.reduced && this.pick(e.clientX, e.clientY)?.kind === "coin" };
  };

  private lastHover = 0;
  private onMove = (e: PointerEvent) => {
    if (this.drag) {
      const dx = e.clientX - this.drag.x;
      if (Math.abs(dx) > 6 || (this.drag.coins && Math.abs(e.clientY - this.drag.y) > 6)) this.drag.moved = true;
      if (this.drag.coins) {
        // A finger through the coins: a groove, that fills again by itself.
        const p = this.drag.moved && this.coins.hit(this.aim(e.clientX, e.clientY));
        if (p) {
          this.coins.dig(p);
          SKY_SOUND.land();
        }
        return;
      }
      if (this.drag.moved && this.tiny && !this.entering) {
        const yaw = this.drag.yaw - dx * 0.0075;
        this.spin = this.spin * 0.6 + ((yaw - this.yaw) / Math.max(0.004, (performance.now() - this.lastHover) / 1000)) * 0.4;
        this.lastHover = performance.now();
        this.yaw = yaw;
        this.kick();
        return;
      }
      if (this.drag.moved && !this.reduced && !this.tiny) {
        this.yaw = Math.max(-24 * DEG, Math.min(24 * DEG, this.drag.yaw - dx * 0.004));
        this.kick();
      }
      return;
    }
    if (e.pointerType !== "mouse") return;
    if (!this.reduced && this.quality !== "low") this.tiltTo.set((e.clientX / this.vw - 0.5) * 0.03, (e.clientY / this.vh - 0.5) * -0.012);
    const now = performance.now();
    if (now - this.lastHover < 60) return;
    this.lastHover = now;
    const over = !this.tiny && this.worldTarget(e) ? this.pick(e.clientX, e.clientY) : null;
    if (this.tiny) {
      document.documentElement.style.cursor = this.worldTarget(e) ? "grab" : "";
      return;
    }
    document.documentElement.style.cursor = over && over.kind !== "grass" ? "pointer" : "";
  };
  private tiltTo = new Vector2();

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    this.drag = null;
    if (!d || this.tiny) return;
    if (d.coins && d.moved) return;
    if (d.moved) {
      const from = this.yaw;
      void this.run(700, (t) => (this.yaw = from * (1 - ease(t))));
      return;
    }
    const hit = this.pick(e.clientX, e.clientY);
    if (hit) this.react(hit);
  };

  private react(hit: { kind: string; point: Vector3; tap?: Tap; coin?: number; i?: number }) {
    const { kind, tap, point } = hit;
    if (tap?.flip) {
      tap.flip(this.night > 0.5);
      this.kick();
      return;
    }
    if ((kind === "window" || kind === "lamp") && tap?.pane?.geo) {
      const p = tap.pane;
      const now = p.on || (p.at < 0.98 && this.night > p.at && !p.off);
      p.on = !now;
      p.off = now;
      Mesher.glowRange(p.geo!, p.from, p.to, now ? 1 : 0);
      this.kick();
      return;
    }
    if (this.reduced) return;
    const hop = (o: Object3D | undefined, k = 0.7) => {
      if (!o) return;
      const y0 = o.userData.y0 ?? (o.userData.y0 = o.position.y);
      void this.run(560, (t) => {
        o.position.y = y0 + bounce(t) * k;
        this.shadowDirty = true;
      });
    };
    switch (kind) {
      case "coin":
        this.coins.jump(point);
        SKY_SOUND.coin();
        break;
      case "tree": {
        const t = this.trees[hit.i!];
        void this.run(900, (k) => LIGHT.uRing.value.set(t.x, t.z, 0, Math.sin(k * 26) * 0.9 * (1 - k)));
        this.leaves(t.x, t.z, t.s);
        break;
      }
      case "plant":
        void this.run(700, (k) => LIGHT.uRing.value.set(point.x, point.z, 0, Math.sin(k * 26) * 0.8 * (1 - k)));
        break;
      case "cloud": {
        const c = this.sky.clouds[hit.i!];
        const s0 = c.userData.s0 ?? (c.userData.s0 = c.scale.x);
        void this.run(800, (t) => c.scale.setScalar(s0 * (1 + bounce(t) * 0.12)));
        break;
      }
      case "sun": {
        const s0 = this.sky.sun.scale.x;
        void this.run(900, (t) => this.sky.sun.scale.setScalar(s0 * (1 + Math.sin(t * Math.PI) * 0.16)));
        break;
      }
      case "moon": {
        const s0 = this.sky.moon.scale.x;
        void this.run(500, (t) => (this.sky.moon.scale.y = s0 * (1 - 0.85 * Math.sin(Math.PI * t))));
        break;
      }
      case "star":
        this.shootingStar(point);
        break;
      case "door":
        this.openDoor();
        break;
      case "car":
        if (tap?.act) {
          const act = tap.act;
          void this.run(tap.actMs ?? 1600, (t) => {
            act(t);
            this.shadowDirty = true;
          });
        }
        else hop(tap?.obj, 0.4);
        break;
      case "bell":
        void this.run(600, (t) => tap?.obj && (tap.obj.rotation.z = Math.sin(t * 60) * 0.04 * (1 - t)));
        this.ringAt(point);
        break;
      case "plane":
        // It runs its engine for a moment.
        if (this.plane) this.plane.throttle = 1;
        SKY_SOUND.engine();
        void this.run(1500, () => undefined).then(() => !this.inEffect && this.plane && (this.plane.throttle = 0));
        break;
      case "ball": {
        const away = new Vector2(this.ball.position.x - this.camera.position.x, this.ball.position.z - this.camera.position.z).normalize();
        this.ballV.set(away.x * 16 + away.y * 3, away.y * 16);
        break;
      }
      case "water":
        for (let i = 0; i < 3; i++) window.setTimeout(() => this.ringAt(point, true), i * 160);
        break;
      case "grass":
        this.ringAt(point.setY(0.08), true);
        break;
      default:
        if (tap?.obj) hop(tap.obj);
        else this.ringAt(point);
    }
    this.kick();
  }

  private openDoor() {
    const pivot = this.built?.doorPivot;
    if (!pivot) return;
    const r0 = pivot.userData.r0 ?? (pivot.userData.r0 = pivot.rotation.y);
    void this.run(1800, (t) => {
      const open = smooth(span(t, 0, 0.25)) * (1 - smooth(span(t, 0.7, 1)));
      pivot.rotation.y = r0 + (-1.5 - r0) * open;
      this.shadowDirty = true;
    });
  }

  private leaves(x: number, z: number, s: number) {
    const bits = [0, 1, 2, 3, 4].map((i) => {
      const m = piece((k) => k.m.use(i % 2 ? S.leaf : S.leafHi).ball(0, 0, 0, 0.32, 0.04, 0.2, 8, 4));
      this.scene.add(m);
      return m;
    });
    void this.run(1500, (t) =>
      bits.forEach((m, i) => {
        m.position.set(x + (i - 2) * 1.1 * s + Math.sin(t * 7 + i) * 0.7, (5.4 - t * 5.4) * s + 0.1, z + (2 + (i % 2)) * s);
        m.rotation.set(t * 5 + i, i, t * 6);
      })
    ).then(() =>
      bits.forEach((m) => {
        this.scene.remove(m);
        scrap(m);
      })
    );
  }

  private shootingStar(at: Vector3) {
    const s = new Sprite(new SpriteMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, rotation: -0.42 }));
    s.scale.set(26, 0.7, 1);
    this.scene.add(s);
    const right = new Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    void this.run(800, (t) => {
      s.position.copy(at).addScaledVector(right, t * 150).add(new Vector3(0, -t * 68, 0));
      (s.material as SpriteMaterial).opacity = Math.sin(t * Math.PI);
    }).then(() => {
      this.scene.remove(s);
      s.material.dispose();
    });
  }

  /** A thin ring: flat on the ground or water, or facing you. */
  private ringAt(at: Vector3, flat = false) {
    const m = new MeshBasicMaterial({ color: 0xfff6dc, transparent: true, depthWrite: false, opacity: 0 });
    const r = new Mesh(new RingGeometry(0.92, 1, 40), m);
    r.position.copy(at);
    if (flat) r.rotation.x = -Math.PI / 2;
    else r.lookAt(this.camera.position);
    this.scene.add(r);
    void this.run(700, (t) => {
      r.scale.setScalar(0.4 + ease(t) * (flat ? 3 : 1.6));
      m.opacity = 0.7 * (1 - t);
    }).then(() => {
      this.scene.remove(r);
      r.geometry.dispose();
      m.dispose();
    });
  }

  // ---------- The loop ----------

  private run(ms: number, step: (t: number) => void): Promise<void> {
    if (this.reduced || ms <= 0 || this.hurry) {
      step(1);
      this.kick();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.anims.push({ at: -1, ms, step, done: resolve });
      this.kick();
    });
  }

  /** Jump to the end of whatever is playing. */
  skip() {
    if (this.inEffect) {
      this.hurry = true;
      SKY_SOUND.hush();
    }
    this.stop();
  }

  private stop() {
    const all = this.anims;
    this.anims = [];
    for (const a of all) {
      a.step(1);
      a.done();
    }
    this.kick();
  }

  private kick() {
    this.lastDraw = 0;
  }

  private onVisible = () => {
    cancelAnimationFrame(this.raf);
    if (!document.hidden && !this.asleep) {
      this.lastTick = 0;
      this.pace.forget();
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  private shadowTick = 0;
  private usual = 17; // how long a picture usually takes here (ms)

  private frame = (now: number) => {
    if (this.disposed || this.asleep) return;
    this.raf = requestAnimationFrame(this.frame);
    if (this.town) this.growTown(Math.min(0.1, this.lastTick ? (now - this.lastTick) / 1000 : 0));
    const busy = !!this.town?.clear || this.anims.length > 0 || !!this.drag || this.ballV.lengthSq() > 0.01 || getDaylight().moving || this.boxMoving || this.coins.active || (!this.reduced && !this.tilt.equals(this.tiltTo));
    this.quiet = !busy && !this.inEffect;
    // Reduced motion: a picture now and then is enough, once the still one is finished (or a change would fade in for seconds).
    if (this.reduced && !busy && this.lastDraw && now - this.lastDraw < 250 && (this.quality !== "high" || this.resting.settled)) return;
    // A slow computer finishes one picture before it is asked for the next: a queue would hold up typing and taps.
    if (this.quality === "low" && this.waiting()) return;
    const since = this.lastTick ? now - this.lastTick : 0;
    // One slow picture never makes anything jump ahead; a device that is always slow sees it all, a little slower.
    this.usual += (Math.min(140, since || this.usual) - this.usual) * 0.08;
    const move = Math.min(since, Math.min(100, Math.max(34, this.usual * 1.3)));
    const dt = move / 1000;
    this.lastTick = now;
    this.boxDt = dt;
    this.step = this.reduced ? 0 : dt * this.timeScale;
    for (const a of [...this.anims]) {
      a.at = a.at < 0 ? 0 : a.at + move;
      const t = clamp01(a.at / a.ms);
      a.step(t);
      if (t >= 1) {
        const i = this.anims.indexOf(a);
        if (i >= 0) {
          this.anims.splice(i, 1);
          a.done();
        }
      }
    }
    if (!this.reduced) {
      this.clock += dt * this.timeScale;
      const t = this.clock;
      this.mats.tick(t);
      this.built?.tick?.(t);
      for (const { f } of this.made) f.tick?.(t);
      LUX.uTime.value = t;
      if (!this.resting.on) LUX.uMist.value.x += dt * this.timeScale * 0.004; // (too slow to see, and the kept picture has one mist)
      if (this.tiny && !this.entering) {
        // Slowly round, at its own pace again soon after a push.
        this.spin = Math.max(-2.2, Math.min(2.2, this.spin));
        this.spin += (0.075 - this.spin) * (1 - Math.exp(-dt * 1.6));
        if (!this.drag) this.yaw += this.spin * dt;
      } else this.land.tick(t);
      if (this.circuit && this.plane) {
        const c = this.circuit;
        if (c.tick(this.plane, dt * (c.last ? 1.8 : 1))) this.shadowDirty = true;
        else if (c.last) this.circuit = null;
        this.planeMove = { ...this.planeMove, bank: c.bank, climb: c.climb };
      }
      if (this.plane?.tick(t, dt * this.timeScale, this.planeMove.bank, this.planeMove.climb, this.planeMove.roll)) this.shadowDirty = true;
      // (It arrives, instead of coming closer for ever: only then does the camera rest.)
      const left = this.tilt.distanceTo(this.tiltTo);
      if (left > 0) this.tilt.lerp(this.tiltTo, Math.min(1, Math.max(1 - Math.exp(-dt * 5), (dt * 0.003) / left)));
      this.sky.tick(this.camera, this.quality === "low" ? 0 : dt * this.timeScale, false); // (on Low the clouds stay put, so the kept picture stays right)
    } else this.sky.tick(this.camera, 0, true);
    this.moveBall(dt);
    this.coins.marks = !!this.post?.gathers;
    this.coins.tick(this.reduced ? 0 : dt * this.timeScale);
    if (this.steered) this.steered = false;
    else this.placeCamera();
    const home = !!this.tiny;
    if (this.isles) this.isles.tick(this.clock, this.reduced ? 0 : dt * this.timeScale, this.page());
    if (!home && !this.settled && !this.reduced && !this.opts.quiet) {
      if (!busy && !this.inEffect && now - this.builtAt > 900) this.warm();
      else if (now - this.builtAt > 250) this.ask(1);
    }
    this.draw();
    if (this.quality === "low") {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    }
    if (home) this.pace.forget();
    else this.watch(now);
    // Between answers: the next buildings, a few milliseconds a picture.
    if (this.job && !home && ((!busy && !this.inEffect && now - this.builtAt > 300) || (this.due !== null && !this.stock.get(this.due)?.town))) this.work();
    this.lastDraw = now;
    this.canvas.dataset.drawn ??= String(Math.round(performance.now()));
    // Sharpness changes only while the camera rests, never inside an effect.
    if (!busy && !this.inEffect) {
      if (this.newStep) this.takeStep();
    }
  };

  private fence: WebGLSync | null = null;
  private waiting() {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (this.fence) {
      if (gl.getSyncParameter(this.fence, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost()) return true;
      gl.deleteSync(this.fence);
      this.fence = null;
    }
    return false;
  }
  private odd = false;
  private wet = false; // the water had its mirror in the last picture
  private step = 0; // seconds since the last picture, for people's feet
  private draw() {
    if (this.tiny && !this.entering) return this.drawTiny();
    const h = this.vh * this.fine;
    // How large things look decides which version of them is drawn: by the page's size, never by how sharp the canvas is.
    const px = (this.bare ? h : Math.max(h, this.vh * 1.5)) / (2 * Math.tan((this.camera.fov * DEG) / 2));
    const { land, camera } = this;
    if (land.root.visible) {
      land.crowds.town.hurry = this.inEffect ? 1.75 : 1;
      land.see(camera, this.thrift.moving && this.bare ? px * 0.2 : px, this.step);
      land.folk.tick(this.clock, this.step, camera, false, px);
      this.step = 0;
    }
    // Parked, it is a small thing on the grass; in the air it is the middle of the picture.
    this.plane?.look(!this.bare || this.inEffect > 0 || px / Math.max(1, camera.position.distanceTo(this.plane.root.position)) > 52);
    this.castShadows();
    const alone = [this.glows.points, this.pools.mesh, this.cones.mesh, this.coins.sparks, land.hulls.mesh];
    // (In the water lamps do have their glow: it is what makes the long streaks. The sky it works out itself.)
    const wet = [this.pools.mesh, land.smoke.points, this.cones.mesh, this.coins.sparks, ...this.sky.all];
    if (this.stale > 0 && land.root.visible) {
      this.stale--;
      this.resting.spoil();
      const b = this.built!;
      // (On Low the sky alone: the whole town six times over would stop a slow computer.)
      this.lux.reflect(this.scene, new Vector3(b.door.x, 6, b.door.z + 20), this.quality === "low" ? this.scene.children.filter((o) => o.visible && o !== this.sky.root) : alone);
    }
    if (land.root.visible) {
      this.near = this.quality === "high" && this.nearWater();
      // (Every other picture is enough for what the waves break up anyway.)
      if (!this.near || !this.wet || (this.odd = !this.odd)) land.mirror(this.renderer, this.scene, camera, this.vw * this.fine, this.vh * this.fine, this.near ? 0.42 : 0, this.plane && !this.inEffect ? [...wet, this.plane.root] : wet, 1 - clamp01((camera.position.y - 30) / 25));
    }
    this.wet = this.near;
    this.picture();
  }
  /** The river is mirrored only while it is close and in the picture. */
  private nearWater() {
    const now = this.land.now;
    if (!now) return false;
    const w = now.plan.water;
    const y = now.level;
    const p = this.camera.position;
    if (p.y > 55) return false;
    this.eye.setFromProjectionMatrix(this.eyeM.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    return [[-90, w.z, 90, w.z + w.w], ...now.plan.pools].some(([x0, z0, x1, z1]) => {
      if (Math.max(0, p.z - z1, z0 - p.z) > 75) return false;
      if (!this.eye.intersectsBox(this.bank.set(new Vector3(x0, y - 1, z0), new Vector3(x1, y, z1)))) return false;
      // (A box can touch the view's corner without showing. The mirror is dear, so look properly.)
      for (let i = 0; i <= 45; i++) for (let k = 0; k <= 4; k++) if (this.eye.containsPoint(this.probe.set(x0 + ((x1 - x0) * i) / 45, y, z0 + ((z1 - z0) * k) / 4))) return true;
      return false;
    });
  }
  private probe = new Vector3();
  private eye = new Frustum();
  private eyeM = new Matrix4();
  private bank = new Box3();
  private thrift = new Keep();
  private resting: Rest;
  /** What stands still, or its light, is not what it was. */
  private spoil() {
    this.thrift.spoil();
    this.resting.spoil();
  }
  /** What moves whenever it is in sight, and what lies over everything. */
  private loose(): Object3D[] {
    const { land, sky } = this;
    const c = land.crowds;
    const out: Object3D[] = [...sky.loose, land.folk.root, c.cars.root, c.wheels.root, c.moving.root, c.own.root, c.green.root, c.stirs.root, land.pads.mesh, land.water.mesh, land.falls.mesh, land.hulls.mesh, land.smoke.points, this.ball, this.glows.points, this.pools.mesh, this.cones.mesh, this.coins.sparks];
    if (this.near) out.push(land.banks);
    if (this.air) out.push(this.air.points);
    if (this.plane) out.push(this.plane.root);
    for (const { f } of this.made) if (f.movers) out.push(...f.movers);
    return out;
  }
  private near = false; // the river, close and in the picture
  private quiet = false; // nothing is happening that changes the whole picture

  /** The picture for this moment. Everything, or, while the camera rests, the kept picture and what moves. */
  private picture() {
    const { post, resting, renderer, scene, camera } = this;
    if (!post || this.quality !== "high" || this.photo) return this.paint();
    const was = resting.on;
    this.lens.copy(resting.lens);
    this.gaze.copy(resting.gaze);
    if (resting.ready(scene, camera, this.loose(), this.quiet)) {
      this.dots(this.density);
      resting.draw(renderer, scene, camera, this.offset, post);
      this.dots(this.fine);
    } else {
      if (was) post.carryOn(renderer, this.lens, this.gaze);
      if (!resting.own) this.paint();
      resting.prepare(renderer, scene, camera);
    }
  }
  private lens = new Matrix4();
  private gaze = new Matrix4();
  /** The plane flies along with the camera (steady.ts). */
  private rider(): Rider | null {
    if (!this.plane) return null;
    return (this.riding ??= { root: this.plane.root, box: this.plane.bounds() });
  }
  private riding: Rider | null = null;
  private paint() {
    if (this.post) this.post.render(this.renderer, this.scene, this.camera, this.offset, this.rider());
    else if (this.quality === "low" && !this.photo) this.thrift.draw(this.renderer, this.scene, this.camera, [this.land.folk.root]);
    else this.renderer.render(this.scene, this.camera);
  }

  /**
   * The pieces only a 100 or an 85 needs are drawn once, out of sight, while
   * nothing is happening: a slow machine would otherwise stop for a moment
   * the first time each one appears. One piece a picture.
   */
  private cold: Object3D[] | null = null;
  private effects() {
    return [...this.deck.children, ...(this.globe ? [this.globe] : []), ...this.rebuild.root.children, this.coins.mesh, this.pools.mesh, ...(this.land?.samples() ?? []), ...(this.built ? this.rebuild.prepare(this.built) : [])];
  }
  private asked = 0; // still being made
  private hot: Object3D[] = []; // made, and not yet drawn once
  private get settled() {
    return !this.hot.length && !this.asked && this.cold?.length === 0;
  }
  private ask(n: number) {
    this.cold ??= this.effects();
    for (let i = 0; i < n && this.cold.length; ) {
      const next = this.cold.pop()!;
      if (!next.parent) continue;
      i++;
      this.asked++;
      this.program(next)
        .catch(() => undefined)
        .finally(() => {
          this.asked--;
          this.hot.push(next);
          this.kick();
        });
    }
  }
  private warm() {
    // Programs come first, all asked for early and made side by side, away from the page: on a machine
    // that has never seen the game each one takes a good part of a second. A few askings a picture.
    this.ask(3);
    if (this.asked) return; // (while they are being made, even a finished one has to queue)
    const o = this.hot.shift();
    if (!o) return;
    if (!o.parent) return;
    if (o === this.plane?.root) this.plane.look(true); // (the full one is what flies)
    this.once(o);
  }
  /** Draws one thing once, where nobody sees it. */
  private once(o: Object3D) {
    const layer = 5;
    const was = o.visible;
    const hidden: Object3D[] = [];
    for (let a: Object3D | null = o.parent; a; a = a.parent)
      if (!a.visible) {
        a.visible = true;
        hidden.push(a);
      }
    const culled: Object3D[] = [];
    o.visible = true;
    const unseen: Object3D[] = [];
    o.traverse((c) => {
      if (!c.visible) {
        c.visible = true;
        unseen.push(c);
      }
      c.layers.enable(layer);
      if (c.frustumCulled) culled.push(c);
      c.frustumCulled = false;
    });
    this.sky.key.layers.enable(layer);
    this.camera.layers.set(layer);
    const count = (o as InstancedMesh).isInstancedMesh ? (o as InstancedMesh).count : -1;
    if (count === 0) (o as InstancedMesh).count = 1;
    // (Drawn over by the real picture straight after.)
    if (this.quality === "low") this.thrift.warm(this.renderer, this.scene, this.camera);
    else {
      this.renderer.setRenderTarget(this.post!.target);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.lux.warmMirror(this.scene, this.camera);
    }
    if (this.renderer.shadowMap.enabled) this.lux.warmShade(o);
    for (const c of unseen) c.visible = false;
    if (count === 0) (o as InstancedMesh).count = 0;
    this.camera.layers.set(0);
    for (const c of culled) c.frustumCulled = true;
    for (const a of hidden) a.visible = false;
    o.visible = was;
  }

  private moveBall(dt: number) {
    if (this.ballV.lengthSq() < 0.01) {
      this.ballV.set(0, 0);
      return;
    }
    const p = this.ball.position;
    const f = this.built?.foot ?? [-6, -6, 6, 3];
    p.x += this.ballV.x * dt;
    p.z += this.ballV.y * dt;
    // It bounces off the building's plot and stays near you.
    if (p.x > f[0] - 0.8 && p.x < f[2] + 0.8 && p.z > f[1] - 0.8 && p.z < f[3] + 0.8) {
      const dx = Math.min(p.x - f[0] + 0.8, f[2] + 0.8 - p.x);
      const dz = Math.min(p.z - f[1] + 0.8, f[3] + 0.8 - p.z);
      if (dx < dz) this.ballV.x *= -0.8;
      else this.ballV.y *= -0.8;
      p.x += this.ballV.x * dt * 2;
      p.z += this.ballV.y * dt * 2;
    }
    const lim = f[2] + 20;
    if (Math.abs(p.x) > lim) this.ballV.x = -Math.abs(this.ballV.x) * Math.sign(p.x);
    if (p.z > f[3] + 22 || p.z < f[1] - 14) this.ballV.y = -Math.abs(this.ballV.y) * Math.sign(p.z - f[3]);
    this.ballV.multiplyScalar(Math.pow(0.35, dt));
    this.ball.rotation.x += (this.ballV.y * dt) / 0.62;
    this.ball.rotation.z -= (this.ballV.x * dt) / 0.62;
    p.y = 0.62 + Math.abs(Math.sin(p.x * 0.6 + p.z * 0.6)) * Math.min(1, this.ballV.length() / 10) * 0.6;
    this.shadowDirty = true;
  }

  /** The share picture never shows a company's name: the cloth goes back on for the photo. */
  snapshot(): string {
    const b = this.built;
    const plate = this.opts.named ? null : this.plate;
    let extra: Group | null = null;
    if (plate) plate.visible = false;
    if (b && !this.opts.named && (!this.cloth || !this.cloth.visible)) extra = this.cloak(b);
    // A tall picture with the building in its middle, whatever shape the window is.
    this.photo = { w: 540, h: 960, density: 2, box: new DOMRect(0, 150, 540, 480) };
    this.boxAt = null;
    this.resize();
    this.draw();
    const url = this.canvas.toDataURL("image/jpeg", 0.93);
    this.photo = null;
    this.boxAt = null;
    if (extra && b) {
      b.group.remove(extra);
      scrap(extra);
    }
    if (plate) plate.visible = true;
    this.resize();
    this.draw();
    return url;
  }

  /** For the test scripts: what is being drawn. */
  stats() {
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    this.draw();
    const { calls, triangles } = this.renderer.info.render;
    this.renderer.info.autoReset = true;
    return { calls, triangles, quality: this.quality, density: this.density };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    for (const f of this.offs) f();
    document.documentElement.style.cursor = "";
    tellQuality(null);
    this.post?.dispose();
    this.rebuild.dispose();
    this.land?.dispose();
    this.tiny?.dispose();
    this.isles?.dispose();
    LUX.uGrow.value = 1e6;
    this.air?.dispose();
    this.heroes.dispose();
    this.upgrades.dispose();
    this.lux.dispose();
    this.cones.dispose();
    WEAR.lux = false;
    this.sky.dispose();
    this.glows.dispose();
    this.pools.dispose();
    scrap(this.scene);
    this.thrift.dispose();
    this.resting.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}

/** The company's name on the sign, drawn once the day is finished; it glows at night. */
function namePlate(name: string, s: Built["sign"]): Mesh {
  const W = 2048;
  const H = Math.round((W * s.h) / s.w);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
    let size = H * 0.66;
    const font = () => (g.font = `700 ${size}px -apple-system, "SF Pro Display", Inter, system-ui, sans-serif`);
    font();
    while (g.measureText(name).width > W * 0.88 && size > 24) {
      size -= 6;
      font();
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(255, 190, 60, 0.75)";
    g.shadowBlur = size * 0.2;
    g.fillStyle = "#123a8c";
    g.fillText(name, W / 2, H * 0.53);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 16;
  tex.minFilter = LinearFilter;
  tex.generateMipmaps = false;
  const m = new Mesh(new PlaneGeometry(s.w, s.h), new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  m.position.set(s.x, s.y + s.h / 2, s.z + 0.03);
  m.renderOrder = 2;
  return m;
}
