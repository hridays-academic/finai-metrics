// Phase 27: the sky and the light it gives, at any hour. A smooth dome with
// the sun, moon and stars, brick clouds, far hills, and one key light: the
// sun by day and the moon by night. The key light always comes a little from
// the viewer's side, so the front of your building is never in its own shade.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DirectionalLight,
  Group,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Camera,
  type Object3D,
  ZeroFactor,
} from "three";
import { bodies, dusk, type Daylight } from "../../lib/daylight";
import { Kit, S, litPane } from "./kit";
import { LIGHT, SHARED_GLSL, skyMaterial, type Materials } from "./materials";
import { PAT } from "./mesher";
import type { Place } from "./places/place";

const C = (h: number) => new Color(h);
// Day, night, and the two times between (Hriday's phase 26 colours, a touch richer).
const DAY = [C(0x1f6fd8), C(0x5fb0f2), C(0x9fd8fb)];
const NIGHT = [C(0x060b24), C(0x14205a), C(0x33418f)];
const DUSK = [C(0x3a2c86), C(0xd0528a), C(0xff8b3a)];
// The 100's own evening: deep blue overhead, violet, a warm line at the horizon.
const SHOW = [C(0x050828), C(0x1b1a63), C(0x74357a)];
const DAWN = [C(0x6d86d2), C(0xf5b0c8), C(0xffe3b0)];

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (a: number, b: number, t: number) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/**
 * The sun and the moon: round, shaded balls with hand-made pixels on them, 26
 * pixels across, each pixel's edge as sharp as the screen. `vP` runs from -1
 * to 1 across the ball itself; the quad is larger, to hold the glow.
 */
const BODY_VERT = `varying vec2 vP; uniform float uReach; void main(){ vP = position.xy * 2.0 * uReach;
  vec4 c = viewMatrix * vec4(modelMatrix[3].xyz + cameraPosition, 1.0); c.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)) * uReach; gl_Position = projectionMatrix * c; gl_Position.z = gl_Position.w * 0.99999; }`; // (behind everything solid, however far the mountains are)
const BODY_GLSL = `${SHARED_GLSL}
  varying vec2 vP; uniform float uOn; uniform vec3 uTone;
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  // The middle of the pixel this point is in.
  vec2 cell(vec2 p){ return (floor(p * 13.0) + 0.5) / 13.0; }
  void give(vec3 c, float a){ gl_FragColor = vec4((uPost > 0.5 ? c : toScreen(c)) * a, a); }`;
const SUN = `${BODY_GLSL}
  void main(){ float r = length(vP); float fw = fwidth(r);
    float ball = 1.0 - smoothstep(1.0 - fw, 1.0 + fw, r);
    vec2 q = cell(vP); float d = min(length(q), 0.999); float z = sqrt(1.0 - d * d);
    // Boiling a little, a few times a second.
    float t = uTime;
    float g = n2(q * 4.0 + vec2(t * 0.25, -t * 0.18)) * 0.6 + n2(q * 9.0 - t * 0.2) * 0.4;
    float k = z * 0.92 + g * 0.36 + 0.02;
    vec3 c = k > 0.92 ? vec3(1.0, 0.98, 0.8) : k > 0.76 ? vec3(1.0, 0.9, 0.46) : k > 0.58 ? vec3(1.0, 0.76, 0.2) : k > 0.4 ? vec3(1.0, 0.58, 0.1) : vec3(0.96, 0.4, 0.07);
    c = c * c * uTone * 1.6;
    // Warm glow in layers, then slow rays.
    float e = max(r - 1.0, 0.0);
    float glow = 0.55 * exp(-e * 3.2) + 0.2 * exp(-e * 1.1) + 0.2 * (1.0 - smoothstep(0.2, 0.24, e)) + 0.1 * (1.0 - smoothstep(0.62, 0.68, e));
    float an = atan(vP.y, vP.x) + uTime * 0.05;
    float w = fract(an / 6.28318 * 12.0); float long_ = mod(floor(an / 6.28318 * 12.0), 2.0) < 0.5 ? 2.5 : 1.7;
    float ray = smoothstep(0.5, 0.36, abs(w - 0.5) * (1.0 + e * 0.9)) * smoothstep(0.12, 0.3, e) * smoothstep(long_, 0.5, e);
    glow = (glow + ray * 0.2) * smoothstep(3.6, 2.2, r);
    vec3 halo = vec3(1.0, 0.82, 0.46) * uTone;
    float a = max(ball, glow * 0.75);
    give(mix(halo, c, ball), a * uOn); }`;
const MOON = `${BODY_GLSL}
  float crater(vec3 n, vec3 at, float s, vec3 L, inout float h){ vec3 c = normalize(at); float d = acos(clamp(dot(n, c), -1.0, 1.0)) / s; if (d > 1.25) return 1.0;
    float side = dot(normalize(n - c + 1e-4), L); h += d < 0.85 ? -side * 0.34 * d : d < 1.15 ? side * 0.3 : 0.0; return d < 0.85 ? 0.78 : 1.0; }
  void main(){ float r = length(vP); float fw = fwidth(r);
    float ball = 1.0 - smoothstep(1.0 - fw, 1.0 + fw, r);
    vec2 q = cell(vP); float d = min(length(q), 0.999); vec3 n = vec3(q, sqrt(1.0 - d * d));
    vec3 L = normalize(vec3(0.62, 0.42, 0.66)); float h = 0.0; float k = 1.0;
    k *= crater(n, vec3(0.32, 0.3, 0.9), 0.32, L, h); k *= crater(n, vec3(-0.1, -0.35, 0.9), 0.27, L, h); k *= crater(n, vec3(0.62, -0.25, 0.75), 0.2, L, h);
    k *= crater(n, vec3(-0.2, 0.42, 0.88), 0.17, L, h); k *= crater(n, vec3(0.2, -0.75, 0.62), 0.2, L, h); k *= crater(n, vec3(-0.6, 0.02, 0.8), 0.24, L, h); k *= crater(n, vec3(0.08, 0.04, 1.0), 0.1, L, h); k *= crater(n, vec3(0.3, 0.8, 0.5), 0.16, L, h);
    float sea = smoothstep(0.52, 0.6, n2(q * 2.3 + 4.0)); float grain = hash2(floor(vP * 13.0) + 31.0);
    float lit = dot(n, L) + h + (grain - 0.5) * 0.1;
    float s = lit > 0.72 ? 1.0 : lit > 0.46 ? 0.84 : lit > 0.24 ? 0.6 : lit > 0.06 ? 0.34 : 0.17;
    vec3 c = mix(vec3(0.3, 0.4, 0.78), vec3(1.0, 0.97, 0.88), s) * s * k * (1.0 - 0.17 * sea) * 1.15;
    float e = max(r - 1.0, 0.0);
    float glow = (0.34 * exp(-e * 2.6) + 0.12 * exp(-e * 0.9) + 0.07 * (1.0 - smoothstep(0.5, 0.56, e))) * smoothstep(2.6, 1.4, r);
    float a = max(ball, glow);
    give(mix(vec3(0.66, 0.77, 1.0), c, ball), a * uOn); }`;
/** From the moon, the Earth hangs where the moon would be: sea, land, ice and cloud, a line of thin air round it (phase 41). */
const EARTH = `${BODY_GLSL}
  void main(){ float r = length(vP); float fw = fwidth(r);
    float ball = 1.0 - smoothstep(1.0 - fw, 1.0 + fw, r);
    vec2 q = cell(vP); float d = min(length(q), 0.999); vec3 n = vec3(q, sqrt(1.0 - d * d));
    float a0 = uTime * 0.006; vec2 g = vec2(atan(n.x, n.z) + a0, asin(n.y));
    float land = n2(g * 2.1 + 3.0) * 0.62 + n2(g * 5.2 + 11.0) * 0.38;
    float white = n2(vec2(g.x * 2.6 + a0, g.y * 6.5) + 21.0) * 0.6 + n2(vec2(g.x * 6.0, g.y * 13.0) + 5.0) * 0.4;
    vec3 c = land > 0.54 ? (land > 0.66 ? vec3(0.62, 0.52, 0.3) : vec3(0.16, 0.46, 0.16)) : land > 0.5 ? vec3(0.1, 0.5, 0.72) : vec3(0.03, 0.2, 0.62);
    if (abs(n.y) > 0.86) c = vec3(0.92, 0.96, 1.0);
    if (white > 0.6) c = mix(c, vec3(1.0), 0.85);
    float lit = dot(n, normalize(vec3(0.62, 0.42, 0.66)));
    c *= lit > 0.55 ? 1.12 : lit > 0.28 ? 0.86 : lit > 0.06 ? 0.5 : 0.16;
    float e = max(r - 1.0, 0.0);
    float glow = (0.5 * exp(-e * 5.0) + 0.1 * exp(-e * 1.2)) * smoothstep(2.6, 1.3, r);
    give(mix(vec3(0.36, 0.66, 1.0), c, ball), max(ball, glow) * uOn); }`;

/** Something in the sky that always faces you, `size` across. */
function body(frag: string, size: number, reach: number): Mesh<PlaneGeometry, ShaderMaterial> {
  const m = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms: { ...LIGHT, uReach: { value: reach }, uOn: { value: 1 }, uTone: { value: new Color(1, 1, 1) } },
      vertexShader: BODY_VERT,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    })
  );
  m.userData.size = size;
  m.scale.setScalar(size);
  m.renderOrder = -8;
  m.frustumCulled = false;
  return m;
}

export interface SkyTap {
  obj: Object3D;
  kind: "sun" | "moon" | "cloud" | "star";
}

/** One cloud, about w wide, from bricks on a grid: two or three rounded heaps side by side, ends lifted off the flat base. */
export function cloud(seed: number, w: number): Group {
  const k = new Kit(seed);
  const white = { c: 0xffffff, r: 0.95, p: PAT.none };
  const U = 3.4; // one brick
  const n = Math.max(7, Math.round(w / U));
  const heaps = [
    [0.3 + k.rnd() * 0.14, 0.3, 3.6 + k.rnd() * 1.6],
    [0.68 + k.rnd() * 0.1, 0.25, 2.4 + k.rnd() * 1.6],
    [0.5, 0.52, 1.9],
  ];
  const top = (i: number, less: number) => {
    const t = (i + 0.5) / n;
    let h = 0;
    for (const [at, half, high] of heaps) h = Math.max(h, high * Math.sqrt(Math.max(0, 1 - ((t - at) / half) ** 2)));
    return Math.round(h - less);
  };
  for (let z = 0; z < 4; z++) {
    const less = z === 1 ? 0 : z === 2 ? 0.4 : 1.2;
    for (let y = 0; y < 6; y++) {
      let from = -1;
      for (let i = 0; i <= n; i++) {
        const inside = i < n && top(i, less) > y && !(y === 0 && (i === 0 || i === n - 1 || z === 0 || z === 3));
        if (inside && from < 0) from = i;
        if (!inside && from >= 0) {
          k.box((from - n / 2) * U, y * U, (z - 2) * U, (i - from) * U, U, U, white, { bev: 0.5, shade: 0 });
          from = -1;
        }
        if (inside && top(i, less) === y + 1) k.cyl((i + 0.5 - n / 2) * U, (y + 1) * U, (z - 1.5) * U, U * 0.31, U * 0.2, white, { seg: 12 });
      }
    }
  }
  return k.finish({ town: true, shadow: false }).group;
}

/** Light on top of light, leaving the picture's last number alone (post.ts reads there what may glow). */
const ADD = { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } as const;

export class Sky {
  readonly root = new Group();
  readonly key = new DirectionalLight(0xffffff, 1);
  readonly sun: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly moon: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly clouds: Group[] = [];
  readonly starDir: Vector3[] = [];
  readonly keyDir = new Vector3(0, 1, 0);
  private dome: Mesh;
  private domeMat: ShaderMaterial;
  private stars: Points;
  private starMat: ShaderMaterial;
  private bodies: Mesh<PlaneGeometry, ShaderMaterial>[] = [];
  private cloudFog = { value: 0.3 };
  private low = 0; // a tall screen shows less sky at the top, so the sun and moon hang lower
  private cloudMat: ShaderMaterial;
  /** 0 to 1: pull the sky towards dusk for the 100's fireworks, whatever the hour. */
  deepen = 0;

  private tones = { day: DAY, night: NIGHT, dusk: DUSK, dawn: DAWN };
  private past = 1;
  private meadow = 0x9aa877;
  /** Another place's sky: its own colours where it has them, and fewer or more clouds. */
  wear(own: Place["sky"] = {}) {
    for (const k of ["day", "night", "dusk", "dawn"] as const) if (own[k]) this.tones[k] = own[k].map(C);
    if (own.ground) this.meadow = own.ground;
    if (own.below) this.domeMat.defines = { ...this.domeMat.defines, BELOW: "" };
    this.clouds.forEach((c, i) => (c.visible = i < (own.clouds ?? 9)));
    this.few = own.clouds ?? 9;
    this.lift = own.lift ?? 0;
    this.past = own.past ?? 1;
    this.airless = !!own.airless;
    LIGHT.uAir.value = own.airless ? 0 : 1;
    this.under = !!own.under;
    this.cave = !!own.cave;
    if (own.aurora || own.under) {
      this.domeMat.defines = own.under ? { UNDER: "" } : { AURORA: "" };
      this.domeMat.needsUpdate = true;
    }
    if (own.under) {
      // From below, the sun is a patch of light on the water, with no edge.
      this.sun.material.fragmentShader = SUN.replace("give(mix(halo, c, ball), a * uOn);", "float s = exp(-r * r * 0.55) * 0.5 + exp(-r * r * 2.4) * 0.45; give(vec3(0.74, 1.0, 0.98) * uTone, s * smoothstep(4.4, 2.6, r) * uOn);");
      this.sun.material.needsUpdate = true;
    }
    if (own.cave) {
      this.sun.material.fragmentShader = SUN.replace("give(mix(halo, c, ball), a * uOn);", "float s = exp(-r * r * 0.7) * 0.42 + exp(-r * r * 3.0) * 0.5; give(vec3(1.0, 0.94, 1.0) * uTone, s * smoothstep(4.4, 2.6, r) * uOn);");
      this.sun.material.needsUpdate = true;
      this.starMat.fragmentShader = this.starMat.fragmentShader.replace("vec3(0.9, 0.94, 1.0)", "vec3(0.5, 1.0, 0.9)");
      this.starMat.needsUpdate = true;
    }
    if (own.airless) {
      this.moon.material.fragmentShader = EARTH;
      this.moon.material.needsUpdate = true;
      this.moon.userData.size = 84;
      // A hard white sun: a thin bright rim and four fine rays, no haze.
      this.sun.material.fragmentShader = SUN.replace(/float glow = 0\.55[^;]*;/, "float glow = 0.7 * exp(-e * 7.0) + 0.05 * exp(-e * 2.0);").replace("glow = (glow + ray * 0.2)", "glow = (glow + ray * 0.07)").replace("vec3 halo = vec3(1.0, 0.82, 0.46)", "vec3 halo = vec3(1.0, 0.95, 0.84)");
      this.sun.material.needsUpdate = true;
    }
    for (const c of this.clouds) (c.position.x *= this.past), (c.position.z *= this.past), c.scale.multiplyScalar(this.past);
  }
  /** How many of the clouds this sky has. */
  few = 9;
  private lift = 0;
  private airless = false;
  private under = false;
  private cave = false;

  constructor(mats: Materials) {
    LIGHT.uAir.value = 1; // (shared by every world: the last one may have been the Moon)
    this.key.layers.enableAll(); // (a pass that couldn't see the lamp would need every program a second time)
    this.domeMat = skyMaterial();
    this.dome = new Mesh(new SphereGeometry(1, 32, 20), this.domeMat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.dome.userData.behind = true; // (keep.ts)
    this.root.add(this.dome);

    // Stars, each with its own size and its own slow twinkle.
    let seed = 9;
    const r = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed % 100000) / 100000;
    };
    const n = 520;
    const pos = new Float32Array(n * 3);
    const a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const az = r() * Math.PI * 2;
      const el = Math.asin(0.03 + 0.95 * r());
      const v = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
      if (i % 14 === 0) this.starDir.push(v.clone());
      v.multiplyScalar(900).toArray(pos, i * 3);
      a[i * 2] = i % 14 === 0 ? 3.4 : 1.1 + r() * 1.5;
      a[i * 2 + 1] = r() * 6.28;
    }
    const sg = new BufferGeometry();
    sg.setAttribute("position", new BufferAttribute(pos, 3));
    sg.setAttribute("a", new BufferAttribute(a, 2));
    this.starMat = new ShaderMaterial({
      uniforms: { ...LIGHT, uOn: { value: 0 }, uPx: { value: 1 } },
      vertexShader: "attribute vec2 a; uniform float uPx; uniform float uTime; varying float vA; void main(){ vA = 0.6 + 0.4 * sin(uTime * 0.9 + a.y); gl_PointSize = a.x * uPx * 1.25; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position.z = gl_Position.w * 0.99999; }",
      fragmentShader: "uniform float uOn; uniform float uDim; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.9, 0.94, 1.0), smoothstep(1.0, 0.2, d) * vA * uOn * uDim); }",
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.stars = new Points(sg, this.starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -9;
    this.root.add(this.stars);

    this.sun = body(SUN, 58, 4.6);
    this.moon = body(MOON, 62, 3.4);
    for (const m of [this.sun, this.moon]) {
      this.bodies.push(m);
      this.root.add(m);
    }

    // Clouds: white toy bricks in three storeys, with studs. They keep their own thin haze.
    this.cloudMat = mats.town.clone();
    this.cloudMat.uniforms = { ...mats.town.uniforms, uFogMax: this.cloudFog };
    this.cloudMat.userData.extra = { CLOUD: "" };
    this.cloudMat.defines = { ...this.cloudMat.defines, CLOUD: "" };
    mats.adopt(this.cloudMat);
    for (let i = 0; i < 9; i++) {
      const g = cloud(100 + i * 7, 34 + r() * 30);
      g.traverse((o) => {
        if (o instanceof Mesh) o.material = this.cloudMat;
      });
      const far = i % 3;
      g.position.set(-480 + i * 118 + r() * 40, 120, -330 - far * 90);
      g.userData.high = 0.4 + ((i * 5) % 9) * 0.06 + r() * 0.06; // how far up the open sky it floats
      g.userData.speed = 1.4 + r() * 1.4;
      g.scale.setScalar(1.05 + far * 0.25);
      this.root.add(g);
      this.clouds.push(g);
    }
    this.key.castShadow = true;
    this.root.add(this.key, this.key.target);
  }

  /** What moves up there, all but the sky itself. */
  get loose(): Object3D[] {
    return this.root.children.filter((o) => o !== this.dome && o !== this.key && o !== this.key.target);
  }
  /** Everything up there that is drawn. */
  get all(): Object3D[] {
    return this.root.children.filter((o) => o !== this.key && o !== this.key.target);
  }
  get cloudMaterial() {
    return this.cloudMat;
  }

  /** The sun and moon keep their size on any screen; stars keep theirs at any density. */
  fit(fov: number, px: number, portrait: boolean) {
    this.low = portrait ? 0.24 : 0.17; // clear of the header and the time label
    const k = (Math.tan((fov * Math.PI) / 360) / Math.tan((34 * Math.PI) / 360)) * (portrait ? 0.72 : 1);
    for (const s of this.bodies) s.scale.setScalar((s.userData.size as number) * k);
    this.starMat.uniforms.uPx.value = px * (this.airless ? 1.7 : this.cave ? 1.5 : 1);
  }

  /**
   * Set everything for a moment of the day. `az` is where the camera stands
   * around the building, `up` how many degrees of open sky show above the
   * horizon, `hf` the width of the view.
   */
  set(d: Daylight, mats: Materials, az: number, up: number, hf: number, away = 60, exposure = 1) {
    let p = d.p;
    if (this.deepen > 0) p = p + (Math.max(p, 0.84) - p) * this.deepen;
    const du = dusk(p);
    const dawn = d.path === "toDay" && this.deepen === 0;
    const { day: DAY, night: NIGHT } = this.tones;
    const glow = dawn ? this.tones.dawn : this.tones.dusk;
    const w = dawn ? Math.min(1, Math.sqrt(du) * 1.2) : du;
    const mix = (i: number, out: Color) => out.copy(DAY[i]).lerp(NIGHT[i], smooth(0, 1, p)).lerp(glow[i], w * (0.42 + 0.27 * i) * (1 - this.deepen)).lerp(SHOW[i], this.deepen * (d.p > 0.8 ? 0.55 : 0.9));
    mix(0, LIGHT.uTop.value);
    mix(1, LIGHT.uMid.value);
    mix(2, LIGHT.uHor.value);
    LIGHT.uNight.value = p;
    LIGHT.uExp.value = exposure * (1 + 0.12 * p);
    LIGHT.uFogNear.value = away + 150 - 70 * du;
    LIGHT.uFogFar.value = away + 900 - (dawn ? 340 : 160) * du - 80 * p;
    LIGHT.uFogMax.value = 0.94;
    this.cloudFog.value = 0.26 + 0.42 * p + 0.2 * du;

    for (const c of this.clouds) c.position.y = 8 + Math.tan(((c.userData.high + this.lift) * up * Math.PI) / 180) * (away * 0.8 - c.position.z);
    const b = bodies({ ...d, p });
    b.sun[1] += this.low * (1 - Math.min(1, b.sun[1]));
    b.moon[1] += this.low * (1 - Math.min(1, b.moon[1]));
    if (this.low < 0.2) b.moon[0] += 0.07; // beside the time label, not behind it
    if (this.airless) b.moon = [0.86, 0.36]; // seen from the moon, the Earth never moves
    const place = (at: [number, number], ...s: Object3D[]) => {
      const a = az - (at[0] - 0.5) * hf * 0.86;
      const el = (((1 - at[1]) / 0.84) * up * Math.PI) / 180;
      const v = new Vector3(-Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el));
      for (const x of s) {
        x.position.copy(v).multiplyScalar(880);
        x.visible = at[1] < 1.3;
      }
      return v;
    };
    const sv = place(b.sun, this.sun);
    const mv = place(b.moon, this.moon);
    (this.sun.material.uniforms.uTone.value as Color).set(0xffffff).lerp(C(dawn ? 0xffc9a0 : 0xff8440), du * 0.8);
    this.sun.material.uniforms.uOn.value = 1;
    this.moon.visible = this.moon.visible && this.deepen < 0.02 && !this.under && !this.cave;
    this.moon.material.uniforms.uOn.value = this.airless ? 1 : smooth(0.35, 0.8, p);
    LIGHT.uSunDir.value.copy(p < 0.62 ? sv : mv);
    LIGHT.uSunGlow.value.set(dawn ? 0xffc8a0 : 0xff8a40).multiplyScalar(du * 1.5 * (1 - this.deepen * 0.8)).add(C(0xffe9b8).multiplyScalar(0.34 * (1 - p))).add(C(0x9db8ff).multiplyScalar(0.3 * smooth(0.6, 1, p)));
    if (this.airless) LIGHT.uSunGlow.value.multiplyScalar(0.12); // no air to glow
    this.starMat.uniforms.uOn.value = this.under ? 0 : this.cave ? 0.75 + 0.25 * p : this.airless ? 0.85 + 0.15 * p : smooth(0.5, 0.95, p);

    // The key light. Its side follows the sun (left at sunset, right at
    // sunrise) or the moon; the two hand over while both are faint.
    const sunK = smooth(0.62, 0.34, p);
    const moonK = smooth(0.6, 0.9, p);
    const isSun = sunK >= moonK;
    const side = isSun ? (dawn ? 0.95 - 1.7 * (1 - p) : -0.78 - 0.2 * smooth(0, 0.5, p)) : -0.72;
    const high = isSun ? 0.68 - 0.36 * smooth(0, 0.5, p) : 0.72;
    const right = new Vector3(Math.cos(az), 0, -Math.sin(az));
    const toMe = new Vector3(Math.sin(az), 0, Math.cos(az));
    this.keyDir.set(0, high, 0).addScaledVector(right, side).addScaledVector(toMe, 0.5).normalize();
    LIGHT.uKeyDir.value.copy(this.keyDir);
    const sunCol = C(0xffe4b4).lerp(C(dawn ? 0xffc59a : 0xff8a45), smooth(0.04, 0.45, p));
    LIGHT.uKeyCol.value.copy(isSun ? sunCol : C(0xa9c0ff)).multiplyScalar(isSun ? 1.62 * sunK + 0.02 : 0.56 * moonK + 0.02);
    // Light from the whole sky and back up from the ground.
    LIGHT.uAmb.value = 0.5 + 0.12 * du + 0.5 * smooth(0.45, 1, p);
    LIGHT.uGround.value.set(this.meadow).lerp(C(0x2b3b66), smooth(0.1, 0.9, p)).multiplyScalar(0.8);
    LIGHT.uGround.value.lerp(C(dawn ? 0xc9a08a : 0xa86a58), du * 0.35);
    mats.rimHero.value = 0.62 * smooth(0.25, 0.85, p);
    mats.rimTown.value = 0.24 * smooth(0.25, 0.85, p);
  }

  /** Up where the air runs out (0 to 1): black overhead, and stars at any hour. */
  space(k: number) {
    if (k === LIGHT.uSpace.value) return;
    if (!LIGHT.uSpace.value) this.starsWere = this.starMat.uniforms.uOn.value as number;
    LIGHT.uSpace.value = k;
    this.starMat.uniforms.uOn.value = this.starsWere + (1 - this.starsWere) * k;
  }
  private starsWere = 0;

  /** Follow the camera, and let clouds drift. */
  tick(camera: Camera, dt: number, still: boolean) {
    this.dome.position.copy(camera.position);
    if (still) return;
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 520 * this.past) c.position.x = -520 * this.past;
    }
  }

  dispose() {
    this.dome.geometry.dispose();
    this.domeMat.dispose();
    this.stars.geometry.dispose();
    this.starMat.dispose();
    this.cloudMat.dispose();
    for (const s of this.bodies) {
      s.geometry.dispose();
      s.material.dispose();
    }
  }
}

/** Soft round lights at lamps and windows, one draw call for all of them. */
export class Glows {
  readonly points: Points;
  private mat: ShaderMaterial;
  private geo = new BufferGeometry();
  constructor() {
    this.mat = new ShaderMaterial({
      uniforms: { ...LIGHT, uScale: { value: 400 }, uGain: { value: 1 } },
      vertexShader: "attribute float size; attribute vec3 colr; uniform float uScale; uniform float uNight; varying vec3 vC; void main(){ vC = colr * smoothstep(0.12, 0.4, uNight); vec4 m = viewMatrix * vec4(position, 1.0); gl_PointSize = min(size * uScale / max(-m.z, 1.0), 320.0); gl_Position = projectionMatrix * m; gl_Position.z -= 0.0006 * gl_Position.w; }",
      fragmentShader: `${SHARED_GLSL} uniform float uGain; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 5.5) - 0.004; a = max(a, 0.0); gl_FragColor = vec4(vC * a * uGain * uDim, 1.0); }`,
      transparent: true,
      depthWrite: false,
      ...ADD,
    });
    this.points = new Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  set(list: { p: Vector3; size?: number; c?: number }[]) {
    const n = list.length;
    const pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const col = new Float32Array(n * 3);
    const c = new Color();
    list.forEach((l, i) => {
      l.p.toArray(pos, i * 3);
      size[i] = l.size ?? 5;
      c.set(l.c ?? 0xffb860).toArray(col, i * 3);
    });
    this.geo.setAttribute("position", new BufferAttribute(pos, 3));
    this.geo.setAttribute("size", new BufferAttribute(size, 1));
    this.geo.setAttribute("colr", new BufferAttribute(col, 3));
    this.geo.setDrawRange(0, n);
    this.points.visible = n > 0;
  }
  /** One of them has moved. */
  move(i: number, p: Vector3) {
    const a = this.geo.getAttribute("position") as BufferAttribute;
    a.setXYZ(i, p.x, p.y, p.z);
    a.needsUpdate = true;
  }
  fit(heightPx: number, fov: number, gain: number) {
    this.mat.uniforms.uScale.value = heightPx / (2 * Math.tan((fov * Math.PI) / 360));
    this.mat.uniforms.uGain.value = gain;
  }
  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

/** Pools of warm light on the ground under street lamps. One draw. */
export class Pools {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  constructor() {
    const mat = new ShaderMaterial({
      uniforms: { ...LIGHT },
      vertexShader: "attribute vec2 at; varying vec2 vP; varying vec2 vC; uniform float uNight; void main(){ vP = position.xz; vC = at; gl_Position = uNight < 0.12 ? vec4(2.0) : projectionMatrix * viewMatrix * vec4(position, 1.0); gl_Position.z -= 0.0004 * gl_Position.w; }",
      fragmentShader: `${SHARED_GLSL} varying vec2 vP; varying vec2 vC; void main(){ float d = clamp(length(vP - vC) / 5.6, 0.0, 1.0); float a = (1.0 - d * d) * (1.0 - d * d) * (0.35 + 0.65 / (1.0 + d * d * 6.0)); gl_FragColor = vec4(vec3(1.0, 0.62, 0.26) * a * 0.2 * smoothstep(0.12, 0.5, uNight) * uDim, 1.0); }`,
      transparent: true,
      depthWrite: false,
      ...ADD,
    });
    this.mesh = new Mesh(new BufferGeometry(), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  set(lamps: Vector3[]) {
    const pos: number[] = [];
    const at: number[] = [];
    for (const l of lamps) {
      if (l.y < 2.5 || l.y > 12) continue;
      const R = 5.8;
      for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) {
        pos.push(l.x + a * R, 0.13, l.z + b * R);
        at.push(l.x, l.z);
      }
    }
    this.mesh.geometry.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    this.mesh.geometry.setAttribute("at", new BufferAttribute(new Float32Array(at), 2));
    this.mesh.visible = pos.length > 0;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Hills with woods and farms on them, and behind them mountains built in steps, with snow. */
export function farLand(k: Kit) {
  let seed = 5;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed % 100000) / 100000;
  };
  const hill = (x: number, z: number, rx: number, h: number, c: number) => {
    k.m.use({ c, r: 0.95, p: PAT.leaf }).ball(x, -2, z, rx, h, rx * 0.7, 30, 10, 0);
    // Where a point of the hill is, on the side facing us.
    const on = (u: number, v: number): [number, number, number] => {
      const px = u * 0.9;
      const pz = v * 0.8;
      return [x + px * rx, -2 + h * Math.sqrt(Math.max(0, 1 - px * px - pz * pz)), z + pz * rx * 0.7];
    };
    for (let i = 0; i < 34; i++) {
      // Trees gather in woods.
      const wood = i % 4;
      const [tx, ty, tz] = on(-0.7 + wood * 0.45 + (r() - 0.5) * 0.3, 0.1 + r() * 0.6);
      const s = 2.6 + r() * 2;
      k.m.use(i % 3 ? S.leafDark : S.pine, 0.2).cyl(tx, ty - 1, tz, s, s * 2.3, 6, 0.2);
    }
    for (let i = 0; i < 3; i++) {
      const [hx, hy, hz] = on(-0.55 + i * 0.5 + r() * 0.2, 0.45 + r() * 0.3);
      k.box(hx - 3.5, hy - 1, hz, 7, 4.5, 5, i % 2 ? S.white : S.cream, { bev: 0 });
      k.pitched(hx - 3.5, hy + 3.5, hz, 7, 3, 5, i % 2 ? S.roofRed : S.roof, S.white, 0.6);
      k.m.use(litPane(0.3 + 0.2 * r())).quad([hx - 2, hy + 0.6, hz + 5.05], [hx - 0.4, hy + 0.6, hz + 5.05], [hx - 0.4, hy + 2.4, hz + 5.05], [hx - 2, hy + 2.4, hz + 5.05]);
      k.m.use(litPane(0.3 + 0.3 * r())).quad([hx + 0.6, hy + 0.6, hz + 5.05], [hx + 2.2, hy + 0.6, hz + 5.05], [hx + 2.2, hy + 2.4, hz + 5.05], [hx + 0.6, hy + 2.4, hz + 5.05]);
    }
  };
  hill(-300, -430, 190, 20, 0x7fb56a);
  hill(-90, -520, 220, 24, 0x8fbf7c);
  hill(170, -480, 200, 21, 0x7db36c);
  hill(400, -420, 210, 22, 0x86b974);
  hill(-520, -330, 180, 20, 0x76ac66);
  hill(620, -300, 190, 19, 0x78ae68);
  // Two ranges, each a row of steps: a lit side, a shaded side, snow above a wavy line.
  const range = (z: number, peaks: readonly (readonly [number, number, number])[], lit: number, dark: number, snowAt: number, U: number) => {
    const high = (x: number) => {
      let best = 6;
      let side = 0;
      for (const [px, ph, pw] of peaks) {
        const d = Math.abs(x - px) / pw;
        const v = ph * (1 - d) + Math.sin(x * 0.043 + px) * 6 + Math.sin(x * 0.019) * 7;
        if (v > best) {
          best = v;
          side = x < px ? 1 : -1;
        }
      }
      return [Math.round(best / U) * U, side];
    };
    for (let x = -1100; x < 1100; x += U) {
      const [h0, side] = high(x);
      const snow = snowAt + Math.round(Math.sin(x * 0.11) * 1.4) * U;
      const rock = Math.min(h0, snow);
      k.m.use({ c: side >= 0 ? lit : dark, r: 1, p: PAT.none }).box(x, -4, z, U, rock + 4, 8, 0);
      // Ledges: every few steps down, the other shade shows through.
      for (let y = U * 2; y < rock - U; y += U * 3) if (Math.sin(x * 0.07 + y * 0.9) > 0.45) k.m.use({ c: side >= 0 ? dark : lit, r: 1, p: PAT.none }).box(x, y, z + 0.6, U, U, 8, 0);
      if (h0 > snow) k.m.use({ c: side >= 0 ? 0xffffff : 0xcddcf2, r: 0.9, p: PAT.none }).box(x, snow, z, U, h0 - snow, 8, 0);
    }
  };
  range(-1010, [[-760, 96, 190], [-430, 122, 210], [-120, 88, 170], [190, 132, 220], [520, 104, 190], [820, 118, 200]], 0x8ea9cc, 0x6f8ab4, 66, 7);
  range(-900, [[-880, 60, 170], [-560, 52, 150], [-260, 70, 190], [60, 50, 160], [380, 66, 180], [700, 56, 170]], 0x86ab9c, 0x688f86, 999, 6);
}
