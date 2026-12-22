// The garden around the building, in the same 3D world (phase 25, Part A):
// one grid, one camera, one light. The lawn is an even grid of square
// studded tiles (real studs near the camera, a texture further off); a
// stone path runs to the door; a fence, trees and bushes near and far, low
// hills that fade with distance, block clouds with real thickness whose
// shadows drift over the grass, and the sky with sun, moon and stars.
import {
  AdditiveBlending,
  BackSide,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NearestFilter,
  PlaneGeometry,
  Points,
  PointsMaterial,
  BufferGeometry,
  Float32BufferAttribute,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  type Object3D,
} from "three";
import { Kit, piece, SOLID } from "./kit";
import { streetLamp } from "./models";

const TILE = 4; // studs per tile side
export const LAWN_DAY = 0x6dbd4e;
export const LAWN_NIGHT = 0x2a5d55;

// A fixed sequence, so the garden is the same on every visit.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** One 4 x 4 block of tiles (16 x 16 studs), grey, tinted by the lawn colour. */
function lawnTexture(): CanvasTexture {
  const px = 8; // texels per stud
  const n = TILE * 4;
  const c = document.createElement("canvas");
  c.width = c.height = n * px;
  const g = c.getContext("2d")!;
  const r = rng(5);
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const v = 226 + Math.round((r() - 0.5) * 16);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(tx * TILE * px, ty * TILE * px, TILE * px, TILE * px);
      // A thin seam on two edges of each tile.
      g.fillStyle = "rgb(178,178,178)";
      g.fillRect(tx * TILE * px, ty * TILE * px, TILE * px, 1);
      g.fillRect(tx * TILE * px, ty * TILE * px, 1, TILE * px);
      for (let sy = 0; sy < TILE; sy++) {
        for (let sx = 0; sx < TILE; sx++) {
          const cx = (tx * TILE + sx) * px + px / 2;
          const cy = (ty * TILE + sy) * px + px / 2;
          g.fillStyle = `rgb(${v - 22},${v - 22},${v - 22})`;
          g.fillRect(cx - 2, cy - 1, 5, 4);
          g.fillStyle = `rgb(${Math.min(255, v + 18)},${Math.min(255, v + 18)},${Math.min(255, v + 18)})`;
          g.fillRect(cx - 2, cy - 2, 4, 3);
        }
      }
    }
  }
  const t = new CanvasTexture(c);
  t.magFilter = NearestFilter;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}

function discTexture(draw: (g: CanvasRenderingContext2D, s: number) => void, size = 64): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const t = new CanvasTexture(c);
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.colorSpace = SRGBColorSpace;
  return t;
}

function stepDisc(g: CanvasRenderingContext2D, s: number, rings: [number, string][]) {
  for (const [r, col] of rings) {
    g.fillStyle = col;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if (Math.hypot(x + 0.5 - s / 2, y + 0.5 - s / 2) <= r * (s / 2)) g.fillRect(x, y, 1, 1);
  }
}

export interface GardenTap {
  obj: Object3D;
  kind: "tree" | "bush" | "flowers" | "cloud" | "sun" | "moon" | "star" | "lamp" | "grass";
}

export class Garden {
  root = new Group();
  taps: GardenTap[] = [];
  lawn: Mesh;
  private lawnMat: MeshStandardMaterial;
  private studMat: MeshStandardMaterial;
  studs: InstancedMesh;
  private sky: Mesh;
  private skyMat: ShaderMaterial;
  sun: Sprite;
  sunRays: Sprite;
  sunGlow: Sprite;
  moon: Sprite;
  moonGlow: Sprite;
  private stars: Points;
  private twinkle: Points;
  clouds: Group[] = [];
  private cloudMat = SOLID.clone();
  private shadows: Mesh[] = [];
  private hills: { mesh: Mesh; day: number; night: number }[] = [];
  trees: Group[] = [];
  lampGlass: Mesh[] = [];
  lampGlow: Sprite[] = [];
  private pools: Mesh[] = [];
  private flies: Sprite[] = [];
  flowers: Group[] = [];
  starDir: Vector3[] = [];

  constructor(opts: { phone: boolean }) {
    // The sky: a dome in banded colours, set by the daylight.
    this.skyMat = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { top: { value: new Color() }, mid: { value: new Color() }, hor: { value: new Color() } },
      vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vDir;
        void main(){ float h = clamp(vDir.y * 2.4, 0.0, 1.0); h = floor(h * 14.0) / 14.0;
          vec3 c = h < 0.35 ? mix(hor, mid, h / 0.35) : mix(mid, top, (h - 0.35) / 0.65);
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.sky = new Mesh(new SphereGeometry(900, 24, 16), this.skyMat);
    this.sky.renderOrder = -10;
    this.root.add(this.sky);

    // Stars: a few hundred points, and a handful that twinkle.
    const r = rng(9);
    const pts: number[] = [];
    const tw: number[] = [];
    for (let i = 0; i < 260; i++) {
      const az = (r() - 0.5) * Math.PI * 1.6;
      const el = 0.12 + r() * 0.9;
      const v = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(820);
      (i % 12 === 0 ? tw : pts).push(v.x, v.y, v.z);
      if (i % 12 === 0) this.starDir.push(v.clone().normalize());
    }
    const sg = new BufferGeometry();
    sg.setAttribute("position", new Float32BufferAttribute(pts, 3));
    this.stars = new Points(sg, new PointsMaterial({ color: 0xeef2ff, size: 2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    const tg = new BufferGeometry();
    tg.setAttribute("position", new Float32BufferAttribute(tw, 3));
    this.twinkle = new Points(tg, new PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    this.stars.renderOrder = this.twinkle.renderOrder = -9;
    this.root.add(this.stars, this.twinkle);
    this.taps.push({ obj: this.twinkle, kind: "star" });

    // The sun (with rays that spin when tapped) and the moon with craters.
    const sunTex = discTexture((g, s) => stepDisc(g, s, [[1, "rgba(255,214,120,0.16)"], [0.78, "rgba(255,224,140,0.28)"], [0.56, "#ffd45a"], [0.3, "#ffe68e"]]));
    const rayTex = discTexture((g, s) => {
      g.fillStyle = "rgba(255,220,120,0.55)";
      for (let i = 0; i < 8; i++) {
        g.save();
        g.translate(s / 2, s / 2);
        g.rotate((i / 8) * Math.PI * 2);
        g.fillRect(-2, -s / 2, 4, s / 5);
        g.restore();
      }
    });
    const glowTex = discTexture((g, s) => stepDisc(g, s, [[1, "rgba(255,255,255,0.10)"], [0.7, "rgba(255,255,255,0.16)"]]));
    const moonTex = discTexture((g, s) => {
      stepDisc(g, s, [[0.62, "#ece9dc"]]);
      g.fillStyle = "#cfcabb";
      for (const [x, y, rr] of [[0.6, 0.38, 0.1], [0.38, 0.6, 0.08], [0.55, 0.66, 0.06], [0.4, 0.4, 0.05]]) {
        g.beginPath();
        g.arc(x * s, y * s, rr * s, 0, Math.PI * 2);
        g.fill();
      }
    });
    const spr = (tex: CanvasTexture, size: number, additive = false) => {
      const m = new SpriteMaterial({ map: tex, transparent: true, fog: false, depthWrite: false });
      if (additive) m.blending = AdditiveBlending;
      const sp = new Sprite(m);
      sp.scale.setScalar(size);
      sp.renderOrder = -8;
      return sp;
    };
    this.sunGlow = spr(glowTex, 100, true);
    this.sunRays = spr(rayTex, 80);
    this.sun = spr(sunTex, 58);
    this.moonGlow = spr(glowTex, 80, true);
    this.moon = spr(moonTex, 50);
    this.root.add(this.sunGlow, this.sunRays, this.sun, this.moonGlow, this.moon);
    this.taps.push({ obj: this.sun, kind: "sun" }, { obj: this.moon, kind: "moon" });

    // Hills: two rows of low domes, fading into the sky with distance.
    const hillDefs: [number, number, number, number, number, number][] = [
      // x, z, radius, height, day colour, night colour
      [-170, -380, 130, 20, 0x93c493, 0x26406a],
      [40, -420, 170, 26, 0xaad6a5, 0x34558a],
      [250, -380, 140, 22, 0x93c493, 0x26406a],
      [-100, -260, 90, 12, 0x62a85a, 0x1d3c5a],
      [130, -250, 100, 14, 0x7dc26e, 0x2b5478],
    ];
    for (const [x, z, rad, h, day, night] of hillDefs) {
      const m = new Mesh(new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new MeshStandardMaterial({ color: day, flatShading: true, roughness: 1 }));
      m.scale.set(rad, h, rad * 0.5);
      m.position.set(x, -1, z);
      this.root.add(m);
      this.hills.push({ mesh: m, day, night });
    }

    // The lawn: one big grid of tiles, studs drawn on the far part.
    const tex = lawnTexture();
    const size = 640;
    tex.repeat.set(size / (TILE * 4), size / (TILE * 4));
    this.lawnMat = new MeshStandardMaterial({ map: tex, color: LAWN_DAY, roughness: 0.95 });
    this.lawn = new Mesh(new PlaneGeometry(size, size).rotateX(-Math.PI / 2), this.lawnMat);
    this.lawn.receiveShadow = true;
    this.root.add(this.lawn);
    this.taps.push({ obj: this.lawn, kind: "grass" });

    // Real studs near the camera (fewer on phones).
    // Only the foreground: further off, real studs turn into speckle.
    const half = opts.phone ? 12 : 22;
    const near = opts.phone ? 30 : 36;
    const far = opts.phone ? 9 : 6;
    const spots: [number, number][] = [];
    for (let x = -half; x < half; x++) for (let z = far; z < near; z++) {
      if (Math.abs(x + 0.5) < 9 && z + 0.5 > -8 && z + 0.5 < 4) continue; // under the building
      if (pathAt(x + 0.5, z + 0.5)) continue;
      spots.push([x + 0.5, z + 0.5]);
    }
    this.studMat = new MeshStandardMaterial({ color: LAWN_DAY, roughness: 0.7, flatShading: true });
    const studGeo = new CylinderGeometry(0.3, 0.3, 0.2, 10).translate(0, 0.1, 0);
    this.studs = new InstancedMesh(studGeo, this.studMat, spots.length);
    const mat = new Matrix4();
    spots.forEach(([x, z], i) => {
      mat.makeTranslation(x, 0, z);
      this.studs.setMatrixAt(i, mat);
    });
    this.studs.receiveShadow = true;
    this.root.add(this.studs);

    // The stone path from the door toward the viewer.
    const path = new Kit();
    for (let z = 4; z < 46; z += 1.6) {
      const x = pathX(z);
      const w = 2.6 + ((z * 7) % 3) * 0.2;
      path.tile(x - w / 2, 0, z, w, 1.3, ((z * 13) | 0) % 2 ? 0xe4ddca : 0xd6cdb6);
    }
    this.root.add(path.finish().group);

    // A low white fence behind the building, with a gap.
    const fence = new Kit();
    for (let x = -60; x <= 60; x += 3) {
      if (Math.abs(x) < 3) continue;
      fence.box(x - 0.35, 0, -28, 0.7, 3.4, 0.7, 0xf4eddb, { studs: true });
    }
    fence.box(-60, 1.2, -27.9, 57, 0.5, 0.5, 0xf4eddb, { studs: false });
    fence.box(3, 1.2, -27.9, 57, 0.5, 0.5, 0xf4eddb, { studs: false });
    fence.box(-60, 2.4, -27.9, 57, 0.5, 0.5, 0xf4eddb, { studs: false });
    fence.box(3, 2.4, -27.9, 57, 0.5, 0.5, 0xf4eddb, { studs: false });
    this.root.add(fence.finish().group);

    // Trees and bushes, near and far.
    const trees: [number, number, number][] = [
      [-27, -4, 1.15], [25, -9, 1.0], [-42, -34, 1.3], [40, -40, 1.2], [12, -58, 1.1], [-16, -70, 1.0], [64, -20, 1.2], [-62, -12, 1.1],
    ];
    for (const [x, z, s] of trees) {
      const t = piece((k) => {
        k.cyl(0, 0, 0, 0.8, 4.2, 0x7b5436, { seg: 10 });
        k.cyl(0, 4.2, 0, 4.0, 2.0, 0x3f9046, { seg: 16 });
        k.cyl(0, 6.2, 0, 3.1, 2.0, 0x4c9e4d, { seg: 16 });
        k.cyl(0, 8.2, 0, 1.9, 1.8, 0x5cb058, { seg: 14 });
        k.studsDisc(0, 10.0, 0, 1.9, 0x5cb058);
      });
      t.position.set(x, 0, z);
      t.scale.setScalar(s);
      t.userData.base = t.rotation.clone();
      this.root.add(t);
      this.trees.push(t);
      this.taps.push({ obj: t, kind: "tree" });
    }
    for (const [x, z, s] of [[-15, 9, 1], [18, 5, 1.1], [-34, 14, 1.2]] as [number, number, number][]) {
      const b = piece((k) => {
        k.cyl(0, 0, 0, 2.2, 1.6, 0x3f9046, { seg: 14 });
        k.cyl(0.4, 1.6, 0.2, 1.5, 1.0, 0x5cb058, { seg: 12 });
        k.studsDisc(0.4, 2.6, 0.2, 1.5, 0x5cb058);
      });
      b.position.set(x, 0, z);
      b.scale.setScalar(s);
      this.root.add(b);
      this.taps.push({ obj: b, kind: "bush" });
    }

    // Flower patches.
    const fr = rng(31);
    for (const [x, z] of [[-10, 14], [12, 15], [-22, 4], [7, 24], [-5, 30]] as [number, number][]) {
      const f = piece((k) => {
        for (let i = 0; i < 6; i++) {
          const fx = (fr() - 0.5) * 3.6;
          const fz = (fr() - 0.5) * 2.6;
          const h = 0.9 + fr() * 0.7;
          k.rod([fx, 0, fz], [fx, h, fz], 0.07, 0x3c8a3a, false);
          const col = [0xf07a9a, 0xffd25a, 0xffffff, 0xb38cf0][i % 4];
          k.cyl(fx, h, fz, 0.42, 0.18, col, { seg: 8 });
          k.cyl(fx, h + 0.18, fz, 0.16, 0.1, 0xffc24a, { seg: 6 });
        }
      });
      f.position.set(x, 0, z);
      this.root.add(f);
      this.flowers.push(f);
      this.taps.push({ obj: f, kind: "flowers" });
    }

    // A lamp post by the path; its glass glows at night.
    const lamp = streetLamp(-17, 4, 6.5, this.lampGlass);
    this.root.add(lamp);
    this.taps.push({ obj: lamp, kind: "lamp" });
    const glowTex2 = discTexture((g, s) => stepDisc(g, s, [[1, "rgba(255,210,120,0.10)"], [0.66, "rgba(255,215,130,0.2)"], [0.36, "rgba(255,225,150,0.35)"]]));
    const lg = new Sprite(new SpriteMaterial({ map: glowTex2, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    lg.position.set(-17, 7.5, 4);
    lg.scale.setScalar(9);
    this.lampGlow.push(lg);
    this.root.add(lg);
    const pool = new Mesh(new CircleGeometry(6, 20).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xffc870, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
    pool.position.set(-17, 0.25, 4);
    this.pools.push(pool);
    this.root.add(pool);

    // Clouds: stacked white blocks with shaded undersides.
    const cr = rng(77);
    for (let i = 0; i < 7; i++) {
      const c = piece((k) => {
        const w = 22 + cr() * 18;
        k.box(-w / 2, 0, -5, w, 3, 10, 0xd9e2ee, { studs: false });
        k.box(-w / 2 + 3, 3, -4.5, w - 7, 4, 9, 0xf7f9fc, { studs: false });
        k.box(-w / 4, 7, -3.5, w / 2.4, 3.2, 7, 0xffffff, { studs: false });
      });
      c.traverse((m) => {
        if (m instanceof Mesh && m.material === SOLID) m.material = this.cloudMat;
      });
      c.position.set(-240 + i * 75 + cr() * 30, 70 + cr() * 40, -160 - cr() * 160);
      c.userData.speed = 1.2 + cr() * 1.4;
      this.root.add(c);
      this.clouds.push(c);
      this.taps.push({ obj: c, kind: "cloud" });
    }
    // Their shadows on the grass (from clouds passing overhead).
    for (let i = 0; i < 2; i++) {
      const s = new Mesh(new CircleGeometry(1, 18).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x1d3a2a, transparent: true, opacity: 0.12, depthWrite: false }));
      s.scale.set(16, 1, 9);
      s.position.set(-60 + i * 70, 0.08, -4 + i * 14);
      s.userData.speed = 1.6 + i * 0.5;
      this.root.add(s);
      this.shadows.push(s);
    }

    // Fireflies: a few soft lights near the bushes at night.
    const ff = discTexture((g, s) => stepDisc(g, s, [[1, "rgba(220,255,140,0.25)"], [0.45, "rgba(240,255,170,0.9)"]]), 16);
    for (let i = 0; i < 9; i++) {
      const f = new Sprite(new SpriteMaterial({ map: ff, transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0 }));
      f.scale.setScalar(0.7);
      f.userData.seed = i * 1.7;
      f.userData.home = new Vector3(-18 + (i % 3) * 16 + (i * 3) % 5, 2, 4 + (i % 4) * 5);
      this.root.add(f);
      this.flies.push(f);
    }
  }

  /** Colours and lights for the time of day: p 0 day .. 1 night, du the dusk glow. */
  setDaylight(p: number, du: number, sky: { top: Color; mid: Color; hor: Color }) {
    this.skyMat.uniforms.top.value.copy(sky.top);
    this.skyMat.uniforms.mid.value.copy(sky.mid);
    this.skyMat.uniforms.hor.value.copy(sky.hor);
    const lawn = new Color(LAWN_DAY).lerp(new Color(LAWN_NIGHT), p);
    this.lawnMat.color.copy(lawn);
    this.studMat.color.copy(lawn).offsetHSL(0, 0, 0.03);
    // Hills and clouds sit a little darker and softer at night, behind the lit building.
    for (const h of this.hills) (h.mesh.material as MeshStandardMaterial).color.set(h.day).lerp(new Color(h.night), p).multiplyScalar(1 - 0.18 * p);
    this.cloudMat.color.setScalar(1 - 0.3 * p);
    (this.stars.material as PointsMaterial).opacity = Math.max(0, (p - 0.45) / 0.55);
    (this.twinkle.material as PointsMaterial).opacity = Math.max(0, (p - 0.45) / 0.55);
    // Lamps come on at dusk (phase 26), before the sky is fully dark.
    const lit = Math.min(1, Math.max(0, (p - 0.3) / 0.15));
    for (const g of this.lampGlass) (g.material as MeshStandardMaterial).emissive.setRGB(1.0 * lit, 0.78 * lit, 0.4 * lit);
    for (const g of this.lampGlow) (g.material as SpriteMaterial).opacity = lit;
    for (const m of this.pools) (m.material as MeshBasicMaterial).opacity = 0.22 * lit;
    for (const s of this.shadows) (s.material as MeshBasicMaterial).opacity = 0.12 * (1 - p) * (1 - du);
    for (const f of this.flies) (f.material as SpriteMaterial).opacity = lit;
  }

  /** Slow movement: clouds drift, stars twinkle, fireflies wander. Returns true while anything moves. */
  tick(t: number, dt: number, still: boolean) {
    if (still) return;
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 300) c.position.x = -300;
    }
    for (const s of this.shadows) {
      s.position.x += s.userData.speed * dt;
      if (s.position.x > 70) s.position.x = -70;
    }
    const tw = this.twinkle.material as PointsMaterial;
    tw.size = 2.5 + Math.sin(t * 1.3) * 0.8;
    for (const f of this.flies) {
      const h = f.userData.home as Vector3;
      const sd = f.userData.seed as number;
      f.position.set(h.x + Math.sin(t * 0.5 + sd) * 2.2, h.y + Math.sin(t * 0.8 + sd * 2) * 0.8, h.z + Math.cos(t * 0.4 + sd) * 1.6);
    }
    for (const fl of this.flowers) fl.rotation.z = Math.sin(t * 0.9 + fl.position.x) * 0.03;
  }
}

/** The path's centre line, gently winding toward the viewer. */
export function pathX(z: number): number {
  return Math.sin(z / 9) * 1.6;
}

function pathAt(x: number, z: number): boolean {
  return z > 3.5 && z < 46 && Math.abs(x - pathX(z)) < 1.9;
}

