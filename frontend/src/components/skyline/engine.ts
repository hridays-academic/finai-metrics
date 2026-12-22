// Skyline's 3D pixel scene (phase 22). Loaded only with the game (a dynamic
// import), so no other page waits for Three.js (MIT).
//
// - Rendered at a low resolution and scaled up with hard pixel edges
//   (image-rendering: pixelated); glow is stepped in bands, not a smooth blur.
// - Phase 24: no background (the garden shows through); the model stands
//   on a studded lawn plate; sun or moon key light, a sky fill and a light
//   from behind for a bright edge, all following lib/daylight; studs,
//   seams and brick-to-brick colour. Windows glow gold at night. A fixed three-quarter camera; a drag
//   turns the model a little and it settles back.
// - Nothing loops while you think: a frame is drawn only when something
//   changes (an animation, a drag, the clock's lamp, a resize).
// - Reduced motion: every effect jumps to its final frame.
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NearestFilter,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
  type Material,
} from "three";
import { COLOURS, model, type BuildOpts, type Model, type Vox } from "./voxels";
import { dusk, getDaylight, onDaylight } from "../../lib/daylight";

const MAX = 7000;
const FOV = 30;
const AZIMUTH = (36 * Math.PI) / 180;
const ELEVATION = (21 * Math.PI) / 180;
const STALL_AZIMUTH = (18 * Math.PI) / 180;

// Phase 24: the stud style. Each block face carries a thin seam and a soft
// bevel (a lit top-left edge, a shaded bottom-right); top faces get a round
// stud. Our own design: no maker's logo on the studs, no figures.
function brickTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 8;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ececec";
  g.fillRect(0, 0, 8, 8);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 8, 1);
  g.fillRect(0, 0, 1, 8);
  g.fillStyle = "#b4b4b4";
  g.fillRect(0, 7, 8, 1);
  g.fillRect(7, 0, 1, 8);
  const t = new CanvasTexture(c);
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  return t;
}

// A soft round shadow under the model, where it meets the lawn.
function contactTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  r.addColorStop(0, "rgba(10,20,40,0.55)");
  r.addColorStop(0.6, "rgba(10,20,40,0.22)");
  r.addColorStop(1, "rgba(10,20,40,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

const hash3 = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
const THIN = new Set([COLOURS.wheel, COLOURS.ink, COLOURS.dark, COLOURS.frame, COLOURS.frame2, COLOURS.spoke]);
const lerpHex = (a: number, b: number, t: number) => new Color(a).lerp(new Color(b), t);

type Anim = { start: number; dur: number; step: (t: number) => void; done?: () => void };

const ease = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

// A banded glow: four flat rings, so light reads as pixels too.
function bandTexture(rgb: string): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const bands = [
    [16, 0.08],
    [12, 0.16],
    [8, 0.3],
    [4, 0.55],
  ] as const;
  for (const [r, a] of bands) {
    g.fillStyle = `rgba(${rgb},${a})`;
    g.beginPath();
    for (let y = -r; y < r; y++) {
      const w = Math.round(Math.sqrt(r * r - y * y));
      g.rect(16 - w, 16 + y, w * 2, 1);
    }
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  return t;
}

class VoxLayer {
  mesh: InstancedMesh;
  mirror: InstancedMesh;
  count = 0;
  constructor(geo: BoxGeometry, mat: Material, mirrorMat: Material, cast: boolean) {
    this.mesh = new InstancedMesh(geo, mat, MAX);
    this.mesh.castShadow = cast;
    this.mesh.receiveShadow = true;
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mirror = new InstancedMesh(geo, mirrorMat, MAX);
    this.mirror.instanceMatrix = this.mesh.instanceMatrix;
    this.mirror.count = 0;
    this.mirror.frustumCulled = false;
    const c = new Color(0);
    for (let i = 0; i < MAX; i++) this.mesh.setColorAt(i, c);
    this.mirror.instanceColor = this.mesh.instanceColor;
  }
  put(i: number, x: number, y: number, z: number, s = 1) {
    const a = this.mesh.instanceMatrix.array as Float32Array;
    const o = i * 16;
    a[o] = s; a[o + 1] = 0; a[o + 2] = 0; a[o + 3] = 0;
    a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = 0; a[o + 9] = 0; a[o + 10] = s; a[o + 11] = 0;
    a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
  }
  colour(i: number, c: number | Color) {
    this.mesh.setColorAt(i, typeof c === "number" ? new Color(c) : c);
  }
  setCount(n: number) {
    this.count = n;
    this.mesh.count = n;
    this.mirror.count = n;
  }
  flag() {
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

interface Placed {
  model: Model;
  // Per layer, the voxels in instance order.
  solid: Vox[];
  win: Vox[];
  gold: Vox[];
  lamp: Vox[];
  winLit: number[]; // 0..1 per window
}

export interface EngineOptions {
  reduced: boolean;
  onSlow?: () => void;
}

// SwiftShader, llvmpipe and other software renderers: the weak-device case.
function softwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

export class SkylineEngine {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.5, 2000);
  private root = new Group(); // turns with a drag
  private mirrorRoot = new Group();
  private solid: VoxLayer;
  private win: VoxLayer;
  private gold: VoxLayer;
  private lamp: VoxLayer;
  private neighbours = new Group();
  private sparks: InstancedMesh;
  private sparkState: { p: Vector3; v: Vector3; born: number; life: number }[] = [];
  private ball: Mesh;
  private ballPos = new Vector3();
  private burst: Sprite;
  private halo: Sprite;
  private lampGlow: Sprite;
  private rays: Group;
  private sweep: Mesh;
  private shutter: Mesh;
  private key: DirectionalLight;
  private rim: DirectionalLight;
  private hemi: HemisphereLight;
  private studs: InstancedMesh;
  private maxStuds: number;
  private contact: Mesh;
  private night = 1;
  private offDay: () => void = () => {};
  private placed: Placed | null = null;
  private anims: Anim[] = [];
  private raf = 0;
  private yaw = 0;
  private dist = 60;
  private target = new Vector3(0, 6, 0);
  // Phase 24: the stall faces you more, so the bicycle reads side on.
  private azimuth = AZIMUTH;
  private host: HTMLElement;
  private reduced: boolean;
  private onSlow?: () => void;
  private frameTimes: number[] = [];
  private lastFrame = 0;
  private slowReported = false;
  // Phase 23: a lighter mode (no shadows, fewer pixels) for software
  // rendering and slow frames, tried before falling back to stills.
  private light = false;
  private ro: ResizeObserver;
  private lampLevel = 1;
  private lampWarn = false;
  private disposed = false;
  canvas: HTMLCanvasElement;

  constructor(host: HTMLElement, opts: EngineOptions) {
    this.host = host;
    this.reduced = opts.reduced;
    this.onSlow = opts.onSlow;
    this.renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: "low-power", preserveDrawingBuffer: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true; // switched off below in the light mode
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    this.light = softwareGl(this.renderer.getContext());
    if (this.light) this.renderer.shadowMap.enabled = false;
    this.canvas.className = "skyline-canvas";
    host.appendChild(this.canvas);
    // Phase 24: no background; the garden shows through.

    const geo = new BoxGeometry(1, 1, 1);
    const mirrorMat = () => new MeshBasicMaterial({ transparent: true, opacity: 0.5, side: DoubleSide, depthWrite: false });
    const brick = brickTexture();
    this.solid = new VoxLayer(geo, new MeshStandardMaterial({ roughness: 0.72, metalness: 0.02, map: brick }), mirrorMat(), true);
    this.win = new VoxLayer(geo, new MeshBasicMaterial({ toneMapped: false }), mirrorMat(), false);
    this.gold = new VoxLayer(geo, new MeshStandardMaterial({ roughness: 0.32, metalness: 0.75, emissive: new Color(0x3a2600), map: brick }), mirrorMat(), true);
    this.lamp = new VoxLayer(geo, new MeshBasicMaterial({ toneMapped: false }), mirrorMat(), false);
    for (const l of [this.solid, this.win, this.gold, this.lamp]) {
      this.root.add(l.mesh);
      this.mirrorRoot.add(l.mirror);
    }
    // The reflection: the same instances, upside down under the floor (y = -1.5).
    this.mirrorRoot.scale.y = -1;
    this.mirrorRoot.position.y = -3;
    this.scene.add(this.root);
    // Phase 23: the reflection is off (it doubled the work; software rendering
    // at 1440 ran at 20 fps). The mirror layers stay unattached.
    this.root.add(this.neighbours);

    // Studs on every top face: one instanced mesh, fewer and simpler on phones.
    const phone = typeof window !== "undefined" && window.innerWidth < 760;
    this.maxStuds = this.light ? 1200 : phone ? 2200 : 4200;
    this.studs = new InstancedMesh(
      new CylinderGeometry(0.3, 0.3, 0.22, this.light || phone ? 8 : 12),
      new MeshStandardMaterial({ roughness: 0.6, metalness: 0.02 }),
      this.maxStuds
    );
    this.studs.count = 0;
    this.studs.frustumCulled = false;
    this.studs.receiveShadow = true;
    this.root.add(this.studs);
    this.contact = new Mesh(new CircleGeometry(1, 24), new MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false }));
    this.contact.rotation.x = -Math.PI / 2;
    this.contact.position.y = -0.47;
    this.contact.renderOrder = 2;
    this.root.add(this.contact);

    this.key = new DirectionalLight(0xffdcae, 3.4);
    this.key.castShadow = !this.light;
    this.key.shadow.mapSize.set(512, 512);
    this.key.shadow.bias = -0.0008;
    this.key.shadow.radius = 3;
    this.scene.add(this.key);
    this.scene.add(this.key.target);
    this.hemi = new HemisphereLight(0x8a93a8, 0x1a1410, 1.1);
    this.scene.add(this.hemi);
    // A light from behind: a bright edge that separates the model from the garden.
    this.rim = new DirectionalLight(0xffffff, 1);
    this.scene.add(this.rim);
    this.scene.add(this.rim.target);

    this.halo = new Sprite(new SpriteMaterial({ map: bandTexture("255,196,110"), transparent: true, opacity: 0.09, blending: AdditiveBlending, depthWrite: false }));
    this.scene.add(this.halo);
    this.burst = new Sprite(new SpriteMaterial({ map: bandTexture("255,214,120"), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
    this.root.add(this.burst);
    this.lampGlow = new Sprite(new SpriteMaterial({ map: bandTexture("255,206,130"), transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false }));
    this.root.add(this.lampGlow);

    this.rays = new Group();
    const rayMat = new MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
    for (let i = 0; i < 6; i++) {
      const r = new Mesh(new PlaneGeometry(1.6, 70), rayMat);
      r.rotation.z = (i / 6) * Math.PI;
      this.rays.add(r);
    }
    this.scene.add(this.rays);

    this.sweep = new Mesh(new PlaneGeometry(3, 80), new MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
    this.root.add(this.sweep);
    this.shutter = new Mesh(new BoxGeometry(4, 4, 0.4), new MeshStandardMaterial({ color: 0x4a4d55, roughness: 0.7 }));
    this.shutter.visible = false;
    this.root.add(this.shutter);

    this.sparks = new InstancedMesh(new BoxGeometry(0.45, 0.45, 0.45), new MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }), 48);
    this.sparks.count = 0;
    this.sparks.frustumCulled = false;
    this.root.add(this.sparks);

    this.ball = new Mesh(new SphereGeometry(1.1, 8, 6), new MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.45, metalness: 0.2, emissive: new Color(0x4a3000), flatShading: true }));
    this.ball.castShadow = true;
    this.root.add(this.ball);

    this.setDaylight(getDaylight().p);
    this.offDay = onDaylight((d) => {
      this.setDaylight(d.p);
      this.draw();
    });
    this.canvas.addEventListener("pointerdown", this.onDown);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  // ---------- Drawing on demand ----------

  private kick() {
    if (this.raf || this.disposed) return;
    this.lastFrame = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.disposed) return;
    if (this.lastFrame && this.anims.length) {
      this.frameTimes.push(now - this.lastFrame);
      if (!this.slowReported && this.frameTimes.length >= 20) {
        const recent = this.frameTimes.slice(-20).sort((a, b) => a - b);
        if (recent[10] > 30 && !this.light) {
          this.goLight();
        } else if (recent[10] > 48) {
          this.slowReported = true;
          this.onSlow?.();
        }
      }
    }
    this.lastFrame = now;
    const live = this.anims;
    this.anims = [];
    for (const a of live) {
      if (!a.start) a.start = now;
      const t = clamp01((now - a.start) / a.dur);
      a.step(t);
      if (t < 1) this.anims.push(a);
      else a.done?.();
    }
    this.updateSparks(now);
    this.renderer.render(this.scene, this.camera);
    if (this.anims.length || this.sparkState.length) this.raf = requestAnimationFrame(this.frame);
  };

  private draw() {
    this.kick();
  }

  private goLight() {
    this.light = true;
    this.frameTimes = [];
    this.key.castShadow = false;
    this.renderer.shadowMap.enabled = false;
    this.resize();
  }

  private run(dur: number, step: (t: number) => void): Promise<void> {
    // Disposed (e.g. slow frames switched to stills mid-upgrade): finish at
    // once, so whatever awaits the animation carries on.
    if (this.reduced || this.disposed) {
      step(1);
      this.draw();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.anims.push({ start: 0, dur, step, done: resolve });
      this.kick();
    });
  }

  /** A tap skips whatever is playing: every animation jumps to its last frame. */
  skip() {
    const live = this.anims;
    this.anims = [];
    for (const a of live) {
      a.step(1);
      a.done?.();
    }
    this.sparkState = [];
    this.sparks.count = 0;
    this.draw();
  }

  get busy() {
    return this.anims.length > 0;
  }

  resize() {
    const r = this.host.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    // About 200 rows of pixels whatever the screen, so the grid stays chunky.
    const scale = Math.max(2, Math.round(h / (this.light ? 150 : 200)));
    this.renderer.setSize(Math.ceil(w / scale), Math.ceil(h / scale), false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.place();
    this.draw();
  }

  // ---------- The camera ----------

  private fitDistance(m: Model) {
    const [w, h, d] = m.size;
    const radius = 0.5 * Math.sqrt(w * w + h * h + d * d);
    const vfov = (FOV * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * this.camera.aspect);
    return (radius / Math.sin(Math.min(vfov, hfov) / 2)) * 0.98;
  }

  private place() {
    const az = this.azimuth;
    const dir = new Vector3(Math.sin(az) * Math.cos(ELEVATION), Math.sin(ELEVATION), Math.cos(az) * Math.cos(ELEVATION));
    this.camera.position.copy(this.target).addScaledVector(dir, this.dist);
    this.camera.lookAt(this.target);
    this.root.rotation.y = this.yaw;
    const low = dusk(getDaylight().p);
    this.key.position.set(this.target.x + 45, this.target.y + 70 * (1 - 0.55 * low), this.target.z + 38);
    this.key.target.position.copy(this.target);
    this.rim.position.copy(this.target).addScaledVector(dir, -60).add(new Vector3(0, 40, 0));
    this.rim.target.position.copy(this.target);
    const span = this.placed ? Math.max(...this.placed.model.size) : 20;
    const cam = this.key.shadow.camera;
    cam.left = cam.bottom = -span;
    cam.right = cam.top = span;
    cam.far = 300;
    cam.updateProjectionMatrix();
    this.halo.position.copy(this.target).addScaledVector(dir, -span * 0.6);
    this.halo.scale.setScalar(span * 2.6);
    this.rays.position.copy(this.target).addScaledVector(dir, -span * 0.5);
    this.rays.lookAt(this.camera.position);
  }

  // ---------- The building ----------

  private load(o: BuildOpts): Placed {
    const m = model(o);
    const p: Placed = { model: m, solid: [], win: [], gold: [], lamp: [], winLit: [] };
    for (const v of m.vox) {
      if (v.k === "glow" || v.k === "glass") p.win.push(v);
      else if (v.k === "gold") p.gold.push(v);
      else if (v.k === "lamp") p.lamp.push(v);
      else p.solid.push(v);
    }
    // Windows light one by one from the ground up.
    p.win.sort((a, b) => a.y - b.y || a.x - b.x || a.z - b.z);
    p.winLit = p.win.map((v) => (v.c === COLOURS.lit ? 1 : 0));
    return p;
  }

  private writeLayer(layer: VoxLayer, vox: Vox[], pos?: (v: Vox, i: number) => [number, number, number, number]) {
    const vary = layer === this.solid;
    vox.forEach((v, i) => {
      const [x, y, z, s] = pos ? pos(v, i) : [v.x, v.y, v.z, 1];
      layer.put(i, x, y, z, s);
      // Small colour differences from brick to brick.
      layer.colour(i, vary ? new Color(v.c).multiplyScalar(0.93 + 0.12 * hash3(v.x, v.y, v.z)) : v.c);
    });
    layer.setCount(vox.length);
    layer.flag();
  }

  private windowColour(v: Vox, lit: number) {
    // By day an unlit window shows the sky and a lit one is pale; at night unlit is dark and lit glows warm.
    const n = this.night;
    const off = lerpHex(v.k === "glass" ? 0x7fa6c9 : 0x6f8aa6, v.k === "glass" ? COLOURS.glass : COLOURS.unlit, n);
    return off.lerp(lerpHex(0xffe7ad, COLOURS.lit, n), lit);
  }

  /** Phase 24: the light on the building follows the garden's (p: 0 day, 1 night). */
  setDaylight(p: number) {
    const du = dusk(p);
    this.night = clamp01((p - 0.55) / 0.35);
    const key = lerpHex(0xfff1d8, 0xa9bcff, p).lerp(new Color(0xffa066), du * 0.6);
    this.key.color.copy(key);
    this.key.intensity = 2.9 + (1.6 - 2.9) * p - 0.8 * du;
    this.hemi.color.copy(lerpHex(0xcfe6ff, 0x42519a, p));
    this.hemi.groundColor.copy(lerpHex(0x6aa457, 0x1d3038, p));
    this.hemi.intensity = 1.35 + (1.15 - 1.35) * p;
    this.rim.color.copy(lerpHex(0xfff6e6, 0x9fb6ff, p));
    this.rim.intensity = 1.2 + (1.0 - 1.2) * p;
    this.halo.material.opacity = 0.09 * this.night;
    this.lampGlow.visible = this.night > 0.2;
    if (this.placed) {
      this.paintWindows();
      this.paintLamp();
    }
    this.place();
  }

  private paintWindows() {
    const p = this.placed;
    if (!p) return;
    p.win.forEach((v, i) => this.win.colour(i, this.windowColour(v, p.winLit[i])));
    this.win.flag();
  }

  private paintLamp() {
    const p = this.placed;
    if (!p) return;
    const bright = new Color(this.lampWarn ? 0xff9b4a : COLOURS.lamp);
    const dim = new Color(0x2a2118);
    const c = dim.lerp(bright, 0.25 + 0.75 * this.lampLevel);
    p.lamp.forEach((_, i) => this.lamp.colour(i, c));
    this.lamp.flag();
    const [x, y, z] = p.model.lamp;
    this.lampGlow.position.set(x, y, z);
    this.lampGlow.scale.setScalar(3 + 3 * this.lampLevel);
    this.lampGlow.material.opacity = 0.08 + 0.4 * this.lampLevel;
  }

  // A stud on every top face of a solid, gold or leaf block.
  private placeStuds(m: Model | null) {
    if (!m) {
      this.studs.count = 0;
      return;
    }
    const filled = new Set(m.vox.map((v) => `${v.x},${v.y},${v.z}`));
    const a = this.studs.instanceMatrix.array as Float32Array;
    const c = new Color();
    let n = 0;
    for (const v of m.vox) {
      if (n >= this.maxStuds) break;
      if (v.k === "glow" || v.k === "glass" || v.k === "lamp") continue;
      if (THIN.has(v.c)) continue; // wheels, frames and ink: thin parts stay smooth
      if (filled.has(`${v.x},${v.y + 1},${v.z}`)) continue;
      a.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v.x, v.y + 0.61, v.z, 1], n * 16);
      c.set(v.c).multiplyScalar(1.04 + 0.06 * hash3(v.x, v.y, v.z));
      this.studs.setColorAt(n, c);
      n++;
    }
    this.studs.count = n;
    this.studs.instanceMatrix.needsUpdate = true;
    if (this.studs.instanceColor) this.studs.instanceColor.needsUpdate = true;
    const [w, , d] = m.size;
    this.contact.scale.set(w * 0.62, d * 0.62, 1);
  }

  private restBall() {
    const p = this.placed;
    if (!p) return;
    const [x, , z] = p.model.front;
    this.ballPos.set(x + 2, 0.6, z);
    this.ball.position.copy(this.ballPos);
  }

  /** Show a stage at once (no animation). */
  show(o: BuildOpts, litAll = false) {
    const p = this.load(o);
    if (litAll) p.winLit = p.winLit.map(() => 1);
    this.placed = p;
    this.writeLayer(this.solid, p.solid);
    this.writeLayer(this.gold, p.gold);
    this.writeLayer(this.lamp, p.lamp);
    this.writeLayer(this.win, p.win);
    this.paintWindows();
    this.paintLamp();
    this.shutter.visible = false;
    this.burst.material.opacity = 0;
    this.halo.material.opacity = 0.09;
    this.placeStuds(p.model);
    this.dist = this.fitDistance(p.model);
    this.target.set(0, p.model.size[1] * 0.46, 0);
    this.azimuth = o.stage === 0 ? STALL_AZIMUTH : AZIMUTH;
    this.neighbours.clear();
    this.restBall();
    this.place();
    this.draw();
  }

  setBall(colour: string) {
    (this.ball.material as MeshStandardMaterial).color.set(colour);
    this.draw();
  }

  // The garden is the sky now (phase 24); kept so callers need not change.
  setEra(_year: number) {
    this.draw();
  }

  /** The clock: the lamp slowly dims (1 = full, 0 = out). One soft change at 5 seconds. */
  setLamp(level: number, warn: boolean) {
    this.lampLevel = clamp01(level);
    this.lampWarn = warn;
    this.paintLamp();
    this.draw();
  }

  // ---------- Radiance: how each tier looks (about 1 s) ----------

  radiance(tier: number): Promise<void> {
    const p = this.placed;
    if (!p) return Promise.resolve();
    const n = p.win.length;
    const start = p.winLit.slice();
    const [dx, dy, dz] = p.model.door;
    if (tier === 0) {
      this.burst.position.set(dx, dy + 2, dz + 0.5);
      this.spawnSparks(26, dx, dy + 1, dz);
      return this.run(1100, (t) => {
        this.burst.scale.setScalar(4 + 26 * ease(clamp01(t / 0.55)));
        // Phase 23: some glow stays after a 100 until the next upgrade.
        this.burst.material.opacity = t < 0.55 ? 0.9 : 0.9 - 0.62 * ((t - 0.55) / 0.45);
        const ray = (this.rays.children[0] as Mesh).material as MeshBasicMaterial;
        ray.opacity = 0.16 * Math.sin(Math.PI * t);
        this.rays.rotation.z = t * 0.35;
        for (let i = 0; i < n; i++) p.winLit[i] = Math.max(start[i], clamp01(t * 2.2 - (i / n) * 1.2));
        this.paintWindows();
      });
    }
    if (tier === 1) {
      const top = p.model.size[1];
      this.spawnSparks(8, dx, dy + 1, dz);
      return this.run(1000, (t) => {
        p.win.forEach((v, i) => (p.winLit[i] = Math.max(start[i], clamp01((t * (top + 4) - v.y) / 3))));
        this.halo.material.opacity = 0.09 + (t < 0.5 ? 0.24 * t : 0.12 - 0.04 * (t - 0.5) / 0.5) ;
        this.paintWindows();
      });
    }
    if (tier === 2) {
      return this.run(700, (t) => {
        for (let i = 0; i < n; i += 2) p.winLit[i] = Math.max(start[i], 0.75 * ease(t));
        this.paintWindows();
      });
    }
    if (tier === 3) {
      const i = Math.floor(n / 2);
      return this.run(600, (t) => {
        // On, off, on: one flicker, then it stays (never more than 3 flashes a second).
        p.winLit[i] = t < 0.2 ? 1 : t < 0.45 ? start[i] : 1;
        this.paintWindows();
      });
    }
    // Shop shut: the shutter rolls down gently.
    this.shutter.visible = true;
    this.shutter.position.set(dx, 0, dz + 0.3);
    return this.run(900, (t) => {
      this.shutter.scale.y = Math.max(0.02, ease(t));
      this.shutter.position.y = 4 - 2 * ease(t) - 0.5;
    });
  }

  private spawnSparks(n: number, x: number, y: number, z: number) {
    if (this.reduced) return;
    const now = performance.now();
    for (let i = 0; i < n && this.sparkState.length < 48; i++)
      this.sparkState.push({
        p: new Vector3(x + (Math.random() - 0.5) * 4, y + Math.random() * 2, z + Math.random()),
        v: new Vector3((Math.random() - 0.5) * 3, 5 + Math.random() * 6, (Math.random() - 0.5) * 2),
        born: now + Math.random() * 300,
        life: 900 + Math.random() * 500,
      });
  }

  private updateSparks(now: number) {
    if (!this.sparkState.length) return;
    this.sparkState = this.sparkState.filter((s) => now - s.born < s.life);
    const a = this.sparks.instanceMatrix.array as Float32Array;
    this.sparkState.forEach((s, i) => {
      const age = Math.max(0, now - s.born) / 1000;
      const sc = Math.max(0, 1 - (age * 1000) / s.life);
      const o = i * 16;
      a.fill(0, o, o + 16);
      a[o] = a[o + 5] = a[o + 10] = sc;
      // Snapped to half-voxels, so sparks move on the pixel grid.
      a[o + 12] = Math.round((s.p.x + s.v.x * age) * 2) / 2;
      a[o + 13] = Math.round((s.p.y + s.v.y * age - 1.2 * age * age) * 2) / 2;
      a[o + 14] = Math.round((s.p.z + s.v.z * age) * 2) / 2;
      a[o + 15] = 1;
    });
    this.sparks.count = this.sparkState.length;
    this.sparks.instanceMatrix.needsUpdate = true;
  }

  // ---------- The upgrade: the signature moment (about 1.5 s) ----------

  upgrade(next: BuildOpts, opts: { lit: number; sweep: boolean }): Promise<void> {
    const from = this.placed;
    const to = this.load(next);
    // The lit share: grand stages light every window, plain ones about 40%.
    to.winLit = to.win.map((_, i) => (opts.lit >= 1 ? 1 : (i * 7) % 10 < opts.lit * 10 ? 1 : 0));
    if (this.reduced || !from) {
      this.show(next);
      this.placed!.winLit = to.winLit;
      this.paintWindows();
      return Promise.resolve();
    }
    const H = Math.max(from.model.size[1], to.model.size[1]);
    const R = Math.max(from.model.size[0], to.model.size[0]) * 0.6;
    const rand = (i: number, k: number) => {
      const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    const cloud = (i: number): [number, number, number] => {
      const a = rand(i, 1) * Math.PI * 2;
      const r = R * (0.5 + rand(i, 2) * 0.7);
      return [Math.cos(a) * r, H * (0.45 + rand(i, 3) * 0.75), Math.sin(a) * r];
    };
    const roof = from.model.roof;
    const distA = this.dist;
    const distB = this.fitDistance(to.model);
    const tyA = this.target.y;
    const tyB = to.model.size[1] * 0.46;
    const azA = this.azimuth;
    const azB = next.stage === 0 ? STALL_AZIMUTH : AZIMUTH;
    const fromLayers: [VoxLayer, Vox[]][] = [[this.solid, from.solid], [this.gold, from.gold], [this.win, from.win], [this.lamp, from.lamp]];
    const toLayers: [VoxLayer, Vox[]][] = [[this.solid, to.solid], [this.gold, to.gold], [this.win, to.win], [this.lamp, to.lamp]];
    let phase = 0;
    const total = 1500;
    this.placeStuds(null);
    return this.run(total, (t) => {
      const ms = t * total;
      // 1. The ball drops onto the roof.
      if (ms < 300) {
        const k = easeIn(ms / 300);
        this.ball.position.set(roof[0], roof[1] + 14 * (1 - k) + 1, roof[2]);
      }
      // 2. The building bursts into its blocks, which swirl up.
      if (ms >= 300 && ms < 700) {
        const k = ease((ms - 300) / 400);
        let idx = 0;
        for (const [layer, vox] of fromLayers) {
          vox.forEach((v, i) => {
            const c = cloud(idx + i);
            const spin = k * 1.4;
            const x = v.x + (c[0] - v.x) * k;
            const z = v.z + (c[2] - v.z) * k;
            const cs = Math.cos(spin), sn = Math.sin(spin);
            layer.put(i, x * cs - z * sn, v.y + (c[1] - v.y) * k, x * sn + z * cs, 1 - 0.35 * k);
          });
          idx += vox.length;
          layer.flag();
        }
        this.ball.position.y = roof[1] + 1 - 6 * k;
      }
      // 3. They rebuild as the next stage from the ground; the camera pulls back to fit.
      if (ms >= 700) {
        if (phase < 2) {
          phase = 2;
          this.placed = to;
          for (const [layer, vox] of toLayers) {
            this.writeLayer(layer, vox);
            layer.setCount(vox.length);
          }
          to.winLit = to.winLit.map((v) => v);
          to.win.forEach((v, i) => this.win.colour(i, this.windowColour(v, 0)));
          this.win.flag();
          this.paintLamp();
          this.shutter.visible = false;
        }
        let idx = 0;
        for (const [layer, vox] of toLayers) {
          vox.forEach((v, i) => {
            const delay = 700 + (v.y / H) * 260;
            const k = ease(clamp01((ms - delay) / 260));
            const c = cloud(idx + i + 5000);
            const spin = (1 - k) * 1.4;
            const x = c[0] + (v.x - c[0]) * k;
            const z = c[2] + (v.z - c[2]) * k;
            const cs = Math.cos(spin), sn = Math.sin(spin);
            layer.put(i, x * cs - z * sn, c[1] + (v.y - c[1]) * k, x * sn + z * cs, 0.65 + 0.35 * k);
          });
          idx += vox.length;
          layer.flag();
        }
        const kc = ease(clamp01((ms - 700) / 550));
        this.dist = distA + (distB - distA) * kc;
        this.target.y = tyA + (tyB - tyA) * kc;
        this.azimuth = azA + (azB - azA) * kc;
        this.place();
        const [fx, , fz] = to.model.front;
        this.ball.position.set(fx + 2, 0.6 + 6 * (1 - kc), fz);
      }
      // 4. The windows light one by one.
      if (ms >= 1150) {
        const k = clamp01((ms - 1150) / 330);
        const n = to.win.length;
        to.win.forEach((v, i) => this.win.colour(i, this.windowColour(v, to.winLit[i] * clamp01(k * 1.6 - (i / n) * 0.6))));
        this.win.flag();
      }
      // The grand version ends with a gold sweep.
      if (opts.sweep && ms >= 1200) {
        const k = clamp01((ms - 1200) / 300);
        const w = to.model.size[0];
        this.sweep.position.set(-w / 2 + w * k, to.model.size[1] / 2, to.model.size[2] / 2 + 0.6);
        (this.sweep.material as MeshBasicMaterial).opacity = 0.35 * Math.sin(Math.PI * k);
      }
      if (t >= 1) {
        this.placeStuds(to.model);
        (this.sweep.material as MeshBasicMaterial).opacity = 0;
        to.win.forEach((v, i) => this.win.colour(i, this.windowColour(v, to.winLit[i])));
        this.win.flag();
        this.restBall();
      }
    });
  }

  // ---------- The ending: the camera pulls back as the building slides into your street ----------

  street(others: BuildOpts[]): Promise<void> {
    const p = this.placed;
    if (!p) return Promise.resolve();
    this.neighbours.clear();
    let x = -p.model.size[0] / 2 - 4;
    const geo = new BoxGeometry(1, 1, 1);
    const mat = new MeshStandardMaterial({ roughness: 0.85, metalness: 0.04 });
    const winMat = new MeshBasicMaterial({ toneMapped: false });
    let width = p.model.size[0];
    for (const o of others.slice(-6).reverse()) {
      const m = model(o);
      x -= m.size[0] / 2;
      const solid = m.vox.filter((v) => v.k !== "glow" && v.k !== "glass" && v.k !== "lamp");
      const win = m.vox.filter((v) => v.k === "glow" || v.k === "glass");
      for (const [list, mt, cast] of [[solid, mat, true], [win, winMat, false]] as const) {
        const im = new InstancedMesh(geo, mt, list.length);
        im.castShadow = cast;
        im.receiveShadow = true;
        list.forEach((v, i) => {
          const a = im.instanceMatrix.array as Float32Array;
          a.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v.x + x, v.y, v.z, 1], i * 16);
          im.setColorAt(i, new Color(v.k === "glow" || v.k === "glass" ? ((i * 3) % 5 < 2 ? COLOURS.lit : COLOURS.unlit) : v.c));
        });
        this.neighbours.add(im);
      }
      x -= m.size[0] / 2 + 3;
      width += m.size[0] + 3;
    }
    const left = x;
    const centre = (left + p.model.size[0] / 2) / 2;
    const distA = this.dist;
    const distB = this.dist * Math.max(1, width / Math.max(1, p.model.size[0])) * 0.8 + 10;
    const offset = 26;
    const solids: [VoxLayer, Vox[]][] = [[this.solid, p.solid], [this.gold, p.gold], [this.win, p.win], [this.lamp, p.lamp]];
    const tx = this.target.x;
    this.placeStuds(null);
    return this.run(1600, (t) => {
      if (t >= 1) this.placeStuds(p.model);
      const k = ease(t);
      const slide = offset * (1 - ease(clamp01(t * 1.3)));
      for (const [layer, vox] of solids) {
        vox.forEach((v, i) => layer.put(i, v.x + slide, v.y, v.z, 1));
        layer.flag();
      }
      this.ball.position.x = p.model.front[0] + 2 + slide;
      this.dist = distA + (distB - distA) * k;
      this.target.x = tx + (centre - tx) * k;
      this.place();
    });
  }

  // ---------- Dragging turns the model a little; it settles back ----------

  private onDown = (e: PointerEvent) => {
    if (this.anims.length) {
      this.skip();
      return;
    }
    const x0 = e.clientX;
    const yaw0 = this.yaw;
    const move = (ev: PointerEvent) => {
      this.yaw = Math.max(-0.5, Math.min(0.5, yaw0 + (ev.clientX - x0) * 0.006));
      this.place();
      this.draw();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const from = this.yaw;
      void this.run(600, (t) => {
        this.yaw = from * (1 - ease(t));
        this.place();
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  snapshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL("image/png");
  }

  dispose() {
    this.disposed = true;
    this.offDay();
    const live = this.anims;
    this.anims = [];
    for (const a of live) a.done?.();
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onDown);
    this.renderer.dispose();
    this.canvas.remove();
  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
