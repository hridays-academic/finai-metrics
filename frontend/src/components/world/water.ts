// Phase 37: one water for everything wet, from a fountain to the open sea. A
// place only says what it is like (Wet, below): its colours, how far it swells,
// whether it foams.
//
// Look down and you see the bed through it; look across and you see the sky.
// What stands near it is mirrored: the real scene, drawn a second time from
// below, at a reduced size, broken up by the ripples and gone in the distance.
// The sun and moon lay a path of small glints on it, never a second sun. Where
// it meets land there is foam, in small blocks like everything else, and shade.
// The dancing lines of light on the bottom are lux.ts's (USE_CAUSTIC).
import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DataTexture,
  DynamicDrawUsage,
  DoubleSide,
  Color,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  NoBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type IUniform,
  type Object3D,
  type WebGLRenderer,
} from "three";
import { GROW_GLSL, LUX, WAVE_GLSL } from "./lux";
import { LIGHT } from "./materials";

export type RGB = [number, number, number];
/** What one piece of water is like. */
export interface Wet {
  /** Where it is deep, and where you can see the bottom. */
  body: RGB;
  shore?: RGB;
  /** How far the ripples tilt it. */
  calm: number;
  /** How high the swell runs far out, and what is left of it near your building. Still water has none. */
  swell?: [number, number];
  /** Between these two depths (z) the open sea becomes the sheltered harbour. */
  shelter?: [number, number];
  /** How much of a white edge it has, 0 to 1. */
  foam?: number;
  /** How quickly the bottom is lost (larger: murkier). */
  murk?: number;
  /** How deep it is where nothing says so. */
  deep?: number;
  ice?: boolean;
  /** It runs to the horizon and mirrors the sky alone. */
  open?: boolean;
  /** Pale banks under the open water, 0 to 1: how much of the bottom comes near the surface. */
  banks?: number;
}

// The swell: three long waves that never fall into step. The boats ride the same ones (swellAt).
// Each: which way it runs, one over its length (times 2 pi), how fast, its share.
const WAVES = [
  [0.29, 0.957, 0.27, 0.82, 0.5],
  [-0.52, 0.854, 0.43, 1.13, 0.31],
  [0.82, 0.572, 0.67, 1.46, 0.19],
] as const;
const SWELL = /* glsl */ `
uniform vec4 uSwell; uniform float uTime;
float openK(float z) { return uSwell.w > uSwell.z ? 1.0 - smoothstep(uSwell.z, uSwell.w, z) : 0.0; }
vec3 swell(vec2 p) { // height, and how it slopes
  vec3 s = vec3(0.0); ${WAVES.map(([x, z, k, w, a]) => `{ vec2 d = vec2(${x.toFixed(3)}, ${z.toFixed(3)}); float f = dot(d, p) * ${k.toFixed(3)} - uTime * ${w.toFixed(3)}; s += vec3(sin(f), d * ${k.toFixed(3)} * cos(f)) * ${a.toFixed(3)}; }`).join(" ")}
  return s * mix(uSwell.y, uSwell.x, openK(p.y)); }`;

const VERT = /* glsl */ `
varying vec3 vAt; varying vec4 vM; varying vec3 vRise; uniform mat4 uTexM;
#define GROUND
${GROW_GLSL}
${SWELL}
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vRise = vec3(0.0);
  if (uSwell.x + uSwell.y > 0.0) { vRise = swell(w.xz); w.y += vRise.x * (1.0 - smoothstep(120.0, 260.0, distance(w.xz, cameraPosition.xz))); }
  w = grown(w);
  vAt = w.xyz; vM = uTexM * vec4(w.x, modelMatrix[3].y, w.z, 1.0); gl_Position = projectionMatrix * viewMatrix * w; }`;

const FRAG = /* glsl */ `
precision highp float;
varying vec3 vAt; varying vec4 vM; varying vec3 vRise; uniform sampler2D uMirror; uniform float uMirrorOn; uniform float uOpen; uniform float uBanks; uniform float uIce; uniform sampler2D uNoise; uniform sampler2D uRipple; uniform samplerCube uEnv; uniform float uCalm;
uniform sampler2D uMap; uniform vec4 uMapAt; uniform vec3 uShore; uniform vec4 uKind; // how much foam, how murky, how deep where the map says nothing
uniform vec3 uHor; uniform vec3 uMid; uniform vec3 uTop_; uniform vec3 uGlow; uniform vec3 uBodyDir; uniform float uNight; uniform float uPlain;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSkyK; uniform samplerCube uSky; uniform vec3 uHaze; uniform vec4 uHazeAt; uniform vec3 uBody; uniform vec4 uDrop; uniform float uLampOn; uniform vec4 uLampPos[6]; uniform vec3 uLampCol[6];
${SWELL}
${WAVE_GLSL}
float rnd(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 skyAt(float y) { float h = clamp(y, 0.0, 1.0); return mix(mix(uHor, uMid, smoothstep(0.0, 0.26, h)), uTop_, smoothstep(0.16, 0.8, h)); }
/* How deep, and how far from the nearest thing that stands in it. */
vec2 bed(vec2 p) { vec2 g = (p - uMapAt.xy) * uMapAt.z; vec2 e = abs(g - 0.5) * 2.0; if (uMapAt.w < 0.5 || max(e.x, e.y) > 0.995) return vec2(uKind.z, 9.0); return mix(texture2D(uMap, g).rg, vec2(uKind.z, 9.0), smoothstep(0.93, 0.995, max(e.x, e.y))); }
void main() {
  if (elsewhere(vAt)) discard;
  vec3 V = cameraPosition - vAt; float away = length(V); V /= away; vec2 p = vAt.xz; vec2 dx = dFdx(p), dy = dFdy(p); float wide = max(length(dx), length(dy)), thin = max(min(length(dx), length(dy)), 1e-4);
  float sea = openK(p.y); vec2 b = bed(p); float deep = b.x, off = b.y;
  // Wind: large soft patches where it is rougher or smoother, lighter or darker.
  float wind = texture2D(uNoise, p * 0.0043 + vec2(uTime * 0.0011, 0.0)).r * 0.6 + texture2D(uNoise, vec2(p.y, -p.x) * 0.0117 - uTime * 0.0017).g * 0.4;
  // Ripples in three sizes, each going its own way at its own speed.
  vec2 a = texture2D(uRipple, p * 0.297 + vec2(uTime * 0.021, uTime * 0.034)).rg - 0.5;
  vec2 c = texture2D(uRipple, mat2(0.78, 0.626, -0.626, 0.78) * p * 0.113 - vec2(uTime * 0.016, -uTime * 0.009)).rg - 0.5; c = vec2(0.78 * c.x + 0.626 * c.y, -0.626 * c.x + 0.78 * c.y);
  vec2 l = texture2D(uRipple, mat2(-0.36, 0.933, -0.933, -0.36) * p * 0.037 + vec2(uTime * 0.007, uTime * 0.011)).rg - 0.5; l = vec2(-0.36 * l.x + 0.933 * l.y, -0.933 * l.x - 0.36 * l.y);
  float tilt = uCalm * mix(1.0, 0.45 + 1.1 * wind, step(0.001, uSwell.x)) * mix(1.0, 1.9, sea); vec2 s = (a * 1.1 + c * 1.5 + l * 1.2) * 2.4 * tilt;
  // From high up the small ripples run together, so broader ones take over: swells, lanes where the wind has laid them smooth, banks, the shade of clouds.
  float high = uOpen * smoothstep(0.05, 0.3, thin), swellH = 0.5, lane = 0.0, shade_ = 0.0;
  if (high > 0.0) {
    // (Bent and gusty, each to its own beat, so that no square of it ever looks like the next.)
    vec2 warp = (texture2D(uNoise, p * 0.0037).rg - 0.5) * 46.0 + (texture2D(uNoise, p.yx * 0.0131).ba - 0.5) * 13.0;
    vec3 gust = smoothstep(0.32, 0.68, vec3(texture2D(uNoise, p * 0.0071 + uTime * 0.0008).r, texture2D(uNoise, p.yx * 0.0053).g, texture2D(uNoise, p * 0.0113 - uTime * 0.001).b));
    vec2 pw = p + warp; vec2 q1 = mat2(0.91, 0.415, -0.415, 0.91) * pw, q2 = mat2(0.67, -0.742, 0.742, 0.67) * (p - warp * 0.8), q3 = mat2(0.34, 0.94, -0.94, 0.34) * (p + warp.yx * 0.6);
    float near3 = 1.0 - smoothstep(0.25, 1.1, thin), near1 = 1.0 - 0.75 * smoothstep(0.7, 2.6, thin);
    vec3 b1 = texture2D(uRipple, q1 * 0.0215 + uTime * vec2(0.0031, 0.0046)).rgb - 0.5, b2 = texture2D(uRipple, q2 * 0.0083 - uTime * vec2(0.0012, 0.0017)).rgb - 0.5, b3 = texture2D(uRipple, q3 * 0.049 + uTime * vec2(-0.006, 0.009)).rgb - 0.5;
    b1 *= near1 * (0.25 + 1.1 * gust.x); b2 *= 0.4 + 0.9 * gust.y; b3 *= near3 * (0.15 + 1.15 * gust.z);
    b1.xy = vec2(0.91 * b1.x - 0.415 * b1.y, 0.415 * b1.x + 0.91 * b1.y); b2.xy = vec2(0.67 * b2.x + 0.742 * b2.y, -0.742 * b2.x + 0.67 * b2.y); b3.xy = vec2(0.34 * b3.x - 0.94 * b3.y, 0.94 * b3.x + 0.34 * b3.y);
    s += (b1.xy * 1.2 + b2.xy * 0.8 + b3.xy * 1.1) * 0.34 * high; swellH = 0.5 + (b1.z * 0.42 + b2.z * 0.3 + b3.z * 0.4) * high;
    vec2 r1 = mat2(0.94, 0.342, -0.342, 0.94) * p; float bend = texture2D(uNoise, p * 0.0031).b * 9.0;
    float n1 = texture2D(uNoise, vec2(r1.x * 0.0026 + uTime * 0.0006, (r1.y + bend) * 0.021)).r * 0.62 + texture2D(uNoise, vec2(r1.x * 0.008, (r1.y + bend) * 0.075 - uTime * 0.0012)).g * 0.38;
    lane = smoothstep(0.56, 0.6 + 0.02 * wide, n1) * high;
    shade_ = smoothstep(0.55, 0.61, texture2D(uNoise, p * 0.0026 + uTime * vec2(0.0009, 0.0003)).r * 0.8 + texture2D(uNoise, p * 0.011 + uTime * vec2(0.0012, 0.0003)).g * 0.2) * high;
  }
  // Rings from where a fountain falls.
  float d = length(p - uDrop.xy); if (d < uDrop.w) s += (p - uDrop.xy) / max(d, 0.01) * sin(d * 9.0 - uTime * 7.0) * uDrop.z * exp(-d * 0.55);
  // What is too small to see from here still makes it rough.
  float lost = smoothstep(0.06, 1.6, wide); float sig = tilt * mix(0.35, 1.35, lost);
  s += vRise.yz * (1.0 - smoothstep(1.0, 5.0, wide)); vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
  float nv = clamp(dot(N, V), 0.0, 1.0); float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0 * exp(-2.69 * sig)) / (1.0 + 22.7 * pow(sig, 1.5));
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  // (Open sea shows the sky alone: the light from all round was gathered at your door, and your own building is in it.)
  vec3 sky; if (uOpen > 0.5) { sky = skyAt(R.y + sig * 1.5); sky += uGlow * pow(max(dot(normalize(vec3(R.x, R.y * 0.4, R.z)), uBodyDir), 0.0), 9.0) * 0.16; } else sky = textureLod(uEnv, vec3(-R.x, R.yz), 0.6).rgb * uSkyK;
  vec3 back = sky;
  if (uMirrorOn > 0.0) {
    // Smeared up and down, as water does: near by it breaks into pieces, far off it is a soft streak.
    vec2 at = vM.xy / vM.w + s * vec2(0.09, 0.3); float long_ = 0.012 + 0.16 * sig; vec4 m = texture2D(uMirror, at) * 0.34 + texture2D(uMirror, at + vec2(0.002, long_)) * 0.24 + texture2D(uMirror, at - vec2(0.002, long_)) * 0.24 + texture2D(uMirror, at + vec2(-0.001, long_ * 2.3)) * 0.09 + texture2D(uMirror, at - vec2(-0.001, long_ * 2.3)) * 0.09;
    m.rgb *= 1.0 + 2.2 * uNight * smoothstep(0.35, 1.6, max(m.r, max(m.g, m.b)));
    back = mix(sky, m.rgb + sky * (1.0 - clamp(m.a, 0.0, 1.0)), uMirrorOn * (uOpen > 0.5 ? 1.0 - smoothstep(260.0, 460.0, away) : 1.0));
  }
  vec3 light = textureLod(uSky, vec3(0.0, 1.0, 0.0), 0.0).rgb * uSkyK + uSunCol * max(uSunDir.y, 0.0) * 0.2;
  // A path of glints towards the sun or moon: only those ripples shine that lean just so.
  float shine = 0.0, spark = 0.0;
  { vec3 H = normalize(uBodyDir + V); vec2 want = -H.xz / max(H.y, 0.05) - vRise.yz * 0.6; float w = max(sig, 0.035) * 1.15; float P = exp(-dot(want, want) / (2.0 * w * w)) * step(0.0, uBodyDir.y);
    float size = 0.16 * exp2(ceil(max(log2(sqrt(wide * thin) * 2.2 / 0.16), 0.0))); vec2 q = p + l * 1.4; vec2 i = floor(q / size); float h = rnd(i); float tw = 0.5 + 0.5 * sin(uTime * (1.4 + 2.2 * rnd(i.yx + 7.0)) + h * 40.0);
    float on = step(1.0 - P * 0.3, fract(h * 17.3) * 0.72 + tw * 0.28); float flat_ = smoothstep(0.7, 2.6, wide / size); spark = mix(on, P * 0.12, flat_); shine = P; }
  vec3 bright = (uSunCol * mix(0.55, 0.8, uNight) + uGlow * 0.5);
  // Its own colour: pale where it is shallow, then teal, then deep blue.
  if (uBanks > 0.0) deep *= 1.0 - 0.78 * uBanks * smoothstep(0.53, 0.66, texture2D(uNoise, p * 0.0048 + 0.37).b * 0.72 + texture2D(uNoise, p * 0.019).r * 0.28) * smoothstep(1.0, 6.0, off);
  float down = 1.0 - exp(-deep * uKind.y); vec3 own = mix(uShore, uBody, smoothstep(0.12, 0.92, down)) * mix(1.0, 0.74 + 0.52 * wind, step(0.001, uSwell.x)) * mix(1.0, 0.5 + swellH, high);
  float see = 1.0 - exp(-deep * uKind.y * 1.25 / max(0.35, nv)); vec3 o = own * light * 0.4 * see * (1.0 - F); float alpha = 1.0 - (1.0 - see) * (1.0 - F);
  // Shade against walls, piers and hulls.
  float shut = uMapAt.w > 0.5 ? 1.0 - mix(0.5, 0.62, high) * exp(-off * mix(1.1, 0.42, high)) : 1.0; shut *= 1.0 - 0.3 * shade_; o *= shut; back *= mix(1.0, shut, 0.6);
  // (Seen from above, what stands by the water still lies in it: water in a picture book always holds its town.)
  F = max(F, 0.17 * high * (0.6 + 0.8 * swellH)); o += back * lane * 0.13 +
    back * F * 1.12 + bright * (spark * mix(1.6, 1.1, uNight) + shine * 0.05) * (0.12 + F) * shut;
  for (int i = 0; i < 6; i++) { vec3 to = uLampPos[i].xyz - vAt; float d2 = dot(to, to); float r = uLampPos[i].w * 1.8; if (d2 > r * r || uLampOn < 0.01) continue; vec3 H = normalize(normalize(to) + V); vec2 want = -H.xz / max(H.y, 0.05) - s; float f = 1.0 - d2 / (r * r); o += uLampCol[i] * uLampOn * f * exp(-dot(want, want) / 0.006) * 0.012 * F; }
  // Foam, in blocks: a ragged line that breathes against whatever stands in the water, a second one on its way in, and white horses far out.
  if (uKind.x > 0.0 && uPlain < 0.5) {
    float cell = 0.24; vec2 q = wide < cell * 1.5 ? (floor(p / cell) + 0.5) * cell : p; float e = bed(q).y; vec4 n = texture2D(uNoise, q * 0.037 + uTime * 0.004); vec4 n2 = texture2D(uNoise, q * 0.11 - uTime * 0.006); float gaps = step(0.3, texture2D(uNoise, q * 0.19 + uTime * 0.009).g);
    float reach_ = 0.2 + 0.95 * n2.g * n.r + 0.13 * sin(uTime * 0.8 + n.b * 14.0); float foam = (1.0 - smoothstep(reach_ - 0.02, reach_ + 0.02 + wide * 0.5, e)) * gaps;
    float in_ = fract(uTime * 0.075 + n.g * 1.7); float ring = abs(e - mix(2.3, 0.35, in_)); foam = max(foam, (1.0 - smoothstep(0.09, 0.13 + wide * 0.5, ring)) * step(0.5, n2.r) * smoothstep(0.0, 0.25, in_) * (1.0 - smoothstep(0.75, 1.0, in_)) * 0.75);
    if (sea > 0.0) { float far = 0.55; vec2 w = wide < far * 1.5 ? (floor(p / far) + 0.5) * far : p; float k = texture2D(uNoise, w * vec2(0.021, 0.062) + vec2(uTime * 0.0035, uTime * 0.012)).a * 0.55 + texture2D(uNoise, w * vec2(0.047, 0.11) - vec2(0.0, uTime * 0.019)).g * 0.45; foam = max(foam, smoothstep(0.655, 0.68 + wide * 0.02, k + vRise.x * 0.12 + (wind - 0.5) * 0.16) * sea * mix(0.9, 0.45, smoothstep(1.0, 6.0, wide))); }
    foam *= uKind.x; o = mix(o, light * 0.62 + uSunCol * 0.12, foam); alpha = mix(alpha, 1.0, foam);
  }
  // Frozen: nothing to look down into; pale, with drifts of snow blown across it and the lines skates leave.
  if (uIce > 0.5) {
    float snow = smoothstep(0.5, 0.72, texture2D(uNoise, p * 0.035).r * 0.6 + texture2D(uNoise, p * vec2(0.09, 0.2)).g * 0.45); snow = max(snow, (1.0 - smoothstep(0.1, 0.9, off)) * 0.9);
    float cut = smoothstep(0.012, 0.0, abs(texture2D(uNoise, p * 0.021 + 0.3).b - 0.5)) + smoothstep(0.012, 0.0, abs(texture2D(uNoise, p.yx * 0.027).g - 0.5));
    // Cracks run down into it, and air is caught in it.
    float crack = smoothstep(0.02, 0.0, abs(texture2D(uNoise, p * 0.052 + 0.7).r - 0.5)) * 0.6 + smoothstep(0.78, 0.9, texture2D(uNoise, p * 0.4 + V.xz * 0.03).b) * 0.3;
    vec3 k = mix(uBody * (0.86 + 0.24 * texture2D(uNoise, p * 0.13).b) + 0.12 * clamp(cut + crack, 0.0, 1.0), vec3(0.8, 0.86, 0.94), snow) * light;
    o = mix(k, back, (0.16 + 0.72 * F) * (1.0 - 0.85 * snow)) + bright * spark * F * (1.0 - snow); alpha = 1.0;
  }
  // The sea keeps more of its colour in the haze than the land does, right out to its edge: a clean line, darker than the sky above it.
  float mist = smoothstep(uHazeAt.x, uHazeAt.y, away) * uHazeAt.z * (uOpen > 0.5 ? 0.3 : 1.0);
  gl_FragColor = vec4(mix(o, uHaze * alpha, mist), alpha);
}`;

/** Ripples, once for everybody: their slope, their height, and how sharp their crests are. Tiles without a seam. */
let ripples: DataTexture | null = null;
function rippleSquare(): DataTexture {
  if (ripples) return ripples;
  const M = 256;
  const X = new Float32Array(M * M);
  const Y = new Float32Array(M * M);
  const H = new Float32Array(M * M);
  let seed = 5;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Small waves that mostly run one way, of every length that fits the square a whole number of times.
  const sin = Float32Array.from({ length: M }, (_, i) => Math.sin((i / M) * Math.PI * 2));
  for (let w = 0; w < 26; w++) {
    const f = 2 + Math.floor(15 * r() ** 1.5);
    const way = 0.9 + (r() - 0.5) * 2.5;
    const kx = Math.round(Math.cos(way) * f);
    const ky = Math.round(Math.sin(way) * f) || 1;
    const amp = 1 / Math.hypot(kx, ky) ** 1.15;
    const at = Math.floor(r() * M);
    for (let y = 0; y < M; y++)
      for (let x = 0; x < M; x++) {
        const q = (kx * x + ky * y + at) & (M - 1);
        const i = y * M + x;
        const c = sin[(q + M / 4) & (M - 1)];
        H[i] += amp * sin[q];
        X[i] += amp * kx * c;
        Y[i] += amp * ky * c;
      }
  }
  const top = (a: Float32Array) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const g = Math.max(top(X), top(Y));
  const h = top(H);
  const a = new Uint8Array(M * M * 4);
  for (let i = 0; i < M * M; i++) a.set([127.5 + (X[i] / g) * 127, 127.5 + (Y[i] / g) * 127, 127.5 + (H[i] / h) * 127, 255], i * 4);
  const t = new DataTexture(a, M, M, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return (ripples = t);
}

/** The sheet of an open sea: small squares where you are, larger ones far off, so the swell can lift it. */
export function seaSheet(x0: number, x1: number, z0: number, z1: number): BufferGeometry {
  const line = (a: number, b: number, mid: number) => {
    const out = [a];
    for (let v = a; v < b; ) {
      const far = Math.max(0, Math.abs(v + 3 - mid) - 120);
      v = Math.min(b, v + 3.4 + far * 0.13);
      out.push(v);
    }
    return out;
  };
  const X = line(x0, x1, 0);
  const Z = line(z0, z1, Math.min(z1, Math.max(z0, -60)));
  const pos = new Float32Array(X.length * Z.length * 3);
  const ix: number[] = [];
  Z.forEach((z, j) => X.forEach((x, i) => pos.set([x, 0, z], (j * X.length + i) * 3)));
  for (let j = 1; j < Z.length; j++)
    for (let i = 1; i < X.length; i++) {
      const a = (j - 1) * X.length + i - 1;
      const d = a + X.length;
      ix.push(a, d, d + 1, a, d + 1, a + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(ix);
  return g;
}

/** Several sheets in one. */
export function joined(parts: BufferGeometry[]): BufferGeometry {
  const pos: number[] = [];
  const ix: number[] = [];
  for (const p of parts) {
    const from = pos.length / 3;
    for (const v of p.getAttribute("position").array) pos.push(v);
    for (const v of p.getIndex()!.array) ix.push(v + from);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(ix);
  return g;
}

export class Water {
  readonly mesh: Mesh;
  readonly uniforms: Record<string, IUniform>;
  private map: WebGLRenderTarget | null = null;
  private cam = new PerspectiveCamera();
  private swell: [number, number, number, number] = [0, 0, 0, 0];

  /** level: how high the surface lies. */
  constructor(g: BufferGeometry, public level: number, w: Wet = { body: [0.05, 0.3, 0.36], calm: 0.09 }) {
    this.uniforms = {
      ...LUX,
      uMirror: { value: null },
      uMirrorOn: { value: 0 },
      uTexM: { value: new Matrix4() },
      uBody: { value: new Vector3() },
      uShore: { value: new Vector3() },
      uKind: { value: new Vector4() },
      uCalm: { value: 0 },
      uSwell: { value: new Vector4() },
      uMap: { value: null },
      uMapAt: { value: new Vector4(0, 0, 0, 0) },
      uRipple: { value: rippleSquare() },
      uOpen: { value: 0 },
      uBanks: { value: 0 },
      uIce: { value: 0 },
      uDrop: { value: new Vector4(0, 0, 0, 0) },
      uHor: LIGHT.uHor,
      uMid: LIGHT.uMid,
      uTop_: LIGHT.uTop,
      uGlow: LIGHT.uSunGlow,
      uBodyDir: LIGHT.uSunDir,
      uSide: { value: 0 },
      uNight: LIGHT.uNight,
    };
    const m = new ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, m);
    this.mesh.renderOrder = 2;
    this.be(w);
  }
  private be(w: Wet) {
    const u = this.uniforms;
    (u.uBody.value as Vector3).set(...w.body);
    (u.uShore.value as Vector3).set(...(w.shore ?? (w.body.map((v, i) => v * 1.7 + [0.05, 0.12, 0.1][i]) as RGB)));
    (u.uKind.value as Vector4).set(w.foam ?? 0, w.murk ?? 0.55, w.deep ?? 1.1, 0);
    u.uCalm.value = w.calm;
    this.swell = [w.swell?.[0] ?? 0, w.swell?.[1] ?? 0, w.shelter?.[0] ?? 0, w.shelter?.[1] ?? 0];
    (u.uSwell.value as Vector4).set(...this.swell);
    u.uIce.value = w.ice ? 1 : 0;
    u.uOpen.value = w.open ? 1 : 0;
    u.uBanks.value = w.banks ?? 0;
  }

  /** The town that is leaving: its water, seen in the same mirror (land.ts). */
  beside(w: Water) {
    for (const k of ["uMirror", "uMirrorOn", "uTexM"]) this.uniforms[k] = (this.mesh.material as ShaderMaterial).uniforms[k] = w.uniforms[k];
    return this;
  }
  /** Another town's river: the same water in a new bed, so nothing has to be made ready again. */
  show(g: BufferGeometry, level: number, w: Wet) {
    this.mesh.geometry = g;
    this.level = level;
    this.be(w);
  }
  /** Where the bottom and the shores are (Shore, below). */
  over(t: WebGLRenderTarget | null, x: number, z: number, wide: number) {
    this.uniforms.uMap.value = t?.texture ?? null;
    (this.uniforms.uMapAt.value as Vector4).set(x - wide / 2, z - wide / 2, 1 / wide, t ? 1 : 0);
  }

  /** How high the swell lifts whatever floats at x, z, and how it leans there. */
  swellAt(x: number, z: number, t: number): [number, number, number] {
    const [far, near, a, b] = this.swell;
    if (!far && !near) return [0, 0, 0];
    const k = Math.min(1, Math.max(0, (z - a) / Math.max(1e-6, b - a)));
    const much = far + (near - far) * k * k * (3 - 2 * k);
    let h = 0;
    let sx = 0;
    let sz = 0;
    for (const [wx, wz, f, w, amp] of WAVES) {
      const q = (wx * x + wz * z) * f - t * w;
      h += Math.sin(q) * amp;
      sx += Math.cos(q) * amp * wx * f;
      sz += Math.cos(q) * amp * wz * f;
    }
    return [h * much, sx * much, sz * much];
  }

  private box = new Vector4();
  private none = new Color(0, 0, 0);
  private wasClear = new Color();
  /** The scene from below the surface, for this picture. `scale` of the full size; 0 turns it off. `k`: how much of it shows. */
  reflect(r: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, w: number, h: number, scale: number, hide: Object3D[] = [], k_ = 1) {
    const on = scale > 0 && k_ > 0 && camera.position.y > this.level;
    this.uniforms.uMirrorOn.value = on ? k_ : 0;
    if (!on) return;
    const pw = Math.max(16, Math.round(w * scale));
    const ph = Math.max(16, Math.round(h * scale));
    if (!this.map) {
      this.map = new WebGLRenderTarget(pw, ph, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter });
      this.uniforms.uMirror.value = this.map.texture;
    } else if (this.map.width !== pw || this.map.height !== ph) this.map.setSize(pw, ph);
    const c = this.cam;
    const eye = camera.position.clone();
    const to = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    eye.y = 2 * this.level - eye.y;
    to.y = -to.y;
    c.position.copy(eye);
    c.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    c.up.y = -c.up.y;
    c.lookAt(eye.clone().add(to));
    c.near = camera.near;
    c.far = camera.far;
    c.updateMatrixWorld();
    c.projectionMatrix.copy(camera.projectionMatrix);
    // World to a place in the picture.
    (this.uniforms.uTexM.value as Matrix4).set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Nothing below the surface gets into it (Lengyel's slanted near plane).
    const pl = new Plane(new Vector3(0, 1, 0), -this.level).applyMatrix4(c.matrixWorldInverse);
    const k = new Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    const e = c.projectionMatrix.elements;
    const q = this.box.set((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    k.multiplyScalar(2 / k.dot(q));
    e[2] = k.x;
    e[6] = k.y;
    e[10] = k.z + 1;
    e[14] = k.w;
    const was = hide.map((o) => o.visible);
    for (const o of hide) o.visible = false;
    this.mesh.visible = false;
    const t = r.getRenderTarget();
    // (Clear where there is only sky: the water works that out itself, and the sun and the hills never lie on it.)
    r.getClearColor(this.wasClear);
    const a = r.getClearAlpha();
    r.setClearColor(this.none, 0);
    r.setRenderTarget(this.map);
    r.clear();
    LUX.uPlain.value = 1;
    r.render(scene, c);
    LUX.uPlain.value = 0;
    r.setClearColor(this.wasClear, a);
    r.setRenderTarget(t);
    this.mesh.visible = true;
    hide.forEach((o, i) => (o.visible = was[i]));
  }
  dispose() {
    this.map?.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
  }
}

/**
 * Where the water ends and how deep it is: the land and the bed seen from
 * straight above, once for each town, on the graphics card. First how deep
 * each spot is, then how far it is to the nearest dry one.
 */
export class Shore {
  static readonly WIDE = 440;
  private static readonly N = 1280;
  private deep: WebGLRenderTarget;
  private way: WebGLRenderTarget;
  map: WebGLRenderTarget;
  private cam = new OrthographicCamera();
  private scene = new Scene();
  private eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private desk = new Scene();
  private quad = new Mesh(new PlaneGeometry(2, 2));
  private high: ShaderMaterial;
  private near: ShaderMaterial;
  /** The map before this one: the water of the town that is leaving still reads it. */
  was: WebGLRenderTarget | null = null;
  /** The next one is drawn on a paper of its own. */
  turn() {
    const old = this.map;
    this.map = this.was ?? new WebGLRenderTarget(Shore.N, Shore.N, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
    this.was = old;
  }
  constructor() {
    const paper = (depthBuffer: boolean) => new WebGLRenderTarget(Shore.N, Shore.N, { type: HalfFloatType, format: RGBAFormat, minFilter: depthBuffer ? NearestFilter : LinearFilter, magFilter: depthBuffer ? NearestFilter : LinearFilter, depthBuffer });
    this.deep = paper(true);
    this.way = paper(true);
    this.map = paper(false);
    this.high = new ShaderMaterial({ uniforms: { uLevel: { value: 0 } }, vertexShader: "varying float vY; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: "varying float vY; uniform float uLevel; void main(){ gl_FragColor = vec4(clamp(uLevel - vY, -1.0, 8.0), 0.0, 0.0, 1.0); }", side: DoubleSide, blending: NoBlending });
    const px = (Shore.WIDE / Shore.N).toFixed(5);
    this.near = new ShaderMaterial({
      uniforms: { t: { value: null }, uWay: { value: new Vector2() } },
      vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }",
      // Along one side, then along the other: the shortest way to dry land.
      fragmentShader: `uniform sampler2D t; uniform vec2 uWay; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 own = texelFetch(t, c, 0); float best = 1e3;
        for (int i = -16; i <= 16; i++) { ivec2 q = clamp(c + i * ivec2(uWay), ivec2(0), ivec2(${Shore.N - 1})); vec4 o = texelFetch(t, q, 0); float d = max(abs(float(i)) - (uWay.x > 0.5 ? 0.5 : 0.0), 0.0) * ${px}; float g = uWay.x > 0.5 ? (o.r < 0.01 ? d * d : 1e3) : o.g + d * d; best = min(best, g); }
        gl_FragColor = uWay.x > 0.5 ? vec4(own.r, best, 0.0, 1.0) : vec4(max(own.r, 0.0), min(sqrt(best), 9.0), 0.0, 1.0); }`,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
    });
    this.desk.add(this.quad);
    this.quad.material = this.near;
    this.quad.frustumCulled = false;
    const h = Shore.WIDE / 2;
    // (Looking down with z growing up the picture, so a place on the ground is a place in it.)
    Object.assign(this.cam, { left: -h, right: h, top: h, bottom: -h, near: 1, far: 400 });
    this.cam.updateProjectionMatrix();
  }
  /** `lands`: everything the water ends at. `stands`: what stands in it: middle, width, depth. */
  draw(r: WebGLRenderer, lands: (BufferGeometry | null)[], stands: [number, number, number, number][], level: number, x: number, z: number) {
    this.high.uniforms.uLevel.value = level;
    for (const g of lands) if (g) this.scene.add(new Mesh(g, this.high));
    let box: PlaneGeometry | null = null;
    if (stands.length) {
      box = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2) as PlaneGeometry;
      const m = new InstancedMesh(box, new ShaderMaterial({ vertexShader: "void main(){ gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }", fragmentShader: "void main(){ gl_FragColor = vec4(-0.5, 0.0, 0.0, 1.0); }", side: DoubleSide, blending: NoBlending }), stands.length);
      stands.forEach(([sx, sz, w, d], i) => m.setMatrixAt(i, new Matrix4().makeScale(w, 1, d).setPosition(sx, 12, sz)));
      this.scene.add(m);
    }
    for (const m of this.scene.children) m.frustumCulled = false;
    this.cam.position.set(x, 300, z);
    this.cam.matrixWorld.set(1, 0, 0, x, 0, 0, 1, 300, 0, 1, 0, z, 0, 0, 0, 1);
    this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false;
    this.cam.matrixWorldInverse.copy(this.cam.matrixWorld).invert();
    const was = r.getRenderTarget();
    const colour = r.getClearColor(new Color());
    const a = r.getClearAlpha();
    r.setClearColor(new Color(6, 0, 0), 1);
    r.setRenderTarget(this.deep);
    r.clear();
    r.render(this.scene, this.cam);
    r.setClearColor(colour, a);
    for (const [from, to, way] of [[this.deep, this.way, [1, 0]], [this.way, this.map, [0, 1]]] as const) {
      this.near.uniforms.t.value = from.texture;
      (this.near.uniforms.uWay.value as Vector2).set(way[0], way[1]);
      r.setRenderTarget(to);
      r.render(this.desk, this.eye);
    }
    r.setRenderTarget(was);
    for (const m of this.scene.children) if (m instanceof InstancedMesh) (m.material as ShaderMaterial).dispose();
    box?.dispose();
    this.scene.clear();
  }
  dispose() {
    for (const t of [this.deep, this.way, this.map, this.was]) t?.dispose();
    this.high.dispose();
    this.near.dispose();
    this.quad.geometry.dispose();
  }
}

/** What floats leaves a mark: shade under its sides, a thin ragged white line round it, and a wake when it moves. */
export class Hulls {
  readonly mesh: InstancedMesh;
  private at: InstancedBufferAttribute;
  /** How white the line round a boat at rest is: hardly there on still water. */
  readonly foam = { value: 1 };
  constructor(readonly max: number, map: IUniform) {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.at = new InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    g.setAttribute("iAt", this.at);
    void map;
    const m = new ShaderMaterial({
      uniforms: { ...LUX, uNoise: LUX.uNoise, uFoam: this.foam },
      vertexShader: "attribute vec4 iAt; varying vec2 vP; varying vec4 vS; varying vec2 vW; void main(){ vS = iAt; float tail = iAt.z * 9.0; vP = position.xz * (iAt.xy + 2.6); vP.x = position.x < 0.0 ? vP.x - tail : vP.x; if (iAt.z > 0.01) vP.y *= 1.0 + 1.6 * iAt.z * step(position.x, 0.0); vec4 w = instanceMatrix * vec4(vP.x, 0.0, vP.y, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `precision highp float; varying vec2 vP; varying vec4 vS; varying vec2 vW; uniform sampler2D uNoise; uniform samplerCube uSky; uniform float uSkyK; uniform vec3 uSunCol; uniform float uTime; uniform float uFoam;
        void main(){ float px = max(length(dFdx(vP)), length(dFdy(vP))); vec2 q = px < 0.25 ? (floor(vP / 0.16) + 0.5) * 0.16 : vP; vec2 h = vS.xy * 0.5;
          // A hull: straight sides, a pointed bow, a blunt stern.
          float bow = smoothstep(h.x * 0.15, h.x, vP.x); float half_ = h.y * (1.0 - bow * bow * 0.94); float bq = smoothstep(h.x * 0.15, h.x, q.x); float hq = h.y * (1.0 - bq * bq * 0.94);
          float d = max(abs(vP.y) - half_, abs(vP.x) - h.x), e = max(abs(q.y) - hq, abs(q.x) - h.x); vec2 n = texture2D(uNoise, vW * 0.09 + uTime * 0.012).rg;
          float dark = exp(-max(d, 0.0) * 2.2) * 0.62; float wide = 0.06 + 0.24 * n.r * n.g * 2.0 + 0.05 * sin(uTime * 1.1 + n.g * 12.0) + 0.16 * vS.z; float foam = (1.0 - smoothstep(wide, wide + 0.03 + px * 0.6, e)) * step(0.3, n.g + vS.z) * mix(uFoam, 1.0, min(vS.z * 4.0, 1.0)) / (1.0 + px * 2.0);
          // Behind it: two lines that part, and broken water between them.
          if (vS.z > 0.01) { float back = -h.x - q.x + h.x * 0.8; if (back > 0.0) { float arm = h.y * 0.85 + back * 0.2; float on = 1.0 - smoothstep(0.0, vS.z * 9.0 + h.x * 0.7, back); float line_ = 1.0 - smoothstep(0.1, 0.3, abs(abs(q.y) - arm)); float churn = step(abs(q.y), h.y * 0.75) * step(0.5, texture2D(uNoise, vec2(back * 0.1 + uTime * 0.25, q.y * 0.2)).g) * step(0.0, back - h.x * 0.8); foam = max(foam, max(line_ * step(0.32, n.r), churn * 0.8) * on * on); } }
          vec3 light = textureLod(uSky, vec3(0.0, 1.0, 0.0), 0.0).rgb * uSkyK * 0.62 + uSunCol * 0.12; dark *= step(-0.2, d + 0.4); float a = max(dark, foam); gl_FragColor = vec4(light * foam, a); }`,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.mesh = new InstancedMesh(g, m, max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }
  /** How long and wide each is at the water, and how fast it goes (0 to 1). */
  size(i: number, l: number, w: number, speed: number) {
    this.at.setXYZW(i, l, w, speed, 0);
    this.at.needsUpdate = true;
    this.mesh.count = Math.max(this.mesh.count, i + 1);
  }
  private m = new Matrix4();
  put(i: number, m: Matrix4, y: number) {
    const e = m.elements;
    const l = Math.hypot(e[0], e[2]) || 1;
    const [c, s] = [e[0] / l, e[2] / l];
    this.m.set(c, 0, -s, e[12], 0, 1, 0, y, s, 0, c, e[14], 0, 0, 0, 1);
    this.mesh.setMatrixAt(i, this.m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
    this.mesh.dispose();
  }
}
