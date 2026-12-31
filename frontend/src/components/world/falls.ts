// Phase 46: water that falls off an island: long threads that stretch as they
// drop, foam at the lip, mist where it goes into the cloud, and a faint bow of
// colour in the mist by day. Drawn over the kept picture, so it always moves.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SrcAlphaFactor, ZeroFactor } from "three";
import { LIGHT, SHARED_GLSL } from "./materials";

/** Where one starts (x, y, z), which way it goes (dx, dz), how wide, how far down, and where its stream comes from. */
export interface Fall { x: number; y: number; z: number; dx: number; dz: number; w: number; h: number; from?: [number, number] }

export function fallsOf(list: Fall[]): BufferGeometry {
  const [P, U, K, I]: number[][] = [[], [], [], []];
  const quad = (p: number[][], u: number[][], k: number[]) => {
    const at = P.length / 3;
    p.forEach((q, i) => (P.push(...q), U.push(...u[i]), K.push(...k)));
    I.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  list.forEach((f, n) => {
    const [sx, sz] = [f.dz, -f.dx];
    // The stream on top, from its spring to the edge.
    if (f.from) {
      const [x0, z0] = f.from;
      const L = Math.hypot(f.x - x0, f.z - z0);
      const m = 8;
      const row = (i: number) => {
        const t = i / m;
        const w = f.w * (0.36 + 0.14 * t + 0.05 * Math.sin(i * 1.9 + n));
        const b = Math.sin(t * 5 + n) * L * 0.06 * (1 - t);
        return [[x0 + (f.x - x0) * t + sx * (b - w), f.y + 0.055, z0 + (f.z - z0) * t + sz * (b - w)], [x0 + (f.x - x0) * t + sx * (b + w), f.y + 0.055, z0 + (f.z - z0) * t + sz * (b + w)], t * L];
      };
      for (let i = 0; i < m; i++) {
        const [a, b] = [row(i), row(i + 1)] as [number[], number[], number][];
        quad([a[0], a[1], b[1], b[0]], [[-1, a[2]], [1, a[2]], [1, b[2]], [-1, b[2]]], [2, f.w, n, L]);
      }
    }
    // The fall, in three sheets: the middle one, and a thinner one each side a little further out.
    for (const [off, w, out] of [[0, 1, 0], [-0.42, 0.42, 0.35], [0.4, 0.36, 0.5]]) {
      const m = 14;
      const row = (i: number) => {
        const t = i / m;
        const far = 0.25 + out + 2.6 * Math.sqrt(t) + t * 1.6;
        const half = f.w * 0.5 * w * (1 + t * 0.55);
        const y = f.y + 0.1 - f.h * t ** 1.6;
        const c = [f.x + f.dx * far + sx * off * f.w, y, f.z + f.dz * far + sz * off * f.w];
        return [[c[0] - sx * half, y, c[2] - sz * half], [c[0] + sx * half, y, c[2] + sz * half], f.h * t ** 1.6] as [number[], number[], number];
      };
      for (let i = 0; i < m; i++) {
        const [a, b] = [row(i), row(i + 1)];
        quad([a[0], a[1], b[1], b[0]], [[-1, a[2]], [1, a[2]], [1, b[2]], [-1, b[2]]], [0, f.w * w, n + off * 3, f.h]);
      }
    }
    // Mist: soft heaps that face you (their corners are worked out in the shader).
    for (let i = 0; i < 9; i++) {
      const t = 0.66 + 0.4 * (i / 9);
      const c = [f.x + f.dx * (3 + 2 * t) + sx * (((i * 0.618) % 1) - 0.5) * f.w * 2.2, f.y - f.h * t, f.z + f.dz * (3 + 2 * t) + sz * (((i * 0.618) % 1) - 0.5) * f.w * 2.2];
      const r = f.w * (0.8 + 0.7 * ((i * 0.37) % 1)) + 1.2;
      quad([c, c, c, c], [[-1, -1], [1, -1], [1, 1], [-1, 1]], [1, r, i + n * 9, 0]);
    }
    if (f.w > 2.4) {
      const c = [f.x + f.dx * 7, f.y - f.h * 0.72, f.z + f.dz * 7];
      quad([c, c, c, c], [[-1, -1], [1, -1], [1, 1], [-1, 1]], [3, f.w * 3.4, n, 0]);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(U), 2));
  g.setAttribute("aKind", new BufferAttribute(new Float32Array(K), 4));
  g.setIndex(I);
  return g;
}

export class Falls {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private on = { value: 1 };
  constructor() {
    const material = new ShaderMaterial({
      uniforms: { ...LIGHT, uOn: this.on },
      vertexShader: `attribute vec4 aKind; varying vec2 vU; varying vec4 vK; varying float vD;
        void main(){ vU = uv; vK = aKind; vec4 p = viewMatrix * modelMatrix * vec4(position, 1.0);
          if (aKind.x == 1.0 || aKind.x == 3.0) p.xy += uv * aKind.y;
          vD = -p.z; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `${SHARED_GLSL}
        varying vec2 vU; varying vec4 vK; varying float vD; uniform float uOn; uniform float uFogNear; uniform float uFogFar;
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
        void main(){
          vec3 white = mix(vec3(0.97, 0.99, 1.0), vec3(0.2, 0.27, 0.5), uNight); vec3 blue = mix(vec3(0.42, 0.72, 0.93), vec3(0.07, 0.12, 0.32), uNight);
          vec3 c; float a;
          if (vK.x < 0.5) {
            // Water speeds up as it drops: its threads are laid along the time it has fallen, not the way.
            float x = vU.x * vK.y; float t = sqrt(vU.y + 0.12) * 1.5; float s = vK.z * 7.0;
            float fine = clamp(1.0 - fwidth(x) * 1.6, 0.0, 1.0);
            float big = n2(vec2(x * 1.3 + s, t * 0.9 - uTime * 1.35)); float thread = n2(vec2(x * 4.2 + s, t * 1.7 - uTime * 2.3)); float drop = n2(vec2(x * 7.0 - s, t * 5.0 - uTime * 4.6));
            float k = big * 0.5 + mix(0.5, thread, fine) * 0.36 + mix(0.5, drop, fine) * 0.2;
            float lip = exp(-vU.y * 0.9);
            c = mix(blue, white, smoothstep(0.34, 0.62, k + lip * 0.25));
            float side = 1.0 - smoothstep(0.55 + 0.4 * n2(vec2(t * 2.6 - uTime * 2.0 + s, sign(vU.x) * 3.0)), 1.0, abs(vU.x));
            float down = vU.y / vK.w;
            a = side * mix(0.95, smoothstep(0.3, 0.66, k) * 0.9, smoothstep(0.06, 0.7, down)) * (1.0 - smoothstep(0.6, 1.0, down));
          } else if (vK.x < 1.5) {
            float r = length(vU); float w = n2(vU * 2.2 + vec2(vK.z * 3.0, vK.z - uTime * 0.16)) * 0.6 + n2(vU * 4.6 + vec2(uTime * 0.1, -uTime * 0.26 + vK.z)) * 0.4;
            c = white; a = smoothstep(1.0, 0.1, r + (w - 0.5) * 0.7) * 0.34 * (0.8 + 0.2 * sin(uTime * 0.5 + vK.z * 2.0));
          } else if (vK.x < 2.5) {
            float x = vU.x * vK.y; float k = n2(vec2(x * 2.4 + vK.z, vU.y * 0.8 - uTime * 1.1)) * 0.6 + n2(vec2(x * 6.0, vU.y * 2.2 - uTime * 2.1)) * 0.4;
            c = mix(blue * 0.86, white, smoothstep(0.56, 0.8, k + smoothstep(0.7, 1.0, abs(vU.x)) * 0.2)); a = 1.0 - smoothstep(0.88, 1.0, abs(vU.x) + 0.12 * k);
          } else {
            float r = length(vU * vec2(1.0, 1.05)); float b = (r - 0.7) / 0.17; if (b < 0.0 || b > 1.0) discard;
            c = mix(vec3(0.36, 0.2, 0.95), mix(vec3(0.1, 0.8, 0.3), mix(vec3(1.0, 0.82, 0.08), vec3(1.0, 0.16, 0.12), smoothstep(0.62, 0.95, b)), smoothstep(0.36, 0.62, b)), smoothstep(0.05, 0.36, b));
            a = sin(b * 3.14159) * 0.42 * smoothstep(0.05, 0.6, vU.y) * smoothstep(1.0, 0.72, abs(vU.x)) * (1.0 - uNight);
          }
          a *= uOn; if (a < 0.004) discard;
          c = mix(c, uHor, clamp((vD - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0) * 0.5);
          c *= mix(1.0, uDim, 0.85);
          gl_FragColor = vec4(uPost > 0.5 ? c : toScreen(c), a); }`,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      // (The picture's last number says what may glow: left alone.)
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    });
    this.mesh = new Mesh(new BufferGeometry(), material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
  }
  /** They stop while the land changes under them, and start again with it. */
  show(g: BufferGeometry | null | undefined, on = 1) {
    this.mesh.visible = !!g && on > 0.01;
    if (g) this.mesh.geometry = g;
    this.on.value = on;
  }
}
