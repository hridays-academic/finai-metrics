// Phase 27: the sky and the light it gives, at any hour. A smooth dome with
// the sun, moon and stars, brick clouds, far hills, and one key light: the
// sun by day and the moon by night. The key light always comes a little from
// the viewer's side, so the front of your building is never in its own shade.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  LinearFilter,
  Mesh,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  type Camera,
} from "three";
import { bodies, dusk, type Daylight } from "../../lib/daylight";
import { Kit, S } from "./kit";
import { LIGHT, SHARED_GLSL, skyMaterial, type Materials } from "./materials";
import { PAT } from "./mesher";

const C = (h: number) => new Color(h);
// Day, night, and the two times between (Hriday's phase 26 colours, a touch richer).
const DAY = [C(0x1f6fd8), C(0x5fb0f2), C(0xcdeafc)];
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

function disc(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (g) draw(g, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearFilter;
  t.generateMipmaps = false;
  return t;
}
const radial = (stops: [number, string][]) => (g: CanvasRenderingContext2D, s: number) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (const [o, c] of stops) r.addColorStop(o, c);
  g.fillStyle = r;
  g.fillRect(0, 0, s, s);
};

export interface SkyTap {
  obj: Sprite | Group;
  kind: "sun" | "moon" | "cloud" | "star";
}

export class Sky {
  readonly root = new Group();
  readonly key = new DirectionalLight(0xffffff, 1);
  readonly sun: Sprite;
  readonly sunGlow: Sprite;
  readonly sunRays: Sprite;
  readonly moon: Sprite;
  readonly moonGlow: Sprite;
  readonly clouds: Group[] = [];
  readonly starDir: Vector3[] = [];
  readonly keyDir = new Vector3(0, 1, 0);
  private dome: Mesh;
  private domeMat: ShaderMaterial;
  private stars: Points;
  private starMat: ShaderMaterial;
  private sprites: Sprite[] = [];
  private cloudFog = { value: 0.3 };
  private cloudMat: ShaderMaterial;
  /** 0 to 1: pull the sky towards dusk for the 100's fireworks, whatever the hour. */
  deepen = 0;

  constructor(mats: Materials) {
    this.domeMat = skyMaterial();
    this.dome = new Mesh(new SphereGeometry(1, 32, 20), this.domeMat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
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
      vertexShader: "attribute vec2 a; uniform float uPx; uniform float uTime; varying float vA; void main(){ vA = 0.6 + 0.4 * sin(uTime * 0.9 + a.y); gl_PointSize = a.x * uPx * 1.25; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
      fragmentShader: "uniform float uOn; uniform float uDim; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.9, 0.94, 1.0), smoothstep(1.0, 0.2, d) * vA * uOn * uDim); }",
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.stars = new Points(sg, this.starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -9;
    this.root.add(this.stars);

    const spr = (tex: CanvasTexture, size: number, add = false) => {
      const m = new SpriteMaterial({ map: tex, transparent: true, fog: false, depthWrite: false, toneMapped: false });
      if (add) m.blending = AdditiveBlending;
      const s = new Sprite(m);
      s.scale.setScalar(size);
      s.userData.size = size;
      s.renderOrder = -8;
      this.sprites.push(s);
      this.root.add(s);
      return s;
    };
    this.sunGlow = spr(disc(256, radial([[0, "rgba(255,240,190,0.75)"], [0.25, "rgba(255,226,150,0.28)"], [0.6, "rgba(255,220,140,0.07)"], [1, "rgba(255,220,140,0)"]])), 330, true);
    this.sunRays = spr(
      disc(256, (g, s) => {
        g.translate(s / 2, s / 2);
        g.fillStyle = "rgba(255,236,170,0.85)";
        for (let i = 0; i < 12; i++) {
          g.rotate(Math.PI / 6);
          g.beginPath();
          g.roundRect(-s * 0.012, -s * 0.46, s * 0.024, s * (i % 2 ? 0.09 : 0.14), s * 0.012);
          g.fill();
        }
      }),
      150
    );
    this.sunRays.visible = false;
    this.sun = spr(disc(256, radial([[0, "#fffdf2"], [0.72, "#fff3c4"], [0.93, "#ffe08a"], [0.97, "rgba(255,224,138,0.6)"], [1, "rgba(255,224,138,0)"]])), 58);
    this.moonGlow = spr(disc(256, radial([[0, "rgba(200,216,255,0.5)"], [0.3, "rgba(180,200,255,0.14)"], [0.6, "rgba(170,195,255,0.03)"], [0.8, "rgba(160,190,255,0)"]])), 260, true);
    this.moon = spr(
      disc(512, (g, s) => {
        radial([[0, "#fffef6"], [0.8, "#ece9da"], [0.955, "#d9d5c6"], [0.985, "rgba(217,213,198,0.5)"], [1, "rgba(217,213,198,0)"]])(g, s);
        for (const [x, y, k] of [[0.6, 0.36, 0.1], [0.36, 0.6, 0.085], [0.56, 0.68, 0.065], [0.4, 0.36, 0.05], [0.7, 0.56, 0.045], [0.5, 0.2, 0.035]]) {
          g.fillStyle = "rgba(186,182,168,0.75)";
          g.beginPath();
          g.arc(x * s, y * s, k * s, 0, 7);
          g.fill();
          g.fillStyle = "rgba(255,255,250,0.5)";
          g.beginPath();
          g.arc(x * s + k * s * 0.14, y * s + k * s * 0.16, k * s * 0.86, 0, 7);
          g.fill();
          g.fillStyle = "rgba(206,202,190,0.9)";
          g.beginPath();
          g.arc(x * s + k * s * 0.05, y * s + k * s * 0.05, k * s * 0.8, 0, 7);
          g.fill();
        }
      }),
      70
    );

    // Clouds: rounded white bricks, stacked. They keep their own thin haze.
    this.cloudMat = mats.town.clone();
    this.cloudMat.uniforms = { ...mats.town.uniforms, uFogMax: this.cloudFog };
    this.cloudMat.userData.extra = {};
    mats.adopt(this.cloudMat);
    let cs = 77;
    const cr = () => {
      cs = (cs * 16807) % 2147483647;
      return (cs % 100000) / 100000;
    };
    for (let i = 0; i < 9; i++) {
      const k = new Kit(100 + i);
      const w = 30 + cr() * 26;
      const white = { c: 0xffffff, r: 0.9, g: 0x3c4654, at: 0 };
      const parts = 5 + Math.floor(cr() * 3);
      for (let j = 0; j < parts; j++) {
        const t = j / (parts - 1);
        const hump = Math.sin(t * Math.PI);
        const bw = w * 0.3;
        const h = 5 + hump * 9 + cr() * 3;
        k.box(-w / 2 + t * (w - bw), (1 - hump) * 1.2, -6 + (j % 2) * 2.5, bw, h, 11 - (j % 2) * 3, white, { bev: 1.7, shade: 0 });
      }
      const g = k.finish({ town: true, shadow: false }).group;
      g.traverse((o) => {
        if (o instanceof Mesh) o.material = this.cloudMat;
      });
      const far = i % 3;
      g.position.set(-420 + i * 105 + cr() * 40, 120 + cr() * 60 + far * 26, -300 - far * 90);
      g.userData.speed = 1.4 + cr() * 1.4;
      g.scale.setScalar(1.05 + far * 0.25);
      this.root.add(g);
      this.clouds.push(g);
    }
    this.key.castShadow = true;
    this.root.add(this.key, this.key.target);
  }

  get cloudMaterial() {
    return this.cloudMat;
  }

  /** The sun and moon keep their size on any screen; stars keep theirs at any density. */
  fit(fov: number, px: number, portrait: boolean) {
    const k = (Math.tan((fov * Math.PI) / 360) / Math.tan((34 * Math.PI) / 360)) * (portrait ? 0.72 : 1);
    for (const s of this.sprites) s.scale.setScalar((s.userData.size as number) * k);
    this.starMat.uniforms.uPx.value = px;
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
    const glow = dawn ? DAWN : DUSK;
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

    const b = bodies({ ...d, p });
    const place = (at: [number, number], ...s: Sprite[]) => {
      const a = az - (at[0] - 0.5) * hf * 0.86;
      const el = (((1 - at[1]) / 0.84) * up * Math.PI) / 180;
      const v = new Vector3(-Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el));
      for (const x of s) {
        x.position.copy(v).multiplyScalar(880);
        x.visible = at[1] < 1.3;
      }
      return v;
    };
    const sv = place(b.sun, this.sun, this.sunGlow);
    const mv = place(b.moon, this.moon, this.moonGlow);
    (this.sun.material as SpriteMaterial).color.set(0xffffff).lerp(C(dawn ? 0xffd9b8 : 0xff9d5c), du * 0.8);
    (this.sunGlow.material as SpriteMaterial).opacity = 0.75 * (1 - 0.3 * du);
    (this.sunRays.material as SpriteMaterial).opacity = 0.75 * (1 - smooth(0.05, 0.5, p));
    this.moon.visible = this.moon.visible && this.deepen < 0.02;
    this.moonGlow.visible = this.moon.visible;
    (this.moonGlow.material as SpriteMaterial).opacity = smooth(0.45, 0.9, p) * 0.9;
    this.domeMat.uniforms.uSunDir.value.copy(p < 0.62 ? sv : mv);
    this.domeMat.uniforms.uSunGlow.value.set(dawn ? 0xffc8a0 : 0xff8a40).multiplyScalar(du * 1.5 * (1 - this.deepen * 0.8)).add(C(0xfff0cc).multiplyScalar(0.28 * (1 - p)));
    this.starMat.uniforms.uOn.value = smooth(0.5, 0.95, p);

    // The key light. Its side follows the sun (left at sunset, right at
    // sunrise) or the moon; the two hand over while both are faint.
    const sunK = smooth(0.62, 0.34, p);
    const moonK = smooth(0.6, 0.9, p);
    const isSun = sunK >= moonK;
    const side = isSun ? (dawn ? 0.95 - 1.5 * (1 - p) : -0.55 - 0.4 * smooth(0, 0.5, p)) : -0.55;
    const high = isSun ? 0.95 - 0.62 * smooth(0, 0.5, p) : 0.95;
    const right = new Vector3(Math.cos(az), 0, -Math.sin(az));
    const toMe = new Vector3(Math.sin(az), 0, Math.cos(az));
    this.keyDir.set(0, high, 0).addScaledVector(right, side).addScaledVector(toMe, 0.62).normalize();
    LIGHT.uKeyDir.value.copy(this.keyDir);
    const sunCol = C(0xfff2dc).lerp(C(dawn ? 0xffc59a : 0xff8a45), smooth(0.04, 0.45, p));
    LIGHT.uKeyCol.value.copy(isSun ? sunCol : C(0xa9c0ff)).multiplyScalar(isSun ? 1.32 * sunK + 0.02 : 0.5 * moonK + 0.02);
    // Light from the whole sky and back up from the ground.
    LIGHT.uAmb.value = 0.56 + 0.1 * du + 0.5 * smooth(0.45, 1, p);
    LIGHT.uGround.value.set(0x9aa877).lerp(C(0x2b3b66), smooth(0.1, 0.9, p)).multiplyScalar(0.8);
    LIGHT.uGround.value.lerp(C(dawn ? 0xc9a08a : 0xa86a58), du * 0.35);
    mats.rimHero.value = 0.62 * smooth(0.25, 0.85, p);
    mats.rimTown.value = 0.24 * smooth(0.25, 0.85, p);
  }

  /** Follow the camera, and let clouds drift. */
  tick(camera: Camera, dt: number, still: boolean) {
    this.dome.position.copy(camera.position);
    if (still) return;
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 520) c.position.x = -520;
    }
  }

  dispose() {
    this.dome.geometry.dispose();
    this.domeMat.dispose();
    this.stars.geometry.dispose();
    this.starMat.dispose();
    this.cloudMat.dispose();
    for (const s of this.sprites) {
      (s.material as SpriteMaterial).map?.dispose();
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
      blending: AdditiveBlending,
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
  fit(heightPx: number, fov: number, gain: number) {
    this.mat.uniforms.uScale.value = heightPx / (2 * Math.tan((fov * Math.PI) / 360));
    this.mat.uniforms.uGain.value = gain;
  }
  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

/** Low hills and pale mountains at the edge of the world. */
export function farLand(k: Kit) {
  const hill = (x: number, z: number, r: number, h: number, c: number) => {
    k.m.use({ c, r: 0.95, p: PAT.leaf }).ball(x, -2, z, r, h, r * 0.7, 30, 10, 0);
  };
  hill(-300, -430, 190, 20, 0x7fb56a);
  hill(-90, -520, 220, 24, 0x8fbf7c);
  hill(170, -480, 200, 21, 0x7db36c);
  hill(400, -420, 210, 22, 0x86b974);
  hill(-520, -330, 180, 20, 0x76ac66);
  hill(620, -300, 190, 19, 0x78ae68);
  for (const [x, z, r, h] of [[-520, -960, 260, 74], [-250, -1000, 240, 56], [40, -1020, 300, 84], [380, -990, 260, 62], [660, -940, 270, 76], [-800, -900, 260, 60]]) {
    k.m.use({ c: 0x8fa6c4, r: 1 }).cyl(x, -4, z, r, h, 7, r * 0.1);
    k.m.use({ c: 0xf4f8ff, r: 0.9 }).cyl(x, h * 0.72, z, r * 0.36, h * 0.285, 7, r * 0.1);
  }
  void S;
}
