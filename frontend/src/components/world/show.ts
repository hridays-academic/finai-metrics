// Phase 27, Part F: the pieces of the big moments. Hot air balloons, coin
// rain, fireworks, dust and the word across the sky. Made once, hidden until
// a result needs them, always the same (nothing random).
import { CanvasTexture, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SRGBColorSpace, Vector3, type PerspectiveCamera } from "three";
import { MATS, S, piece } from "./kit";
import { LIGHT, SHARED_GLSL } from "./materials";
import { coinShape } from "./coins";
import { Sparks } from "./features";

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** A striped balloon with a skirt, ropes, a burner and a basket (about 13 tall). */
export function balloon(a: number, b: number): Group {
  return piece((k) => {
    const N = 12;
    const prof: [number, number, number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const ang = -Math.PI / 2 + u * Math.PI;
      let r = Math.cos(ang) * 4;
      let y = Math.sin(ang) * 4.1;
      if (y < 0) {
        r = 4 * Math.cos((-y / 6.2) * 1.25) ** 0.8;
        y *= 1.25;
        if (i === 0) r = 1.0;
      }
      prof.push([Math.max(0.02, r), y + 9.6, Math.cos(ang), Math.sin(ang)]);
    }
    for (let i = 0; i < N; i++) k.m.use({ c: i % 2 ? a : b, r: 0.55, g: i % 2 ? 0x3a1a08 : 0x3a2a14, at: 0.2 }).lathe(0, 0, 0, prof, 3, (i / N) * 6.2832, ((i + 1) / N) * 6.2832);
    k.m.use(S.white).lathe(0, 0, 0, [[4.03, 9.3, 1, 0], [4.03, 10.0, 1, 0]], 36);
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) k.rod([x, 1.3, z], [x * 1.25, 4.6, z * 1.25], 0.035, S.woodDark, 4);
    k.box(-0.8, 0, -0.8, 1.6, 1.3, 1.6, { c: 0xa8743c, r: 0.9, p: 3 }, { bev: 0.12 });
    k.box(-0.9, 1.2, -0.9, 1.8, 0.2, 1.8, S.woodDark, { bev: 0.07 });
    k.m.use({ c: 0xffe0a0, r: 0.4, g: 0xffa030, at: 0 }).cyl(0, 2.7, 0, 0.2, 1.0, 8, 0.03);
    k.cyl(0, 2.3, 0, 0.28, 0.36, S.steel, { seg: 10 });
  });
}

/** The word, crisp at any size, with a warm glow. It stands far behind the city. */
function wordMesh(text: string): Mesh {
  const W = 2048;
  const H = 480;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (g) {
    let size = 380;
    const font = () => (g.font = `800 ${size}px -apple-system, "SF Pro Display", Inter, system-ui, sans-serif`);
    font();
    g.textAlign = "center";
    g.textBaseline = "middle";
    const spaced = g as CanvasRenderingContext2D & { letterSpacing?: string };
    spaced.letterSpacing = "26px";
    while (g.measureText(text).width > W * 0.9) {
      size -= 8;
      font();
    }
    g.shadowColor = "rgba(255, 190, 70, 0.95)";
    g.shadowBlur = 60;
    g.fillStyle = "#fff6dc";
    g.fillText(text, W / 2 + 13, H * 0.52);
    g.shadowBlur = 22;
    g.fillText(text, W / 2 + 13, H * 0.52);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearFilter;
  t.anisotropy = 4;
  const m = new Mesh(new PlaneGeometry(1, H / W), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 }));
  m.renderOrder = -5;
  m.frustumCulled = false;
  return m;
}

/** Soft round smoke that always faces you; each one's strength is in its colour. */
function dustMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...LIGHT },
    // The colour is worked out at the corners: many puffs overlap, so each pixel must be cheap.
    vertexShader: `${SHARED_GLSL} varying vec2 vP; varying float vA; varying vec3 vL; void main(){ vP = position.xy; vA = instanceColor.r; vec3 c = vec3(0.93, 0.87, 0.77) * (uKeyCol * 0.5 + uMid * uAmb * 0.7 + 0.12) * (0.86 + 0.22 * vP.y) * mix(0.6, 1.0, uDim); vL = uPost > 0.5 ? c : toScreen(c); vec4 v = viewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float s = length(instanceMatrix[0].xyz); v.xy += position.xy * s; v.z += s * 0.6; gl_Position = projectionMatrix * v; }`,
    fragmentShader: "varying vec2 vP; varying float vA; varying vec3 vL; void main(){ float a = smoothstep(1.0, 0.15, length(vP)) * vA; if (a < 0.004) discard; gl_FragColor = vec4(vL, a); }",
    transparent: true,
    depthWrite: false,
  });
}

export class Show {
  readonly root = new Group();
  readonly balloons: Group[] = [];
  readonly sparks: Sparks;
  readonly word: Mesh;
  private rain: InstancedMesh;
  private dust: InstancedMesh;
  private puffs: { p: Vector3; v: Vector3; born: number; life: number; s: number }[] = [];
  private m = new Matrix4();
  private q = new Quaternion();
  private e = new Euler();
  static RAIN = 170;

  constructor(light: boolean) {
    const cols: [number, number][] = [[0xe8432e, 0xfff4e0], [0x2468e0, 0xffffff], [0xffb52e, 0xfff4e0], [0x2f9a5a, 0xffffff], [0x8f63cc, 0xffe9c0]];
    for (const [a, b] of cols) {
      const g = balloon(a, b);
      g.visible = false;
      this.balloons.push(g);
      this.root.add(g);
    }
    this.sparks = new Sparks(5, light ? 26 : 60, 0.55);
    this.word = wordMesh("SKYLINE");
    this.word.visible = false;
    this.rain = new InstancedMesh(coinShape(1.35, light ? 10 : 18), MATS.current!.hero, Show.RAIN);
    this.rain.instanceMatrix.setUsage(DynamicDrawUsage);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.dust = new InstancedMesh(new PlaneGeometry(2, 2), dustMaterial(), 96);
    this.dust.instanceColor = new InstancedBufferAttribute(new Float32Array(96 * 3), 3);
    this.dust.renderOrder = 4;
    this.dust.frustumCulled = false;
    this.dust.count = 0;
    this.sparks.mesh.visible = false;
    this.root.add(this.sparks.mesh, this.word, this.rain, this.dust);
  }

  /** A low roll of dust pushed out from under something heavy. */
  kick(at: Vector3, rx: number, rz: number, now: number, k = 1) {
    const n = Math.round(20 + 12 * k);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k;
      const c = Math.cos(a);
      const s = Math.sin(a);
      // Mostly along the front and sides, where you can see it.
      this.puffs.push({ p: new Vector3(at.x + c * rx, 0.4, at.z + s * rz), v: new Vector3(c * (5 + 4 * k), 1.6 + (i % 3) * 0.7, s * (5 + 4 * k)), born: now, life: 0.8 + (i % 4) * 0.12, s: (1.0 + (i % 3) * 0.5) * (0.7 + 0.6 * k) });
    }
    if (this.puffs.length > 96) this.puffs.splice(0, this.puffs.length - 96);
  }
  /** Returns true while any dust is in the air. */
  tick(now: number): boolean {
    this.puffs = this.puffs.filter((p) => now - p.born < p.life);
    this.dust.count = this.puffs.length;
    this.puffs.forEach((p, i) => {
      const t = now - p.born;
      const k = t / p.life;
      const out = 1 - Math.exp(-t * 3.2);
      const s = p.s * (0.5 + 1.5 * Math.sqrt(k));
      this.m.compose(new Vector3(p.p.x + p.v.x * out * 0.6, p.p.y + p.v.y * out * 0.55, p.p.z + p.v.z * out * 0.6), this.q.identity(), new Vector3(s, s * 0.85, s));
      this.dust.setMatrixAt(i, this.m);
      this.dust.instanceColor!.setX(i, 0.62 * Math.min(1, t * 14) * (1 - k) ** 1.4);
    });
    this.dust.instanceMatrix.needsUpdate = true;
    this.dust.instanceColor!.needsUpdate = true;
    return this.puffs.length > 0;
  }

  /** Coins falling through the whole view; k from 0 (none yet) to 1 (all landed). */
  coins(k: number, at: Vector3, spread: number, high: number) {
    this.rain.visible = k > 0 && k < 1;
    if (!this.rain.visible) return;
    for (let i = 0; i < Show.RAIN; i++) {
      const start = ((i * 0.618) % 1) * 0.62;
      const u = clamp01((k - start) / 0.38);
      const x = at.x + (((i * 0.7548) % 1) * 2 - 1) * spread;
      const z = at.z + (((i * 0.5698) % 1) * 2 - 1) * spread * 0.75;
      const y = high * (1 - u * u * 0.25 - u * 0.75);
      const s = u <= 0 || u >= 1 ? 0 : 1;
      this.m.compose(new Vector3(x, y, z), this.q.setFromEuler(this.e.set(u * 13 + i, i * 1.7, u * 9 + i * 2)), new Vector3(s, s, s));
      this.rain.setMatrixAt(i, this.m);
    }
    this.rain.instanceMatrix.needsUpdate = true;
  }

  /** The word fills the sky above the city: k is how much it shows. */
  sky(camera: PerspectiveCamera, k: number, w: number, high: number) {
    this.word.visible = k > 0.001;
    if (!this.word.visible) return;
    const d = 640;
    const hh = Math.tan((camera.fov * Math.PI) / 360) * d;
    const ww = hh * camera.aspect;
    (this.word.material as MeshBasicMaterial).opacity = k;
    this.word.scale.setScalar(ww * 2 * w * (0.94 + 0.06 * k));
    this.word.quaternion.copy(camera.quaternion);
    this.word.position.set(0, hh * high, -d).applyQuaternion(camera.quaternion).add(camera.position);
  }

  hide() {
    for (const b of this.balloons) b.visible = false;
    this.word.visible = false;
    this.rain.visible = false;
    this.sparks.mesh.visible = false;
  }
}
