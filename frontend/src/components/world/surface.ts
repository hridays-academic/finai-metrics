// Phase 31: what every surface is like up close, painted once by the graphics
// card when the models load (nothing to download, nothing worked out again).
//
// models/sheet.py's small pixel pictures say what a surface looks like: colour
// and height. From the height this makes, four times finer:
//   r, g  the slope at each point, for normal mapping: brick joints, grain, tiles
//   b     how much rougher or smoother than the model says
//   a     how deep it lies: joints and seams see less sky
// It also makes one square of smooth noise, for stains, worn paint, damp
// patches and grass that isn't all one green.
import { ClampToEdgeWrapping, DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, OrthographicCamera, PlaneGeometry, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, WebGLArrayRenderTarget, type WebGLRenderer } from "three";

/** The pictures, in the order models/sheet.py draws them. */
export const LAYERS = ["plain", "brick", "stone", "planks", "wood", "slate", "asphalt", "paving", "concrete", "turf", "canvas", "denim", "knit", "bark", "birch", "seam", "rubber", "plaid", "dots", "parquet", "paper", "cobble", "leather", "gravel", "label", "stripe", "ripple", "leafvein", "pine", "kerb", "panel", "weave", "book", "clean"];

/** Fine grain (how strong, how stretched along the picture), how uneven the shine is, how much light comes through. */
const FEEL: Record<string, [number, number, number, number]> = {
  plain: [0.1, 1, 0.16, 0],
  brick: [0.5, 1, 0.14, 0],
  stone: [0.38, 1, 0.16, 0],
  planks: [0.42, 9, 0.18, 0],
  wood: [0.26, 9, 0.2, 0],
  slate: [0.36, 2, 0.2, 0],
  asphalt: [0.8, 1, 0.2, 0],
  paving: [0.32, 1, 0.16, 0],
  concrete: [0.26, 1, 0.12, 0],
  turf: [0.5, 1, 0.1, 0.35],
  canvas: [0.24, 1, 0.08, 0.5],
  denim: [0.2, 1, 0.08, 0.05],
  knit: [0.3, 1, 0.08, 0.08],
  bark: [0.7, 5, 0.1, 0],
  birch: [0.24, 1, 0.12, 0],
  seam: [0.1, 1, 0.2, 0],
  rubber: [0.3, 1, 0.12, 0],
  leather: [0.3, 1, 0.16, 0],
  gravel: [0.6, 1, 0.1, 0],
  leafvein: [0.12, 3, 0.16, 0.9],
  pine: [0.12, 6, 0.1, 0.55],
  stripe: [0.18, 1, 0.08, 0.35],
  dots: [0.18, 1, 0.08, 0.35],
  plaid: [0.22, 1, 0.08, 0.1],
  kerb: [0.3, 1, 0.12, 0],
  cobble: [0.4, 1, 0.16, 0],
  weave: [0.16, 1, 0.1, 0],
};

const N = 256;

export const thru = (): Float32Array => {
  const a = new Float32Array(64);
  LAYERS.forEach((n, i) => (a[i] = FEEL[n]?.[3] ?? 0));
  return a;
};

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const FRAG = /* glsl */ `
precision highp sampler2DArray;
varying vec2 vUv; uniform sampler2DArray uSheet; uniform float uLayer; uniform vec4 uFeel;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// Noise that meets itself at the edges.
float n1(vec2 p, float cells){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 q = mod(i, cells), r = mod(i + 1.0, cells);
  return mix(mix(h1(q), h1(vec2(r.x, q.y)), f.x), mix(h1(vec2(q.x, r.y)), h1(r), f.x), f.y); }
// The height, each pixel's edge a small slope of its own.
float ht(vec2 uv){ vec2 p = uv * 64.0 - 0.5; vec2 i = floor(p), f = p - i; vec2 g = clamp((f - 0.5) / 0.42 + 0.5, 0.0, 1.0); g = g * g * (3.0 - 2.0 * g);
  float s = texture(uSheet, vec3((i + g + 0.5) / 64.0, uLayer)).a;
  float fine = n1(uv * vec2(128.0, 128.0 / uFeel.y), 128.0) * 0.6 + n1(uv * vec2(64.0, floor(64.0 / uFeel.y)), 64.0) * 0.4;
  return s + (fine - 0.5) * uFeel.x * 0.085; }
void main(){
  float e = 1.0 / ${N}.0; float h = ht(vUv);
  vec2 g = vec2(ht(vUv + vec2(e, 0.0)) - ht(vUv - vec2(e, 0.0)), ht(vUv + vec2(0.0, e)) - ht(vUv - vec2(0.0, e)));
  // Smudges and polished places, two sizes of them.
  float s = n1(vUv * 8.0, 8.0) * 0.6 + n1(vUv * vec2(32.0, floor(32.0 / uFeel.y)), 32.0) * 0.4;
  float rough = (s - 0.5) * 2.0 * uFeel.z + (0.5 - h) * 0.3;
  gl_FragColor = vec4(clamp(-g * 1.1 + 0.5, 0.0, 1.0), clamp(0.5 + rough, 0.0, 1.0), clamp(1.0 - max(0.0, 0.52 - h) * 1.5, 0.0, 1.0));
}`;

/** The finer pictures, one layer for each of the sheet's. */
export function paintDetail(r: WebGLRenderer, sheet: DataArrayTexture): WebGLArrayRenderTarget {
  const n = sheet.image.depth;
  const out = new WebGLArrayRenderTarget(N, N, n);
  const t = out.texture;
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.generateMipmaps = false;
  const m = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uSheet: { value: sheet }, uLayer: { value: 0 }, uFeel: { value: [0, 1, 0, 0] } }, depthTest: false, depthWrite: false });
  const q = new Mesh(new PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  const s = new Scene();
  s.add(q);
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const was = r.getRenderTarget();
  for (let i = 0; i < n; i++) {
    m.uniforms.uLayer.value = i;
    m.uniforms.uFeel.value = FEEL[LAYERS[i]] ?? [0.1, 1, 0.1, 0];
    t.generateMipmaps = i === n - 1; // smaller copies once, at the end
    r.setRenderTarget(out, i);
    r.render(s, cam);
  }
  r.setRenderTarget(was);
  m.dispose();
  q.geometry.dispose();
  return out;
}

/** Smooth noise in four sizes, one in each channel, that repeats without a seam. */
export function noiseSquare(): DataTexture {
  const M = 128;
  const a = new Uint8Array(M * M * 4);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) {
    const v = new Float32Array(M * M);
    let k = 1;
    let sum = 0;
    for (let o = 0; o < 4; o++) {
      const cells = [4, 8, 6, 16][c] * 2 ** o;
      if (cells > M) break;
      const g = Float32Array.from({ length: cells * cells }, rnd);
      for (let y = 0; y < M; y++)
        for (let x = 0; x < M; x++) {
          const fx = (x / M) * cells;
          const fy = (y / M) * cells;
          const ix = Math.floor(fx);
          const iy = Math.floor(fy);
          const s = (t: number) => t * t * (3 - 2 * t);
          const u = s(fx - ix);
          const w = s(fy - iy);
          const at = (p: number, q: number) => g[((iy + q) % cells) * cells + ((ix + p) % cells)];
          v[y * M + x] += k * ((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - w) + (at(0, 1) * (1 - u) + at(1, 1) * u) * w);
        }
      sum += k;
      k *= 0.5;
    }
    let lo = 9;
    let hi = -9;
    for (const x of v) {
      lo = Math.min(lo, x / sum);
      hi = Math.max(hi, x / sum);
    }
    for (let i = 0; i < v.length; i++) a[i * 4 + c] = Math.round(((v[i] / sum - lo) / (hi - lo)) * 255);
  }
  const t = new DataTexture(a, M, M, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.colorSpace = NoColorSpace;
  t.needsUpdate = true;
  void ClampToEdgeWrapping;
  return t;
}


/**
 * What the wind draws in sand and snow: long crests that wander, fork and die
 * out, steeper on one side. r, g the slope, b the height; a, lumps, as where
 * people have walked. Repeats without a seam.
 */
export function windSquare(): DataTexture {
  const M = 512;
  const TAU = Math.PI * 2;
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const field = (cells: number) => {
    const g = Float32Array.from({ length: cells * cells }, rnd);
    const s = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
      const fx = (x / M) * cells;
      const fy = (y / M) * cells;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const u = s(fx - ix);
      const w = s(fy - iy);
      const at = (p: number, q: number) => g[((iy + q) % cells) * cells + ((ix + p) % cells)];
      return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - w) + (at(0, 1) * (1 - u) + at(1, 1) * u) * w - 0.5;
    };
  };
  const [a4, a9, a3, l24, l60] = [field(4), field(9), field(3), field(24), field(60)];
  const H = new Float32Array(M * M);
  const L = new Float32Array(M * M);
  for (let y = 0; y < M; y++)
    for (let x = 0; x < M; x++) {
      const ph = TAU * ((4 * x + 21 * y) / M + a4(x, y) * 1.9 + a9(x, y) * 0.75);
      const ridge = 0.5 + 0.5 * Math.sin(ph + 0.42 * Math.sin(ph));
      H[y * M + x] = ridge * Math.min(1, Math.max(0.12, 0.72 + a3(x, y) * 1.5));
      L[y * M + x] = 0.5 + l24(x, y) * 0.7 + l60(x, y) * 0.3;
    }
  const a = new Uint8Array(M * M * 4);
  for (let y = 0; y < M; y++)
    for (let x = 0; x < M; x++) {
      const i = y * M + x;
      const gx = H[y * M + ((x + 1) % M)] - H[y * M + ((x + M - 1) % M)];
      const gy = H[((y + 1) % M) * M + x] - H[((y + M - 1) % M) * M + x];
      a.set([127.5 + Math.max(-1, Math.min(1, gx * 2.6)) * 127, 127.5 + Math.max(-1, Math.min(1, gy * 2.6)) * 127, H[i] * 255, Math.max(0, Math.min(1, L[i])) * 255], i * 4);
    }
  const t = new DataTexture(a, M, M, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.colorSpace = NoColorSpace;
  t.needsUpdate = true;
  return t;
}
