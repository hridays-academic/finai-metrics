// Phase 31: one way of drawing for everything made in Blender, in the studio
// and in the game. A single short program does the whole job in one go:
// sun or moon with soft shadows, light from the sky, the scene's reflection,
// lamps at night, haze. What doesn't change with the hour is baked into the
// models (models/kit.py), so it costs nothing here.
//
// Each technique has its own switch (TECH), so the studio can show it with and
// without, and the quality levels can leave the dear ones out.
import {
  Color,
  CubeCamera,
  DepthTexture,
  BackSide,
  DoubleSide,
  FrontSide,
  HalfFloatType,
  LessEqualCompare,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Material,
  MeshBasicMaterial,
  MeshDepthMaterial,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  OrthographicCamera,
  PerspectiveCamera,
  RGBADepthPacking,
  Scene,
  ShaderMaterial,
  Texture,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  WebGLCubeRenderTarget,
  WebGLRenderTarget,
  type DirectionalLight,
  type IUniform,
  type Object3D,
  type WebGLRenderer,
} from "three";
import { leanFrag, leanVert } from "./lean";
import { LIGHT, SCREEN_GLSL } from "./materials";
import { REAL, type Baked } from "./real";
import { noiseSquare, paintDetail, thru } from "./surface";

export const LAMPS = 6;

/** What can be switched off, one by one. (rough is off: pictures of roughness made no difference anybody could see in seven scenes; each material still has its own shine.) */
export const TECH = { noise: true, normal: true, rough: false, ao: true, shadow: true, sss: true, rim: true, fog: true, mirror: true, caustic: true, beams: true, bloom: true, aces: true };
export type Tech = keyof typeof TECH;

/** Shared by every material: change a value and everything follows. */
export const LUX = {
  uSheet: REAL.uSheet,
  uFine: { value: null as Texture | null },
  uNoise: { value: null as Texture | null },
  uWind: { value: null as Texture | null }, // ripples the wind makes in snow and sand
  uThru: { value: thru() },
  uSunDir: { value: new Vector3(0.4, 0.8, 0.4) },
  uSunCol: { value: new Color(1, 1, 1) },
  uSky: { value: null as Texture | null }, // the light that falls on a surface facing each way, from everything round it
  uSkyK: { value: 1 },
  uEnv: { value: null as Texture | null },
  uShadow: { value: null as Texture | null }, // read with the card's own smooth comparison
  uShadowD: { value: null as Texture | null }, // the same picture, read as plain depth
  uShadowM: { value: new Matrix4() },
  uShadowAt: { value: new Vector4(40, 100, 4096, 0) }, // width and depth in the world, pixels, bias
  uFarShadow: { value: null as Texture | null },
  uFarM: { value: new Matrix4() },
  /** How far the town has rolled out from your building (Home, engine.enter): all of it, except for a second after Play. */
  uGrow: { value: 1e6 },
  uFarAt: { value: new Vector4(400, 400, 2048, 0) }, // w: 1 when there is one
  /** A bigger town takes a smaller one's place (grow.ts): how far from your building it has come, and that building's ground (x0, z0, x1, z1). */
  uWave: { value: -1e4 },
  /** The light that runs up your building when it keeps its shape (rebuild.ts), as it lies on the ground: whose ground, and its colour. */
  uBandAt: { value: new Vector4(0, 0, 0, 0) },
  uBand: { value: new Vector3(0, 0, 0) },
  uKeen: { value: 0 }, // how much more the panes catch of it: nothing in a rebuild
  uWaveAt: { value: new Vector4(0, 0, 0, 0) },
  uTall: { value: new Vector3(0, 0, 0) }, // from this height it goes by how high: the new one's height now, the old one's
  uLampOn: REAL.uLampOn,
  uBounce: REAL.uBounce,
  uLampPos: REAL.uLampPos,
  uLampCol: REAL.uLampCol,
  uLampsIn: { value: new Vector4(-1e5, -1e5, 1e5, 1e5) }, // none of them reaches out of this (x0, z0, x1, z1): most of the picture needn't ask
  uShadeTint: REAL.uShadeTint,
  uWet: { value: 0 },
  uRim: { value: new Color(0, 0, 0) },
  uHaze: REAL.uHaze,
  uHazeSun: { value: new Color(0, 0, 0) }, // the haze's colour towards the sun
  uHazeAt: { value: new Vector4(70, 460, 0.6, 0) }, // from, to, most, and how much lies low
  uPool: { value: Array.from({ length: 3 }, () => new Vector4(0, 0, 0, 0)) }, // the middle, and half its width and depth (depth 0: a round one)
  uPoolY: { value: new Vector3(-99, -99, -99) }, // how high its water lies
  uBed: { value: new Vector2(-99, 0) }, // how high the town's own water lies: light dances on whatever ground is below it
  uStir: { value: new Vector2(0, 99) }, // moving pictures that build on each other (steady.ts): a new pattern each time, and fewer looks at a soft shadow
  uMist: { value: new Vector4(0, 0, 0.12, 0.012) }, // how far it has drifted, how fast it thins with height and grows with distance
  uBase: { value: null as Texture | null }, // shade on the ground round whatever stands on it (ground.ts)
  uBaseAt: { value: new Vector4(0, 0, 0, 0) },
  // Rock far off (range.ts): its darkest and lightest, what lies on it where it is flat and what that is in patches, and
  // (uCragBy) how much steeper it lies than snow, whether it is snow, how plainly the beds differ in colour, and from what height on it is snow after all.
  uCragA: { value: new Vector3(0.085, 0.098, 0.13) },
  uCragB: { value: new Vector3(0.27, 0.262, 0.262) },
  uCragC: { value: new Vector3(0.7, 0.755, 0.86) },
  uCragD: { value: new Vector3(0.7, 0.755, 0.86) },
  uCragBy: { value: new Vector4(0, 1, 0, 0) },
  uTop: { value: new Vector4(1, 1, 1, 0) }, // what lies on whatever faces up in this place (snow), and how much
  uFoot: { value: new Vector4(1, 1, 1, 0) }, // what gathers at the foot of walls (sand), and how high
  uPlain: { value: 0 }, // 1 while the river's picture is drawn: small and broken up by waves, so it can do without the fine work
  uTime: LIGHT.uTime,
  uPost: LIGHT.uPost,
  uExp: LIGHT.uExp,
  uRing: LIGHT.uRing,
} satisfies Record<string, IUniform>;

const SOFT = 16; // pixels along each side of the soft light picture

/** Moves a corner by its one or two bones. The bones of everyone are rows of one small picture (folk.ts). */
export const BONES_GLSL = /* glsl */ `
attribute vec4 _bone; attribute vec4 iWho; uniform highp sampler2D uBones;
mat4 boneAt(float b, float row) { int x = int(b) * 3; int y = int(row); vec4 a = texelFetch(uBones, ivec2(x, y), 0), c = texelFetch(uBones, ivec2(x + 1, y), 0), d = texelFetch(uBones, ivec2(x + 2, y), 0);
  return mat4(a.x, c.x, d.x, 0.0, a.y, c.y, d.y, 0.0, a.z, c.z, d.z, 0.0, a.w, c.w, d.w, 1.0); }
mat4 boneMix() { mat4 a = boneAt(floor(_bone.x * 32.0), iWho.x); return _bone.z > 0.002 ? a * (1.0 - _bone.z) + boneAt(floor(_bone.y * 32.0), iWho.x) * _bone.z : a; }
`;

/** The town rolls out: the ground reaches this far, and what stands on it rises as the edge goes by. Your own things (whole models near the middle) are left alone. */
export const GROW_GLSL = /* glsl */ `uniform float uGrow;
vec4 grown(vec4 w) {
  #ifdef STAYS
  return w;
  #endif
  if (uGrow > 1e5) return w;
  float d = max(abs(w.x), abs(w.z));
  #if !defined(USE_INSTANCING) && !defined(GROUND) && !defined(BONES)
  if (d < 45.0) return w;
  #endif
  w.y *= 1.0 - smoothstep(uGrow * 0.55 - 5.0, uGrow, d);
  if (d > uGrow) w.xz *= uGrow / d;
  return w; }`;

/** Two towns at once, one inside the wave and one outside it, stone by stone (wave.ts): uSide 1 is the new one, -1 the old, 0 neither (always there). */
export const WAVE_GLSL = /* glsl */ `uniform float uWave; uniform vec4 uWaveAt; uniform float uSide; uniform vec3 uTall;
bool elsewhere(vec3 at) {
  if (uSide == 0.0) return false; vec2 p = at.xz;
  // (Ground as tall as a house, such as a dome's ribs, isn't cut open from the side: the old comes down, the new goes up.)
  if (uTall.x > 0.0 && at.y > uTall.x) return at.y + 3.0 * fract(sin(dot(floor(at / 1.3), vec3(12.9898, 78.233, 37.719))) * 43758.5453) > (uSide > 0.0 ? uTall.y : uTall.z);
  const float s = 1.1; vec2 c = floor(p / s); vec2 q = (c + 0.5) * s; vec2 e = max(uWaveAt.xy - q, q - uWaveAt.zw); float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
  bool here = d + (1.0 + 0.1 * abs(d)) * fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453) * step(-0.5, d + 0.5) < uWave;
  return uSide > 0.0 ? !here : here; }`;

const VERT = /* glsl */ `
attribute vec4 _mat; attribute vec4 color;
varying vec3 vAt; varying vec3 vN; varying vec4 vCol; varying vec4 vSkin; varying vec2 vTile; varying float vSeed;
#ifdef BAKED
attribute vec2 uv1; varying vec2 vLight;
#endif
#ifdef BONES
${BONES_GLSL}
#endif
#ifdef TINTED
attribute vec4 iTint; varying float vPart;
#endif
#if defined(RUST) || defined(AGED)
varying vec3 vSelf;
#endif
#if defined(SWAY) || defined(CLOTH)
uniform float uTime; uniform vec4 uRing;
#endif
uniform float uNear;
${GROW_GLSL}
void main() {
  vec3 p = position; vec3 n = normal; mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = m * instanceMatrix; vSeed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.311);
  #else
  vSeed = 0.0;
  #endif
  #ifdef BONES
  m = m * boneMix(); vSeed = iWho.y;
  #endif
  vec4 w = m * vec4(p, 1.0); mat3 r = mat3(m);
  #ifdef BONES
  vN = normalize(r * n);
  #else
  vN = normalize(r * (n / vec3(dot(r[0], r[0]), dot(r[1], r[1]), dot(r[2], r[2]))));
  #endif
  #ifdef SWAY
  // Leaves stir a little, each at its own time; a tap shakes one tree.
  float hi = clamp((w.y - 1.0) * 0.12, 0.0, 1.0);
  w.xz += hi * 0.05 * vec2(sin(uTime * 1.3 + w.x * 0.7 + w.y * 0.9), cos(uTime * 1.1 + w.z * 0.8 + w.y * 0.6));
  if (uRing.w != 0.0 && length(w.xz - uRing.xy) < 5.0) w.x += uRing.w * hi * 0.5;
  #endif
  #ifdef CLOTH
  // Cloth hangs still where it is tied (3.5 up) and moves most at its lower edge; what is stretched or strung higher ripples all over.
  { float L_ = floor(_mat.x * 64.0); if (L_ == 10.0 || L_ == 25.0) { float free_ = p.y > 3.55 ? 0.45 : clamp((3.5 - p.y) * 0.42, 0.0, 1.0); float gust = 0.55 + 0.45 * sin(uTime * 0.43 + w.x * 0.05); float s_ = sin(uTime * 2.3 + w.x * 1.5 + p.y * 2.1) + 0.5 * sin(uTime * 3.7 + w.z * 2.1 + p.y * 3.3); w.xyz += vec3(0.05, 0.05, 0.11) * s_ * free_ * gust; vN = normalize(vN + vec3(0.0, 0.0, 0.16) * cos(uTime * 2.3 + w.x * 1.5 + p.y * 2.1) * free_); } }
  #endif
  #if defined(RUST) || defined(AGED)
  vSelf = position;
  #endif
  w = grown(w);
  vAt = w.xyz; vCol = color;
  #ifdef USE_INSTANCING_COLOR
  vCol.rgb *= instanceColor;
  #endif
  vSkin = _mat; vTile = (uv - 0.5) * 64.0;
  #ifdef TINTED
  // Painted parts (models/kit.py marks them) take this one's own colour.
  vCol.rgb = _mat.y > 0.9995 ? iTint.rgb * vCol.rgb : vCol.rgb; vPart = floor(iTint.a * 0.5); vSeed = iTint.a - vPart * 2.0;
  if (vPart > 63.5) vPart = 1000.0 + m[3].y + (vPart - 64.0) * 0.1; // (going up or coming down: how high its walls stand now)
  #endif
  #ifdef BAKED
  vLight = uv1;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
${SCREEN_GLSL}
uniform float uPost; uniform float uExp; uniform vec4 uMist; uniform vec2 uStir;
#ifdef GROUND
${WAVE_GLSL}
#endif
varying vec3 vAt; varying vec3 vN; varying vec4 vCol; varying vec4 vSkin; varying vec2 vTile; varying float vSeed;
#ifdef TINTED
varying float vPart;
#endif
uniform sampler2DArray uSheet; uniform sampler2DArray uFine; uniform sampler2D uNoise; uniform float uThru[64];
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform samplerCube uSky; uniform float uSkyK; uniform samplerCube uEnv;
uniform sampler2DShadow uShadow; uniform highp sampler2D uShadowD; uniform mat4 uShadowM; uniform vec4 uShadowAt;
uniform sampler2DShadow uFarShadow; uniform mat4 uFarM; uniform vec4 uFarAt;
uniform float uLampOn; uniform vec3 uBounce; uniform vec4 uLampPos[${LAMPS}]; uniform vec3 uLampCol[${LAMPS}]; uniform vec4 uLampsIn; uniform vec3 uShadeTint;
uniform float uWet; uniform vec3 uRim; uniform vec3 uHaze; uniform vec3 uHazeSun; uniform vec4 uHazeAt; uniform float uFade; uniform float uLitAll; uniform float uPlain; uniform vec4 uTop; uniform vec4 uFoot;
#ifdef USE_CAUSTIC
uniform vec4 uPool[3]; uniform vec3 uPoolY; uniform float uTime; uniform vec2 uBed;
// Sunlight bent by the waves above: thin bright lines that wander and meet.
float dance(vec2 p) { vec2 a = textureLod(uNoise, p * 0.11 + uTime * 0.012, 1.0).rg; vec2 b = textureLod(uNoise, p * 0.13 - uTime * 0.015 + 0.4, 1.0).ba; vec2 q = p + (a + b - 1.0) * 1.5; float c = 1.0 - abs(textureLod(uNoise, q * 0.085, 1.0).r * 2.0 - 1.0); float d = 1.0 - abs(textureLod(uNoise, q * 0.075 + 0.37, 1.0).g * 2.0 - 1.0); return pow(clamp(min(c, 1.0) * 0.55 + d * 0.5, 0.0, 1.2), 9.0) * 1.9; }
#endif
#ifdef BAKED
varying vec2 vLight; uniform sampler2D uDay; uniform sampler2D uDark; uniform float uDarkMax;
#endif
uniform sampler2D uBase; uniform vec4 uBaseAt; uniform vec4 uBandAt; uniform vec3 uBand;
#if defined(RUST) || defined(AGED)
varying vec3 vSelf;
#endif
#ifdef CUT
uniform vec4 uCut; uniform vec4 uWash; uniform float uKeen;
#endif

// One pixel picture. Each pixel keeps a hard edge exactly one screen pixel soft: nothing swims, nothing blurs.
vec4 pixelAt(vec2 at, float layer, vec2 dx, vec2 dy) {
  vec2 w = max(abs(dx) + abs(dy), 1e-4); vec2 p = at - 0.5; vec2 i = floor(p); vec2 f = p - i;
  vec2 g = clamp((f - 0.5) / w + 0.5, 0.0, 1.0);
  return textureGrad(uSheet, vec3((i + g + 0.5) / 64.0, layer), dx / 64.0, dy / 64.0);
}
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// A flake of snow that turns its face to you.
float flake(vec2 p, float pix) { if (pix > 0.03) return 0.0; vec2 c = p * 17.0; vec2 i = floor(c); float h = hash(i); if (h < 0.955) return 0.0; vec2 d = fract(c) - 0.5 - (vec2(hash(i + 5.0), hash(i + 9.0)) - 0.5) * 0.6; float t = fract(h * 311.0 + dot(normalize(cameraPosition - vAt).xz, vec2(3.1, 4.7))); return smoothstep(0.82, 1.0, t) * (1.0 - smoothstep(0.06, 0.06 + pix * 17.0, length(d))) * (1.0 - smoothstep(0.018, 0.03, pix)); }

float shade(vec3 n, float nl, float away) {
  #ifdef USE_SHADOW
  vec3 at = vAt + n * uShadowAt.w * (1.6 - nl);
  vec4 c = uShadowM * vec4(at, 1.0); vec3 q = c.xyz; q.z -= 0.012 / uShadowAt.y;
  vec2 e = abs(q.xy - 0.5) * 2.0; float out1 = smoothstep(0.86, 0.98, max(e.x, e.y));
  float far = 1.0;
  if (uFarAt.w > 0.5 && out1 > 0.0) {
    vec3 f = (uFarM * vec4(vAt + n * uFarAt.x / uFarAt.z * 1.5, 1.0)).xyz; f.z -= 0.6 / uFarAt.y; vec2 ef = abs(f.xy - 0.5) * 2.0;
    if (max(ef.x, ef.y) < 1.0) { float t = 1.0 / uFarAt.z; far = (texture(uFarShadow, f) + texture(uFarShadow, f + vec3(t, 0.0, 0.0)) + texture(uFarShadow, f + vec3(0.0, t, 0.0)) + texture(uFarShadow, f + vec3(t, t, 0.0))) * 0.25; far = mix(far, 1.0, smoothstep(0.8, 1.0, max(ef.x, ef.y))); }
  }
  if (out1 >= 1.0 || q.z > 1.0) return far;
  float px = 1.0 / uShadowAt.z; float perPx = uShadowAt.x * px;
  #if SHADOW_TAPS > 4
  // Far off an edge is thinner than a pixel anyway: four looks are enough.
  if (away > 95.0 || uPlain > 0.5) { float s = 0.0; for (int i = 0; i < 4; i++) s += texture(uShadow, vec3(q.xy + (vec2(i & 1, i >> 1) * 2.4 - 1.2) * px, q.z)); return mix(s * 0.25, far, out1); }
  // How far above is what casts this shadow? Near: a crisp edge. Far: a wide one.
  float sum = 0.0, k = 0.0;
  for (int i = 0; i < 6; i++) { float a = float(i) * 2.39996; float r = sqrt((float(i) + 0.5) / 6.0) * 0.34 / perPx; float d = texture2D(uShadowD, q.xy + vec2(cos(a), sin(a)) * r * px).x; if (d < q.z - 0.0007) { sum += q.z - d; k += 1.0; } }
  if (k < 0.5) return mix(1.0, far, out1);
  if (k > 5.5) return mix(0.0, far, out1);
  float r = max(clamp(sum / k * uShadowAt.y * 0.045, 0.018, 0.42) / perPx, 1.5);
  // Each pixel turns the pattern a little, so a wide edge fades without steps.
  float turn = 6.2832 * grain(gl_FragCoord.xy + uStir.x); float s = 0.0, all = min(float(SHADOW_TAPS), uStir.y);
  for (int i = 0; i < SHADOW_TAPS; i++) { if (float(i) >= all) break; float a = float(i) * 2.39996 + turn; float h = sqrt((float(i) + 0.5) / all); s += texture(uShadow, vec3(q.xy + vec2(cos(a), sin(a)) * h * r * px, q.z)); }
  s /= all;
  #else
  float s = 0.0; for (int i = 0; i < 4; i++) s += texture(uShadow, vec3(q.xy + (vec2(i & 1, i >> 1) * 1.6 - 0.8) * px, q.z)); s *= 0.25;
  #endif
  return mix(s, far, out1);
  #else
  return 1.0;
  #endif
}
vec3 skyLight(vec3 n) { return textureLod(uSky, n, 0.0).rgb; }
vec2 gloss(float nv, float r) { vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022), c1 = vec4(1.0, 0.0425, 1.04, -0.04); vec4 q = r * c0 + c1; float a = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; return vec2(-1.04, 1.04) * a + q.zw; }
vec3 mirror(vec3 r, float rough) { return textureLod(uEnv, vec3(-r.x, r.yz), sqrt(rough) * 6.2).rgb; }
float ggx(float nh, float nl, float nv, float rough) { float a = max(rough * rough, 0.002); float a2 = a * a; float d = nh * nh * (a2 - 1.0) + 1.0; float v = 0.5 / max(nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2), 1e-4); return a2 / (d * d) * v; }

#ifdef USE_FOG
// Mist lies low and drifts in patches; far things fade; towards a low sun it takes the sun's colour.
vec3 haze(vec3 c, vec3 eye, float away) {
  float far = smoothstep(uHazeAt.x, uHazeAt.y, away) * uHazeAt.z; float low = 0.0;
  if (uHazeAt.w > 0.001) { float drift = 0.7 + 0.6 * texture2D(uNoise, vAt.xz * 0.004 + uMist.xy).r; low = exp(-max(vAt.y, 0.0) * uMist.z) * uHazeAt.w * drift * (1.0 - exp(-away * uMist.w)); }
  return mix(c, mix(uHaze, uHazeSun, pow(max(dot(eye, uSunDir), 0.0), 6.0)), clamp(far + low, 0.0, 0.97));
}
#endif
// Without the last step (post.ts), each thing is turned into screen colours as it is drawn.
vec3 done(vec3 c) { return uPost > 0.5 ? c : screen(c * uExp); }
#ifdef ROOMS
// Behind a far-off window there is a room: walls, floor and a lamp, worked out from where you look. No room is modelled.
vec3 room(vec2 at, vec3 eye, vec3 n, float seed, out float lit, out float cloth) {
  vec2 cell = floor(at); vec2 f = fract(at); float h = hash(cell + seed * 71.0); float h2 = hash(cell.yx + seed * 13.0 + 3.7);
  vec3 up = vec3(0.0, 1.0, 0.0); vec3 side = normalize(cross(up, n)); vec3 d = vec3(dot(eye, side), dot(eye, up), max(-dot(eye, n), 0.08));
  vec3 inv = 1.0 / (abs(d) + 1e-4); vec2 to = (step(0.0, d.xy) - f * 1.0) * sign(d.xy); float t = min(min(max(to.x, 0.0) * inv.x, max(to.y, 0.0) * inv.y), 0.9 * inv.z);
  vec3 q = vec3(f, 0.0) + d * t; bool back = q.z > 0.89;
  vec3 wall = mix(vec3(0.62, 0.5, 0.36), vec3(0.4, 0.5, 0.58), step(0.5, h2)); vec3 c = back ? wall : (abs(q.y - 0.5) > 0.49 ? (q.y < 0.5 ? vec3(0.3, 0.19, 0.11) : vec3(0.75, 0.72, 0.66)) : wall * 0.82);
  if (back) { vec2 p = abs(q.xy - vec2(0.3 + 0.4 * h, 0.58)); if (max(p.x, p.y * 0.8) < 0.13) c = mix(vec3(0.7, 0.25, 0.18), vec3(0.2, 0.38, 0.6), step(0.5, h)); if (q.y < 0.34 && abs(q.x - 0.6) < 0.24) c = vec3(0.24, 0.14, 0.09); }
  c *= 1.0 - q.z * 0.42;
  // Curtains, drawn back or half closed; some windows have a blind.
  float open = 0.12 + 0.24 * h2; float fold = 0.85 + 0.15 * sin(f.x * 70.0); cloth = h < 0.7 ? step(min(f.x, 1.0 - f.x), open * 0.72) : step(1.0 - open * 1.6, f.y);
  vec3 cl = mix(vec3(0.86, 0.8, 0.68), h2 > 0.6 ? vec3(0.65, 0.24, 0.2) : vec3(0.3, 0.45, 0.62), step(0.45, h)) * fold; c = mix(c, cl, cloth);
  lit = max(step(0.42, hash(cell + seed * 37.0 + 9.1)), uLitAll); return c;
}
// Behind a shop's glass: shelves of goods at the back, a display along the front, warm light.
// What's on the shelves: warm packets and tins, with the odd green or blue one.
vec3 goods(float h) { float k = floor(h * 8.0); vec3 c = k < 1.0 ? vec3(0.72, 0.2, 0.12) : k < 2.0 ? vec3(0.9, 0.62, 0.2) : k < 3.0 ? vec3(0.86, 0.78, 0.62) : k < 4.0 ? vec3(0.3, 0.45, 0.2) : k < 5.0 ? vec3(0.8, 0.4, 0.16) : k < 6.0 ? vec3(0.2, 0.36, 0.5) : k < 7.0 ? vec3(0.55, 0.32, 0.18) : vec3(0.92, 0.86, 0.74); return c * (0.8 + 0.3 * fract(h * 41.0)); }
vec3 shop(vec2 at, vec3 eye, vec3 n, float seed) {
  vec2 cell = floor(at); vec2 f = fract(at); vec3 up = vec3(0.0, 1.0, 0.0); vec3 side = normalize(cross(up, n)); vec3 d = vec3(dot(eye, side), dot(eye, up), max(-dot(eye, n), 0.08));
  vec2 q = f + d.xy / d.z * 0.55; float s = hash(cell + seed * 7.0); vec3 c = mix(vec3(0.7, 0.58, 0.42), vec3(0.62, 0.66, 0.66), step(0.5, s));
  if (q.x < 0.0 || q.x > 1.0) c *= 0.7; else if (q.y > 0.0 && q.y < 0.9) { vec2 g = vec2(q.x * 7.0, q.y * 4.5); vec2 i = floor(g); vec2 r = fract(g); float h = hash(i + cell * 3.0 + seed * 11.0); if (r.y < 0.1) c = vec3(0.36, 0.23, 0.13); else if (r.x > 0.12 && r.x < 0.88 && r.y < 0.45 + 0.45 * h) c = goods(h); else c *= 0.6; }
  if (q.y < 0.0) c = vec3(0.42, 0.3, 0.2);
  vec2 q2 = f + d.xy / d.z * 0.14; if (q2.y < 0.24) { float i = floor(q2.x * 5.0); float h = hash(vec2(i, 3.0) + cell + seed * 5.0); float r = fract(q2.x * 5.0); c = q2.y < 0.1 ? vec3(0.5, 0.34, 0.2) : (r > 0.15 && r < 0.85 && q2.y < 0.14 + 0.1 * h ? goods(fract(h * 3.7)) : c); }
  return c;
}
// How much of a pixel lies inside a rectangle: painted edges stay clean at any distance.
float within(vec2 f, vec2 a, vec2 b, vec2 w) { vec2 k = clamp((f - a) / w + 0.5, 0.0, 1.0) * clamp((b - f) / w + 0.5, 0.0, 1.0); return k.x * k.y; }
// The same windows as models/arch.py's STYLES: side, bottom, top, and a dark frame or a white one.
const vec4 STYLES[4] = vec4[4](vec4(0.27, 0.22, 0.82, 0.0), vec4(0.16, 0.26, 0.84, 1.0), vec4(0.24, 0.03, 0.80, 0.0), vec4(0.03, 0.32, 0.86, 1.0));
#endif

#if defined(GROUND) && defined(USE_NOISE)
uniform sampler2D uWind; uniform vec3 uCragA; uniform vec3 uCragB; uniform vec3 uCragC; uniform vec3 uCragD; uniform vec4 uCragBy;
#ifndef USE_CAUSTIC
uniform vec2 uBed;
#endif
// Ground nobody drew: snow, sand, rock and worn stone, shaped here from where it is, so it never repeats.
// Each part gives a slope (g) and says how light or dark it is.
float swell(vec2 p) { return texture2D(uNoise, p * 0.0113).r * 1.5 + texture2D(uNoise, p * 0.043 + 0.31).g * 0.42; }
vec2 swellBy(vec2 p, float e) { float h = swell(p); return vec2(swell(p + vec2(e, 0.0)) - h, swell(p + vec2(0.0, e)) - h) / e; }
// One small thing in some of the squares of a grid: where from its middle (xy, -1 to 1 across it), which one (z), and whether there is one (w).
vec4 strewn(vec2 p, float cell, float some, vec2 size) { vec2 i = floor(p / cell); float h = hash(i + 17.3); if (h > some) return vec4(9.0, 9.0, h, 0.0); vec2 c = (i + 0.25 + 0.5 * vec2(hash(i + 3.1), hash(i + 7.7))) * cell; float a = hash(i + 11.9) * 6.2832; vec2 d = p - c; d = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a)); return vec4(d / size, h / some, 1.0); }
float gPast = 1.0; // how much of the sun gets past what stands too far off to throw a real shadow
void softly(float kind, inout vec3 col, inout float rough, inout vec3 N, float away, float pix, out float snow, out float glint) {
  snow = 0.0; glint = 0.0; bool reef = abs(kind - 15.0) < 0.5; if (reef) kind = 5.0; bool along = kind > 15.5; if (along) kind -= 16.0; vec2 p = vAt.xz; vec2 g = vec2(0.0); float close = 1.0 - smoothstep(0.012, 0.06, pix); float mid_ = 1.0 - smoothstep(0.05, 0.35, pix);
  vec4 n1 = texture2D(uNoise, p * 0.017); vec4 n2 = texture2D(uNoise, p * 0.21);
  if (kind < 0.5) {
    // A sea of cloud seen from above: white where it swells, blue in the folds, its edges soft.
    float fold = clamp(N.y * 1.5 - 0.62 + (n1.g - 0.5) * 0.5 + (n2.r - 0.5) * 0.12 + vCol.a * 0.0, 0.0, 1.0); col = mix(vec3(0.5, 0.63, 0.86), vec3(0.97, 0.98, 1.0), fold); N = normalize(mix(N, vec3(0.0, 1.0, 0.0), 0.45)); rough = 1.0; return;
  }
  if (kind > 14.5) {
    // Water falling: long threads, whiter at the edges of each, thinner on the way down.
    float x_ = dot(vAt.xz, normalize(vec2(vN.z, -vN.x) + 1e-4)); float run = texture2D(uNoise, vec2(x_ * 0.21, vAt.y * 0.012)).r * 0.6 + texture2D(uNoise, vec2(x_ * 0.83, vAt.y * 0.03 + 0.4)).g * 0.4;
    col = mix(vec3(0.42, 0.62, 0.78), vec3(0.96, 0.98, 1.0), smoothstep(0.34, 0.62, run)); rough = 0.35; return;
  }
  // Two lines of tyres each way, wandering a little; and how far across one of them this is.
  vec2 r = along ? p.yx : p; float lane = r.y + (texture2D(uNoise, vec2(r.x * 0.013, 0.2)).r - 0.5) * 1.6; float ru = abs(fract(lane / 1.9) - 0.5) * 1.9; float rut = 1.0 - smoothstep(0.13, 0.24, ru);
  if (kind < 4.5) {
    snow = 1.0; float walked = step(1.5, kind) * (kind < 2.5 ? 0.85 : 0.6);
    float steep = 1.0 - N.y; vec2 roll = swellBy(p, 0.75); g += roll * (0.5 + min(steep * 12.0, 2.2)) * (1.0 - walked * 0.75);
    float blown = smoothstep(0.32, 0.7, n1.g) * (1.0 - walked); vec4 w = texture2D(uWind, p * vec2(0.058, 0.075) + n1.rb * 0.12); g += (w.rg - 0.5) * 0.34 * blown; float high = mix(0.5, w.b, blown);
    vec4 l = texture2D(uWind, p * 0.19); vec2 e = vec2(0.02, 0.0); if (mid_ > 0.0) { vec2 q = vec2(texture2D(uWind, p * 0.19 + e).a, texture2D(uWind, p * 0.19 + e.yx).a) - l.a; g += q * (0.35 + 1.5 * walked) * mid_; }
    float deep = 0.0;
    // Footprints: many on a path, a few across fresh snow. (Too small to see from the air: there a path has only their shade.)
    float foot = 1.0 - smoothstep(0.045, 0.085, pix);
    if (kind < 2.5 && foot > 0.0) for (int k = 0; k < 2; k++) { vec4 f = strewn(p + float(k) * 0.37, kind < 1.5 ? 1.7 : 0.62, kind < 1.5 ? 0.13 : 0.8, vec2(0.2, 0.105)); if (f.w > 0.5) { float d = length(f.xy); float in_ = 1.0 - smoothstep(0.72, 1.0, d); deep = max(deep, in_); g += normalize(f.xy + 1e-4) * smoothstep(0.55, 0.85, d) * (1.0 - smoothstep(0.85, 1.25, d)) * 0.7 * foot; } }
    if (kind < 2.5) deep = mix(walked * 0.3, deep, foot);
    if (kind > 2.5) { deep = max(deep, rut * (0.75 + 0.25 * step(0.5, fract(r.x * 5.0)) * close)); float side = sign(fract(lane / 1.9) - 0.5); vec2 q = vec2(0.0, side * smoothstep(0.1, 0.18, ru) * (1.0 - smoothstep(0.18, 0.3, ru)) * -0.5) * mid_; g += along ? q.yx : q; }
    if (kind > 3.5) { // a cleared road: asphalt in the ruts, packed snow between and at random
      float lies = smoothstep(0.42, 0.7, n1.b * 0.6 + n2.r * 0.35 + 0.18 - rut * 0.34); snow = lies * 0.9; col = mix(col * 0.82, vec3(0.6, 0.655, 0.74), lies * 0.86); g *= lies; rough = mix(0.42 + 0.4 * n2.b, 0.85, lies); }
    else { float lowly = smoothstep(0.95, 0.5, swell(p)); col *= 0.74 * mix(vec3(1.0), vec3(0.7, 0.83, 1.0), max(lowly * (0.55 + 0.45 * smoothstep(0.01, 0.06, steep)), smoothstep(0.03, 0.2, steep) * 0.6)) * mix(vec3(0.83, 0.9, 1.0), vec3(1.05, 1.03, 1.0), high) * (1.0 - 0.16 * deep * mid_) * mix(1.0, 0.93 + 0.14 * l.a, walked); rough = 0.8; }
    // Here and there a flake turns its face to you.
    if (snow > 0.4) glint = flake(p, pix);
  } else if (kind < 7.5) {
    float walked = step(5.5, kind);
    g += swellBy(p, 0.75) * 0.34 * (1.0 - walked * 0.6); float still_ = smoothstep(0.22, 0.6, n1.g + 0.12) * (1.0 - walked * 0.9);
    vec4 w = texture2D(uWind, p * 0.17 + n1.rb * 0.1); vec4 w2 = texture2D(uWind, p.yx * vec2(0.021, 0.016) + 0.3); g += ((w.rg - 0.5) * 0.62 * mid_ + (w2.gr - 0.5) * 0.3) * still_;
    float crest = (w.b - 0.45) * mid_ * still_; col *= 1.0 + crest * 0.2 + (n1.r - 0.5) * 0.18 + (n2.g - 0.5) * 0.07; col = mix(col, col * vec3(1.05, 0.97, 0.86), smoothstep(0.5, 0.9, n1.b));
    float deep = 0.0;
    if (kind > 5.5 && kind < 6.5 && mid_ > 0.0) { vec4 l = texture2D(uWind, p * 0.23); vec2 e = vec2(0.02, 0.0); g += (vec2(texture2D(uWind, p * 0.23 + e).a, texture2D(uWind, p * 0.23 + e.yx).a) - l.a) * 1.3 * mid_; for (int k = 0; k < 2; k++) { vec4 f = strewn(p + float(k) * 0.41, 0.7, 0.62, vec2(0.19, 0.1)); if (f.w > 0.5) { float d = length(f.xy); deep = max(deep, 1.0 - smoothstep(0.7, 1.0, d)); g += normalize(f.xy + 1e-4) * smoothstep(0.55, 0.85, d) * (1.0 - smoothstep(0.85, 1.3, d)) * 0.5 * mid_; } } }
    if (kind > 6.5) { deep = rut * 0.8; float side = sign(fract(lane / 1.9) - 0.5); vec2 q = vec2(0.0, side * smoothstep(0.1, 0.18, ru) * (1.0 - smoothstep(0.18, 0.3, ru)) * -0.35) * mid_; g += along ? q.yx : q; }
    col *= 1.0 - 0.14 * deep * mid_; rough = 0.93;
    // By moonlight sand has hardly any colour of its own.
    col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))) * vec3(0.9, 1.0, 1.22), 0.62 * uLampOn);
    // Small stones, each with its own shade.
    if (close > 0.0) { vec4 f = strewn(p, 0.85, 0.34, vec2(0.05, 0.036) * (0.7 + n2.a)); float d = length(f.xy); if (d < 1.9) { float on = 1.0 - smoothstep(0.9, 1.0 + pix * 14.0, d); col *= 1.0 - 0.3 * (1.0 - smoothstep(0.9, 1.9, d)) * close; col = mix(col, mix(vec3(0.42, 0.26, 0.15), vec3(0.6, 0.5, 0.4), f.z), on * close); g = mix(g, f.xy * 0.8, on * close); } }
  } else if (kind > 11.5) {
    // Moon dust: no wind and no water, so no ripples. Soft swells, small round pits with a raised rim, prints that never fade.
    g += swellBy(p, 0.75) * 0.3; col *= 1.0 + (n1.r - 0.5) * 0.2 + (n2.g - 0.5) * 0.08 * mid_; rough = 0.96;
    for (int k = 0; k < 2; k++) { float big = k == 0 ? 3.4 : 1.15; if (k == 1 && mid_ <= 0.0) break; vec4 f = strewn(p + float(k) * 0.53, big, k == 0 ? 0.3 : 0.15, vec2(big * 0.19) * (0.55 + 0.45 * hash(floor((p + float(k) * 0.53) / big) + 2.2))); if (f.w > 0.5) { float d = length(f.xy); float on = (k == 0 ? 1.0 - smoothstep(0.1, 0.6, pix) : mid_); if (d < 1.5) { float in_ = 1.0 - smoothstep(0.7, 1.0, d); col *= 1.0 - 0.12 * in_ * on; g += normalize(f.xy + 1e-4) * (smoothstep(0.2, 0.9, d) * (1.0 - smoothstep(0.9, 1.05, d)) - 0.55 * smoothstep(1.0, 1.12, d) * (1.0 - smoothstep(1.15, 1.5, d))) * 0.55 * on; } } }
    float deep = 0.0;
    if (kind > 12.5 && kind < 13.5 && mid_ > 0.0) for (int k = 0; k < 2; k++) { vec4 f = strewn(p + float(k) * 0.41, 0.74, 0.5, vec2(0.2, 0.1)); if (f.w > 0.5) { float d = length(f.xy); float in_ = 1.0 - smoothstep(0.75, 1.0, d); deep = max(deep, in_ * (0.6 + 0.4 * step(0.5, fract(f.x * 2.2)) * close)); g += normalize(f.xy + 1e-4) * smoothstep(0.6, 0.88, d) * (1.0 - smoothstep(0.88, 1.2, d)) * 0.4 * mid_; } }
    if (kind > 13.5) { deep = rut * (0.7 + 0.3 * step(0.5, fract(r.x * 4.0)) * close); float side = sign(fract(lane / 1.9) - 0.5); vec2 q = vec2(0.0, side * smoothstep(0.1, 0.18, ru) * (1.0 - smoothstep(0.18, 0.3, ru)) * -0.35) * mid_; g += along ? q.yx : q; }
    col *= 1.0 - 0.2 * deep * mid_; g *= 1.5;
  } else if (kind > 10.5) {
    // A quay: wet by the water's edge, with puddles in the low places, weed-dark joints and salt further back.
    float edge = abs(p.y - uBed.y); vec2 cell = floor(p); float h = hash(cell); col *= 0.9 + 0.18 * h;
    float near_ = 1.0 - smoothstep(1.5, 11.0, edge); float low = n1.g * 0.62 + n2.r * 0.38; float wet = near_ * smoothstep(0.62 - 0.3 * near_, 0.72 - 0.26 * near_, low); float pool = smoothstep(0.62, 0.68, low) * (0.35 + 0.65 * near_);
    col *= 1.0 - 0.5 * max(wet, pool); col = mix(col, col * vec3(0.86, 1.0, 0.88), near_ * 0.5); rough = mix(mix(rough, 0.22, wet), 0.05, pool); if (pool > 0.01) N = normalize(mix(N, normalize(vN), pool)); col = mix(col, vec3(0.7, 0.68, 0.63), smoothstep(0.6, 0.85, n1.b) * 0.22 * (1.0 - near_));
  } else if (kind < 8.5) {
    // Rock and snow on a mountain (models/peaks.py): the rock lies in beds, broken into blocks like big bricks, each turned a
    // little its own way. Snow lies wherever it is flat enough: whole fields high up, and the tops of blocks on a steep face.
    // vCol: how much sun gets past the other ridges, how much snow gathers here, how far off it stands, the open sky.
    vec3 m = vAt; vec3 w = normalize(vN); float dot_ = max(length(dFdx(m)), length(dFdy(m))) * 0.75; gPast = vCol.r;
    bool side = abs(w.x) > abs(w.z) * 1.25; float u = side ? m.z : m.x; vec2 wall_ = vec2(u, m.y);
    float b1 = texture2D(uNoise, m.xz * 0.0037 + m.y * 0.0021).r - 0.5; float b2 = texture2D(uNoise, wall_ * vec2(0.021, 0.017)).g - 0.5; float b3 = texture2D(uNoise, wall_ * vec2(0.09, 0.12) + 0.37).b - 0.5;
    float up = w.y + (vCol.g - 0.5) * 0.42; vec3 tilt = vec3(0.0); float shine = 0.0, gap = 0.0, bonus = 0.0;
    for (int k = 0; k < 2; k++) {
      // (Big beds, then smaller ones inside them. Each fades before it is smaller than a dot.)
      float high = k == 0 ? 11.0 : 3.7; float seen = 1.0 - smoothstep(high * 0.11, high * 0.3, dot_); if (seen <= 0.0) continue;
      float y = (m.y + u * 0.16 + b1 * 46.0 + b2 * high * 1.5) / high; float row = floor(y), v = y - row; float h1 = hash(vec2(row, k == 0 ? 3.1 : 8.7));
      float x = (u + b3 * high * 0.7) / (high * mix(0.9, 2.3, h1)) + h1 * 17.0; float col_ = floor(x), q = x - col_; float id = hash(vec2(row * 1.37 + 0.5, col_ + (side ? 51.0 : 7.0)));
      float e = dot_ / high; float wide_ = 0.05 + e; float top_ = smoothstep(0.74, 0.8 + e, v); float foot_ = 1.0 - smoothstep(0.03, 0.03 + wide_, v); float crack = 1.0 - smoothstep(0.02, 0.02 + wide_ * 0.6, min(q, 1.0 - q) * mix(0.9, 2.3, h1));
      float much = seen * (k == 0 ? 1.0 : 0.6);
      tilt += vec3(side ? 0.0 : id - 0.5, (hash(vec2(id * 91.0, row)) - 0.5) * 0.5, side ? id - 0.5 : 0.0) * 0.95 * much; tilt.y += top_ * 1.05 * much; shine += (id - 0.5) * 0.9 * much; gap = max(gap, max(foot_ * 0.75, crack * 0.6) * much);
      bonus += (top_ * (0.12 + 0.3 * h1) + (id - 0.5) * 0.2 - foot_ * 0.1) * much;
    }
    float bed = hash(vec2(floor((m.y + u * 0.16 + b1 * 46.0 + b2 * 16.5) / 11.0), 5.3)) - 0.5;
    float field = up + bonus + b2 * 0.24 + b1 * 0.2 + b3 * 0.07 + smoothstep(40.0, 260.0, m.y) * 0.05 * uCragBy.y - 0.665 + uCragBy.x; float lies = clamp(field / clamp(fwidth(field), 0.012, 0.12) + 0.5, 0.0, 1.0);
    snow = lies * uCragBy.y; vec3 rock = mix(uCragA, uCragB, clamp(0.42 + shine * 0.75 + b2 * 0.7 + b1 * 0.5 + bed * uCragBy.z, 0.0, 1.0)); rock = mix(rock, rock * vec3(1.16, 0.98, 0.84), smoothstep(0.0, 0.3, b1)) * (1.0 - gap * 0.72);
    // (A lip of snow or turf is thick: its edge is in shade.)
    float lip = lies * (1.0 - smoothstep(0.0, 0.07, field)); vec3 cover = mix(uCragC, uCragD, smoothstep(-0.12, 0.2, b2 + b1 * 0.8 + b3 * 0.5)) * (1.0 + b3 * 0.05) * (1.0 - lip * 0.2);
    // (Where it snows only high up: from this height on what lies there is white.)
    if (uCragBy.w > 0.0) { float white = smoothstep(-9.0, 9.0, m.y - uCragBy.w + b1 * 90.0 + b2 * 60.0 + (vCol.g - 0.5) * 40.0); cover = mix(cover, vec3(0.72, 0.77, 0.87) * (1.0 - lip * 0.2), white); snow = lies * white; }
    N = normalize(w + tilt * (1.0 - lies) + vec3(b2 * 0.5, 0.0, b3 * 0.35) * lies); col = mix(rock, cover, lies); rough = mix(0.82, mix(0.95, 0.8, uCragBy.y), lies);
  } else {
    // Stone underfoot: every slab a little different, worn at its edges, dust in the corners, petals blown about.
    float big = kind < 9.5 ? 1.0 : 0.5; vec2 cell = floor(p / big); float h = hash(cell); col *= 0.9 + 0.2 * h; col = mix(col, col * vec3(1.08, 0.94, 0.84), hash(cell + 31.0) * 0.6);
    float dust = smoothstep(0.42, 0.8, n1.g * 0.65 + n2.r * 0.4); col = mix(col, vec3(0.62, 0.43, 0.28), dust * 0.34); rough = mix(rough - 0.3 * smoothstep(0.45, 0.8, n1.b) , 0.95, dust); col *= 1.0 - 0.16 * smoothstep(0.62, 0.9, n1.r * 0.6 + n2.b * 0.4);
    if (h > 0.9 && close > 0.0) { float c = abs(p.x / big - cell.x - 0.5 + (n2.a - 0.5) * 0.7 + (p.y / big - cell.y - 0.5) * (h - 0.95) * 14.0); col *= 1.0 - 0.32 * (1.0 - smoothstep(0.006, 0.014 + pix, c)) * close; }
    if (mid_ > 0.0) for (int k = 0; k < 2; k++) { vec4 f = strewn(p + float(k) * 0.53, 0.8, 0.1 + 0.34 * n1.a, vec2(0.062, 0.034)); float d = length(f.xy); if (d < 1.8) { float on = 1.0 - smoothstep(0.85, 1.0 + pix * 16.0, d); col *= 1.0 - 0.22 * (1.0 - smoothstep(0.9, 1.8, d)) * mid_; col = mix(col, f.z < 0.5 ? vec3(0.86, 0.3, 0.02) : f.z < 0.8 ? vec3(0.9, 0.52, 0.04) : vec3(0.62, 0.05, 0.16), on * mid_); rough = mix(rough, 0.8, on); } }
  }
  if (reef) {
    // The net of light that waves throw on a sea floor: brightest where its lines cross; far off, only its glow.
    vec2 q = mod(p * 0.85 + (n1.rg - 0.5) * 7.0, 6.28318) - 250.0; vec2 w = q; float c = 1.0;
    for (int k = 0; k < 3; k++) { float t = 1.9 * (1.0 - 3.5 / float(k + 1)); w = q + vec2(cos(t - w.x) + sin(t + w.y), sin(t - w.y) + cos(t + w.x)); c += 1.0 / length(vec2(q.x / (sin(w.x + t) / 0.005), q.y / (cos(w.y + t) / 0.005))); }
    float net = clamp(pow(abs(1.17 - pow(c / 3.0, 1.4)), 8.0), 0.0, 1.0); float seen = 1.0 - smoothstep(0.12, 0.5, pix);
    col *= vec3(0.77, 0.9, 0.91) * (1.0 + mix(0.22, net * 1.5, seen) * (1.0 - 0.75 * uLampOn));
  }
  N = normalize(N + vec3(-g.x, 0.0, -g.y));
}
#endif

void main() {
  vec3 N = normalize(vN);
  #ifndef GROUND
  if (!gl_FrontFacing) N = -N;
  #endif
  #ifdef LEAFY
  N = normalize(vN); // both sides of a leaf are lit as the crown is
  #endif
  vec3 V = normalize(cameraPosition - vAt); float away = length(cameraPosition - vAt);
  #ifdef GROUND
  if (elsewhere(vAt)) discard;
  #endif
  #ifdef TINTED
  // A near and a plainer version change places by a short dissolve (city.ts): the dots one of them leaves out, the other draws.
  if (vPart > 500.0) { vec3 b = vec3(1.1, 0.62, 1.1); float row = floor(vAt.y / b.y); vec2 c = floor((vAt.xz + mod(row, 2.0) * b.xz * 0.5) / b.xz); if ((row + fract(sin(dot(vec3(c, row), vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 2.6) * b.y > vPart - 1000.0) discard; }
  else if (vPart > 0.5) { float g = grain(floor(gl_FragCoord.xy)); if (vPart < 32.5 ? g > vPart / 32.0 : g <= (vPart - 32.0) / 32.0) discard; }
  #endif
  #ifdef CUT
  // The rebuild (rebuild.ts): brick by brick, this far up and no further.
  #ifdef ONE_SIDE
  // Insides show only where the wall ends: elsewhere the back of a cloth would fight with its front.
  if (!gl_FrontFacing && vAt.y < uCut.x - 4.0) discard;
  #endif
  { vec3 size = vec3(uCut.z, uCut.z * 0.6, uCut.z); float row = floor(vAt.y / size.y); vec3 b = vec3(floor((vAt.xz + mod(row, 2.0) * size.xz * 0.5) / size.xz), row); if ((row + fract(sin(dot(b, vec3(12.9898, 78.233, 37.719))) * 43758.5453) * uCut.y) * size.y > uCut.x) discard; }
  #endif
  float layer = floor(vSkin.x * 64.0); float rough = vSkin.y; float metal = vSkin.z; float glow = vSkin.w; float ao = vCol.a; vec3 col = vCol.rgb; float snow = 0.0, glint = 0.0;
  #ifdef GROUND
  float soft = floor(glow * 32.0 + 0.5); glow = 0.0;
  #endif
  if (rough > 0.9995) rough = 0.55;
  #ifdef AGED
  // (Walls keep where rain runs in "metal", and their bare edges in "glow": models/depth.py aged.)
  float old_ = float((layer == 8.0 || layer == 1.0 || layer == 2.0) && metal < 0.5 && glow < 0.02); float stain = old_ * metal * 2.0; float worn = old_ * min(glow / 0.0115, 1.0); if (old_ > 0.5) { metal = 0.0; glow = 0.0; }
  #endif
  vec2 tx = vTile * 64.0; vec2 dx = dFdx(tx), dy = dFdy(tx);
  #ifdef ROOMS
  vec2 vTile_ = vTile; float layer_ = layer;
  vec4 pane = vec4(0.0); float paneK = 0.0; float band_ = 0.0;
  #ifdef CUT
  band_ = exp(-pow((vAt.y - uWash.w) / (uCut.w * 0.11 + 0.8), 2.0));
  #endif
  if (layer > 59.5) {
    vec2 f = fract(vTile); vec2 w = max(fwidth(vTile), vec2(1e-3)); float glassK = 1.0; vec2 at = vTile; vec3 bar = vec3(0.8); float barK = 0.0; float hid = 1.0; vec3 clear_ = vec3(1.0);
    if (layer > 62.5) {
      // Glass from floor to floor: a thin grid, a band at each storey, glass in the building's own colour.
      float g = within(f, vec2(0.035, 0.0), vec2(0.965, 0.86), w); bar = mix(vec3(0.035, 0.042, 0.05), col, 0.3); barK = 1.0 - g; clear_ = mix(vec3(0.62), col * 1.1, 0.75); glassK = 1.0; layer = 0.0; rough = 0.3; metal = 0.0; glow = 0.0;
    } else if (layer > 61.5) {
      vec4 st = STYLES[int(glow * 8.0)]; vec2 lo = vec2(st.x, st.y), hi = vec2(1.0 - st.x, st.z); glassK = within(f, lo, hi, w); layer = floor(metal * 64.0); metal = 0.0; glow = 0.0; rough = 0.8;
      vec2 t = vec2(0.035, 0.03); vec2 in_ = (f - lo) / (hi - lo); at = floor(vTile) + clamp(in_, 0.002, 0.998);
      bar = st.w > 0.5 ? vec3(0.025, 0.03, 0.04) : vec3(0.82, 0.78, 0.7); float mid = st.w > 0.5 ? 1.0 - smoothstep(0.018, 0.018 + w.x, abs(f.x - 0.5)) : 1.0 - smoothstep(0.018, 0.018 + w.y, abs(f.y - (lo.y + hi.y) * 0.5));
      barK = glassK * max(1.0 - within(f, lo + t, hi - t, w), mid);
      // Set back in the wall: the top and one side of the opening are in shade.
      hid = 0.55 + 0.45 * smoothstep(0.0, 0.22, hi.y - f.y);
      // A sill below, and the shade under it.
      float sill = within(f, vec2(lo.x - 0.05, lo.y - 0.05), vec2(hi.x + 0.05, lo.y), w); col = mix(col, vec3(0.72, 0.65, 0.53), sill); col *= 1.0 - 0.28 * within(f, vec2(lo.x - 0.03, lo.y - 0.12), vec2(hi.x + 0.03, lo.y - 0.05), w + 0.05);
      // The wall's own picture runs over the wall as it stands.
      vec3 side = normalize(vec3(vN.z, 0.0, -vN.x)); vTile_ = vec2(dot(vAt, side), vAt.y) * 0.5;
    }
    if (glassK > 0.001) {
      float lit = 1.0, cloth = 0.0; vec3 c = layer_ == 61.0 ? shop(at, -V, N, vSeed) : room(at, -V, N, vSeed, lit, cloth); if (layer_ == 60.0 && vSkin.w > 0.3) lit = vSkin.w > 0.6 ? 1.0 : uLitAll; vec3 R = reflect(-V, N); float nv = clamp(dot(N, V), 0.001, 1.0); vec2 g = gloss(nv, 0.05); float sl = max(dot(N, uSunDir), 0.0);
      // (High windows see the sky and the roofs opposite, not the lawn the reflection was taken from.)
      R.y = abs(R.y) * 0.75 + 0.06; R = normalize(R);
      if (layer_ == 63.0) { lit *= 0.8; cloth = 0.0; }
      vec3 inside = c * vec3(1.0, 0.64, 0.32) * uLampOn * lit * (cloth > 0.5 ? 0.6 : 1.1) * (layer_ == 61.0 ? 2.4 : 1.5);
      vec3 o = c * clear_ * skyLight(N) * uSkyK * (layer_ == 61.0 ? 1.0 : 0.62) * ao + inside + mirror(R, 0.04) * clear_ * (layer_ == 63.0 ? 0.3 + 0.7 * g.y + 0.2 * g.x : 0.1 + 0.04 * g.x + g.y) * uSkyK * mix(0.4, 1.0, ao) * 1.35;
      if (sl > 0.0) o += uSunCol * ggx(clamp(dot(N, normalize(uSunDir + V)), 0.0, 1.0), sl, nv, 0.12) * sl * 0.04 * shade(N, 1.0, away);
      if (barK > 0.0) o = mix(o, bar * (skyLight(N) * uSkyK * ao + uSunCol * 0.31831 * sl * (sl > 0.0 ? shade(N, sl, away) : 0.0)), barK);
      pane = vec4(o * hid, 1.0 + uLampOn * lit * 0.35 * (1.0 - barK)); paneK = glassK;
      #ifdef CUT
      pane += vec4(uWash.rgb * 0.7, 0.3) * band_ * uKeen;
      #endif
      if (paneK > 0.999) {
        #ifdef USE_FOG
        pane.rgb = haze(pane.rgb, -V, away);
        #endif
        gl_FragColor = vec4(done(pane.rgb), pane.a); return;
      }
    }
  }
  tx = vTile_ * 64.0; dx = dFdx(tx); dy = dFdy(tx);
  #endif
  vec4 pic = pixelAt(tx, layer, dx, dy);
  #ifdef BONES
  // (Plaid, dots and stripes are drawn as they are; a plain cloth's weave is only hinted at on somebody this small.)
  if (layer < 16.5 || layer > 25.5) pic.rgb = pic.rgb * 0.45 + 0.5 * 0.55;
  #endif
  col *= pic.rgb * 2.0;
  float near = 1.0 - smoothstep(0.35, 1.6, max(length(dx), length(dy)));
  #if defined(USE_NORMAL) || defined(USE_ROUGH)
  vec4 fine = vec4(0.5, 0.5, 0.5, 1.0); 
  fine = uPlain < 0.5 ? textureGrad(uFine, vec3(tx / 64.0, layer), dx / 64.0, dy / 64.0) : fine;
  #endif
  #ifdef USE_NORMAL
  if (uPlain < 0.5) {
    // Which way the picture runs over the surface, from how it changes on screen.
    vec3 px = dFdx(vAt), py = dFdy(vAt); vec3 t = px * dy.y - py * dx.y; vec3 b = py * dx.x - px * dy.x; float inv = inversesqrt(max(max(dot(t, t), dot(b, b)), 1e-20));
    float det = dx.x * dy.y - dx.y * dy.x; vec2 s = (fine.rg - 0.5) * BUMP * sign(det); N = normalize(N + (t * s.x + b * s.y) * inv);
  }
  #endif
  #ifdef USE_ROUGH
  float shiny = 1.0 - smoothstep(0.5, 1.0, metal) * 0.45;
  rough = clamp(rough + (fine.b - 0.5) * 0.9 * shiny * step(0.05, rough) * mix(0.5, 1.0, rough), 0.03, 1.0);
  #endif
  #if defined(GROUND) && defined(USE_NOISE)
  if (soft > 0.5 && uPlain < 0.5) softly(soft, col, rough, N, away, length(fwidth(vAt.xz)) * 0.7, snow, glint);
  else if (soft > 0.5) snow = float(mod(soft, 16.0) < 4.5);
  if (soft < 0.5)
  #endif
  #ifdef USE_NOISE
  if (glow < 0.02 && metal < 0.6 && uPlain < 0.5) {
    // Things out of doors are never all one colour: patches, weather below ledges, dust near the ground.
    vec3 a = abs(vN); vec2 q = a.y > 0.6 ? vAt.xz : a.x > a.z ? vAt.zy : vAt.xy;
    #ifdef MOVES
    q = vTile * 2.0;
    #endif
    vec4 n1 = texture2D(uNoise, q * 0.021 + vSeed); vec4 n2 = texture2D(uNoise, q * 0.13);
    float road = float(layer == 6.0); float turf = float(layer == 9.0);
    float patches = (n1.r - 0.5) * 0.16 + (n2.g - 0.5) * 0.1; col *= 1.0 + patches * (1.0 + turf * 0.9 + road * 0.5);
    col = mix(col, col * vec3(1.16, 1.05, 0.72), turf * smoothstep(0.55, 0.85, n1.b) * 0.6);
    #ifndef MOVES
    float up = 1.0 - smoothstep(0.0, 2.4, vAt.y); col *= 1.0 - (1.0 - step(0.6, a.y)) * up * (0.1 + 0.16 * n2.r);
    float streak = texture2D(uNoise, vec2(q.x * 0.31, q.y * 0.017)).g; col *= 1.0 - (1.0 - step(0.6, a.y)) * smoothstep(0.62, 0.95, streak) * 0.13 * (1.0 - ao * 0.6);
    // Damp places on the road, and all of it after rain.
    float wet = road * clamp(smoothstep(0.6, 0.78, n1.g) * 0.8 + uWet, 0.0, 1.0); rough = mix(rough, 0.16 + 0.2 * n2.a, wet * 0.85); col *= 1.0 - 0.34 * wet;
    #endif
    #ifdef USE_ROUGH
    rough = clamp(rough + (n2.b - 0.5) * 0.22 * step(0.12, rough), 0.03, 1.0);
    #endif
  }
  #endif
  #if defined(AGED) && defined(USE_NOISE)
  // Walls that have stood in the sun for a hundred years: paint gone pale in clouds, plaster fallen off the brick, rain run
  // down from the sills, a damp foot, bare edges.
  if (old_ > 0.5 && uPlain < 0.5 && abs(vN.y) < 0.6) {
    vec3 sd = normalize(vec3(vN.z, 0.0, -vN.x)); vec2 q = vec2(dot(vAt, sd), vAt.y); float seed_ = vSeed * 7.0;
    vec4 a1 = texture2D(uNoise, q * vec2(0.034, 0.045) + seed_); vec4 a2 = texture2D(uNoise, q * 0.27 + seed_);
    float cloud = (a1.r - 0.5) * 1.1 + (a2.g - 0.5) * 0.5; float grey = dot(col, vec3(0.3, 0.55, 0.15));
    col = mix(col, vec3(grey) * vec3(1.16, 1.08, 0.94), clamp(cloud * 0.7, 0.0, 0.34)); col *= 1.0 + cloud * 0.3;
    if (layer == 8.0) {
      float low_ = smoothstep(2.2, 0.0, vSelf.y) * 0.07 + worn * 0.05 + stain * 0.03; float keep = a1.b * 0.66 + a2.r * 0.24 + texture2D(uNoise, q * 1.9).a * 0.1 + low_; float up_ = texture2D(uNoise, (q + vec2(0.05, 0.09)) * vec2(0.034, 0.045) + seed_).b * 0.66 + texture2D(uNoise, (q + vec2(0.05, 0.09)) * 0.27 + seed_).r * 0.24 + texture2D(uNoise, (q + vec2(0.05, 0.09)) * 1.9).a * 0.1 + low_;
      float gone = smoothstep(FALLEN, FALLEN + 0.008, keep); float lip = gone * (1.0 - smoothstep(FALLEN, FALLEN + 0.02, up_)); float rim = smoothstep(FALLEN - 0.022, FALLEN, keep) * (1.0 - gone);
      vec3 brick_ = pixelAt(tx, 1.0, dx, dy).rgb * 2.0 * UNDER; col = mix(col, brick_ * (1.0 - 0.45 * lip), gone); col = mix(col, vec3(0.62, 0.55, 0.45), rim * 0.4); rough = mix(rough, 0.92, gone);
    }
    float run = texture2D(uNoise, vec2(q.x * 0.55, q.y * 0.03) + seed_).g * 0.6 + texture2D(uNoise, vec2(q.x * 1.7, q.y * 0.06)).r * 0.4; col *= 1.0 - vec3(0.44, 0.48, 0.52) * stain * (0.35 + 0.65 * smoothstep(0.38, 0.66, run));
    float damp = smoothstep(1.5, 0.0, vSelf.y + (a2.b - 0.5) * 1.7); col *= mix(vec3(1.0), vec3(0.66, 0.62, 0.55), damp * 0.75);
    col = mix(col, col * 1.2 + 0.035, worn * smoothstep(0.42, 0.6, a2.a) * 0.6);
  }
  // Roofs: no two of one age. Some gone dark, some dusty, moss where the rain sits.
  if (layer == 5.0 && uPlain < 0.5) {
    float r1 = fract(vSeed * 13.7), r2 = fract(vSeed * 29.3); vec4 a1 = texture2D(uNoise, vAt.xz * 0.07 + vSeed * 7.0);
    col *= mix(vec3(0.72, 0.7, 0.74), vec3(1.1, 1.04, 0.92), r1); col = mix(col, vec3(dot(col, vec3(0.4, 0.5, 0.1))) * vec3(1.25, 1.08, 0.88), r2 * 0.4); col *= 1.0 + (a1.r - 0.5) * 0.55; col = mix(col, vec3(0.16, 0.17, 0.08), smoothstep(0.6, 0.8, a1.g) * 0.4);
  }
  #endif
  #ifdef RUST
  // Boats that work for a living: rust run down from the rail, paint flaked off near the water, weed at the waterline.
  if (length(vSelf.xz) > 1.1 && vSelf.y < 3.0 && abs(vN.y) < 0.75 && glow < 0.02) {
    float run = texture2D(uNoise, vec2(vSelf.x * 0.23 + vSeed, vSelf.y * 0.02)).g * 0.75 + texture2D(uNoise, vec2(vSelf.x * 0.9, vSelf.y * 0.07)).r * 0.25; float flake = texture2D(uNoise, vSelf.xy * 0.33 + vSeed).b * 0.6 + texture2D(uNoise, vSelf.xy * 1.3).a * 0.4;
    float r_ = smoothstep(0.6, 0.78, run) * smoothstep(2.6, 0.6, vSelf.y); float f_ = smoothstep(0.63, 0.66, flake) * smoothstep(1.7, 0.2, vSelf.y); col = mix(col, vec3(0.46, 0.42, 0.37), f_ * 0.7); col = mix(col, vec3(0.3, 0.1, 0.03), r_ * 0.62); col = mix(col, vec3(0.05, 0.09, 0.05), smoothstep(0.16, 0.02, vSelf.y) * 0.6); rough = mix(rough, 0.9, max(r_, f_)); metal *= 1.0 - r_;
  }
  #endif
  #if !defined(MOVES) && !defined(GROUND) && !defined(BONES) && !defined(GLASSY)
  // What this place leaves on things: snow on whatever faces up, sand at the foot of a wall.
  if (uTop.w > 0.0 && normalize(vN).y > 0.05) { // (nothing lies on a wall)
    float n = texture2D(uNoise, vAt.xz * 0.11 + vAt.y * 0.07).g + texture2D(uNoise, vAt.xz * 0.37).r - 1.0;
    float up = normalize(vN).y; float k = smoothstep(0.42, 0.62, up + n * 0.35) * uTop.w * smoothstep(0.02, 0.1, ao) * (1.0 - glow);
    col = mix(col, uTop.rgb, k); rough = mix(rough, 0.7, k); metal *= 1.0 - k; snow = k;
    if (k > 0.6) glint = flake(vAt.xz + vAt.y * 0.37, length(fwidth(vAt)) * 0.7);
  }
  if (uFoot.w > 0.0 && vAt.y < uFoot.w * 2.0) {
    float n = texture2D(uNoise, vec2(vAt.x + vAt.z, vAt.x - vAt.z) * 0.06).r; float k = 1.0 - smoothstep(uFoot.w * (n - 0.15), uFoot.w * (n + 0.35), max(vAt.y, 0.0));
    col = mix(col, uFoot.rgb, k * 0.85 * (1.0 - glow)); rough = mix(rough, 0.9, k); metal *= 1.0 - k;
  }
  #endif
  #ifdef USE_AO
  #if defined(USE_NORMAL) || defined(USE_ROUGH)
  float crease = mix(1.0, fine.a, 0.75);
  #else
  float crease = 1.0;
  #endif
  #endif
  vec3 open = vec3(1.0), dark = vec3(0.0);
  #ifdef BAKED
  open = texture2D(uDay, vLight).rgb; open *= open; dark = texture2D(uDark, vLight).rgb; dark = dark * dark * uDarkMax;
  // Thin cloth has a top and an underside in one place, and in the baked picture they hide each other from the sky.
  #ifdef USE_SSS
  open = max(open, vec3(0.46) * smoothstep(0.1, 0.3, uThru[int(layer)]));
  #endif
  #else
  open = vec3(ao);
  #ifdef GROUND
  // (r: shade at the foot of things. g: light from the windows round about, for the night.)
  { vec2 g = (vAt.xz - uBaseAt.xy) * uBaseAt.z; vec2 e = abs(g - 0.5) * 2.0; if (uBaseAt.w > 0.5 && max(e.x, e.y) >= 1.0) open *= 0.94; else if (uBaseAt.w > 0.5) { vec2 b = mix(texture2D(uBase, g).rg, vec2(0.94, 0.0), smoothstep(0.9, 1.0, max(e.x, e.y))); open *= b.r; float lit_ = b.g * b.g * (0.55 + 0.9 * texture2D(uNoise, vAt.xz * 0.055).g); dark += vec3(1.0, 0.56, 0.24) * lit_ * smoothstep(3.0, 0.0, vAt.y) * 1.9 * uLampOn; } }
  #endif
  #endif
  #if !defined(GROUND) && !defined(BAKED) && !defined(BONES) && !defined(GLASSY)
  // Shop fronts and lanterns light the walls, stalls and cloth beside them too, less and less higher up.
  if (uLampOn > 0.01 && vAt.y < 9.0 && uBaseAt.w > 0.5 && uPlain < 0.5) { vec2 g = (vAt.xz + vN.xz * 1.4 - uBaseAt.xy) * uBaseAt.z; if (max(abs(g.x - 0.5), abs(g.y - 0.5)) < 0.48) { float l_ = texture2D(uBase, g).g; dark += vec3(1.0, 0.55, 0.23) * l_ * l_ * exp(-max(vAt.y, 0.0) * 0.36) * (0.62 - 0.38 * normalize(vN).y) * 1.15 * uLampOn; } }
  #endif
  #ifndef USE_AO
  open = vec3(0.72);
  #else
  open *= crease;
  #endif
  float openY = clamp(dot(open, vec3(0.333)), 0.0, 1.0);
  float nv = clamp(dot(N, V), 0.001, 1.0); vec3 L = uSunDir; float nl = clamp(dot(N, L), 0.0, 1.0); float flat_ = dot(normalize(vN), L);
  float lit = 1.0;
  #ifdef USE_SSS
  // How much light this stuff lets through: leaves, petals, cloth, and a little through skin.
  float th = uThru[int(layer)];
  #ifdef BONES
  th = layer == 33.0 && vCol.r > vCol.b * 1.25 ? 0.22 : th * 0.2;
  #endif
  #ifdef LEAFY
  th = max(th, 0.8);
  #endif
  if (nl > 0.0 || th > 0.0) lit = shade(normalize(vN), max(flat_, 0.0), away);
  #else
  if (nl > 0.0) lit = shade(normalize(vN), max(flat_, 0.0), away);
  #endif
  #if defined(GROUND) && defined(USE_NOISE)
  lit *= gPast;
  #endif
  vec3 base = col * (1.0 - metal); vec3 f0 = mix(vec3(0.04), col, metal);
  vec3 H = normalize(L + V); float nh = clamp(dot(N, H), 0.0, 1.0); vec3 F = f0 + (1.0 - f0) * pow(1.0 - clamp(dot(V, H), 0.0, 1.0), 5.0);
  // Snow: light goes in and comes out again a little further on, and its shade is the sky's blue.
  if (snow > 0.0) nl = mix(nl, smoothstep(-0.25, 1.0, dot(N, L)), 0.35 * snow);
  // The sun or the moon.
  vec3 o = uSunCol * lit * nl * (base * 0.31831 + F * ggx(nh, nl, nv, rough));
  #ifdef USE_CAUSTIC
  { float deep = -1.0;
    #ifdef GROUND
    deep = uBed.x - vAt.y;
    #endif
    for (int i = 0; i < 3; i++) { vec2 q = vAt.xz - uPool[i].xy; vec2 e = abs(q) - uPool[i].zw; float in_ = uPool[i].w > 0.0 ? max(e.x, e.y) : length(q) - uPool[i].z; if (in_ < 0.0) deep = max(deep, uPoolY[i] - vAt.y); }
    if (deep > 0.0 && deep < 3.6) { float c = dance(vAt.xz + uSunDir.xz * deep); o += base * uSunCol * 0.31831 * lit * max(uSunDir.y, 0.0) * (c - 0.12) * smoothstep(0.0, 0.25, deep) * exp(-deep * 0.35) * 1.6; o *= mix(vec3(1.0), vec3(0.72, 0.95, 1.0), smoothstep(0.0, 1.2, deep)); } }
  #endif
  // The whole sky, less where it is hidden; sunlight thrown up by the ground.
  vec3 sky = skyLight(N) * uSkyK; o += base * open * mix(uShadeTint, vec3(0.7, 0.9, 1.2), snow) * sky; o += uSunCol * glint * lit * 2.2;
  o += base * uBounce * (0.6 - 0.4 * N.y) * open * exp(-max(vAt.y, 0.0) * 0.1);
  // What it reflects.
  vec3 R = reflect(-V, N); vec2 g = gloss(nv, rough); float so = clamp(pow(nv + openY, exp2(-16.0 * rough - 1.0)) - 1.0 + openY, 0.0, 1.0); so = mix(so, 1.0, 0.15);
  o += mirror(R, rough) * (f0 * g.x + g.y) * so * uSkyK;
  #ifdef COAT
  {
    // A clear layer over the paint: its own sharp reflection on the smooth shape beneath.
    vec3 n = normalize(vN); float cv = clamp(dot(n, V), 0.001, 1.0); float fc = 0.04 + 0.96 * pow(1.0 - cv, 5.0); o *= 1.0 - fc;
    float ch = clamp(dot(n, H), 0.0, 1.0); o += uSunCol * lit * max(flat_, 0.0) * ggx(ch, max(flat_, 0.001), cv, 0.09) * (0.04 + 0.96 * pow(1.0 - clamp(dot(V, H), 0.0, 1.0), 5.0));
    o += mirror(reflect(-V, n), 0.03) * fc * mix(0.35, 1.0, openY) * uSkyK;
  }
  #endif
  // The light of lamps at night.
  o += base * dark * max(uLampOn, 0.3); // (indoors the lamps are on by day too; outdoors the sun hides it)
  bool shines = rough < 0.85 && uPlain < 0.5;
  #ifdef BAKED
  bool any_ = uLampOn > 0.001 && shines; // (their light on the walls is baked)
  #else
  bool any_ = uLampOn > 0.001;
  #endif
  if (any_ && all(greaterThan(vec4(vAt.xz, uLampsIn.zw), vec4(uLampsIn.xy, vAt.xz)))) for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLampPos[i].xyz - vAt; float d2 = dot(to, to); float rr = uLampPos[i].w; if (d2 >= rr * rr) continue; float fall = clamp(1.0 - d2 * d2 / (rr * rr * rr * rr), 0.0, 1.0); fall = fall * fall / (d2 + 0.6);
    { vec3 l = normalize(to); float k = clamp(dot(N, l), 0.0, 1.0); vec3 c = uLampCol[i] * fall * uLampOn;
      #ifndef BAKED
      o += c * mix(k, 0.5 + 0.5 * dot(N, l), 0.25) * base * openY * 0.31831 * LAMP_K;
      #endif
      if (shines && k > 0.0) o += c * k * ggx(clamp(dot(N, normalize(l + V)), 0.0, 1.0), max(k, 0.001), nv, max(rough, 0.12)) * F; }
  }
  #ifdef USE_SSS
  // Light that comes through from the other side: leaves, petals, cloth, and a little through skin.
  if (th > 0.0) {
    float in2 = lit;
    #ifdef LEAFY
    in2 = mix(lit, 1.0, 0.4); // (light finds its way through a crown)
    #endif
    float back = clamp(-dot(normalize(vN), L), 0.0, 1.0) * 0.55 + pow(clamp(dot(-V, L), 0.0, 1.0), 4.0) * 0.5; vec3 warm = mix(vec3(1.1, 0.98, 0.8), vec3(1.05, 1.15, 0.5), step(vCol.r, vCol.g));
    #ifdef BONES
    back = pow(clamp(dot(N, L) * 0.5 + 0.62, 0.0, 1.0), 2.0) * (1.0 - nl) * 0.8; warm = vec3(1.25, 0.6, 0.42);
    #endif
    o += base * warm * uSunCol * 0.31831 * back * th * in2 + base * warm * dark * uLampOn * th * 0.7;
  }
  #endif
  #ifdef USE_RIM
  // A soft edge where a surface turns away from you, in the colour of the sky behind it.
  { float e = pow(1.0 - clamp(dot(normalize(vN), V), 0.0, 1.0), 3.5); o += uRim * e * (0.35 + 0.65 * openY) * (0.25 + 0.75 * clamp(N.y * 0.6 + 0.6, 0.0, 1.0)) * mix(vec3(1.0), col * 1.6, 0.55) * RIM_K; }
  #endif
  o += col * glow * mix(0.12, 3.4, uLampOn);
  float alpha = 1.0;
  #ifdef GLASSY
  // Clear straight on, a mirror at a glance; bright reflections stay bright.
  { float ga = 0.13 + 0.87 * pow(1.0 - nv, 4.0); vec3 spec = mirror(R, 0.03) * (0.04 * g.x + g.y) * so * uSkyK * 1.2 + uSunCol * lit * ggx(nh, nl, nv, 0.08) * F * nl;
    float strong = max(spec.r, max(spec.g, spec.b)); alpha = clamp(max(ga * 0.8, strong * 0.55), 0.1, 0.96); o = (spec + col * 0.02) / alpha; }
  #endif
  #ifdef CUT
  // The result's colour runs once up the new walls.
  #ifndef ROOMS
  float band_ = exp(-pow((vAt.y - uWash.w) / (uCut.w * 0.11 + 0.8), 2.0));
  #endif
  o = mix(o, uWash.rgb * 1.1, min(0.8, band_ * uKeen * 0.42)); o += uWash.rgb * band_ * (0.16 + smoothstep(0.03, 0.3, length(fwidth(vN))) * 1.5);
  #ifdef GLASSY
  alpha = max(alpha, min(0.75, band_ * uKeen * 0.5));
  #endif
  #endif
  #ifdef GROUND
  if (uBand.x + uBand.y + uBand.z > 0.0) { vec2 e = max(uBandAt.xy - vAt.xz, vAt.xz - uBandAt.zw); float d = length(max(e, 0.0)); o += uBand * base * exp(-d * d / 60.0); }
  #endif
  float ask = glow * uLampOn;
  #ifdef ROOMS
  o = mix(o, pane.rgb, paneK); ask = mix(ask, pane.a - 1.0, paneK);
  #endif
  #ifdef USE_FOG
  o = haze(o, -V, away);
  #endif
  // (More than 1 in the last number asks for a glow round it: lamps, windows, signs. Nothing else ever glows.)
  gl_FragColor = vec4(done(o), alpha * uFade + (alpha >= 1.0 ? ask : 0.0));
}`;

const LEAN_DEFINES = new Set(["BAKED", "BONES", "TINTED", "ROOMS", "GROUND", "COAT", "GLASSY", "LEAFY", "STAYS"]);
const LEAN_VERT = leanVert(BONES_GLSL, LAMPS, GROW_GLSL);
const LEAN_FRAG = leanFrag(WAVE_GLSL);

export type Skin = "solid" | "coat" | "glass" | "leaf";
export interface Wear {
  baked?: Baked | null;
  inst?: boolean;
  tint?: boolean;
  bones?: { value: Texture | null };
  moves?: boolean;
  aged?: { under: [number, number, number]; keep: number } | null; // walls of an old town (models/depth.py)
  rust?: boolean; // boats that have been at sea for years
  cloth?: boolean; // canvas in it stirs in the wind
  rooms?: boolean;
  ground?: boolean;
  stays?: boolean; // ground that is there before the town rolls out (Home's block)
  pool?: boolean; // something that may lie under water
  both?: boolean; // seen from either side
  apart?: boolean; // too far from everything for any shadow picture to reach it (Home's small islands)
}
export type Level = "high" | "medium" | "low";

export class Lux {
  shadowSize = 0;
  private cube: WebGLCubeRenderTarget;
  private probe: CubeCamera;
  private mats: ShaderMaterial[] = [];
  private still: WebGLRenderTarget | null = null;
  private fine: { dispose(): void } | null = null;
  /** Something that stands still changed, or the light did. */
  stillOld = true;
  casters: Object3D[] = [];
  readonly litAll = LIGHT.uLitAll;
  level: Level;

  constructor(readonly renderer: WebGLRenderer, readonly key: DirectionalLight, size = 4096, level: Level = "high") {
    this.level = level;
    this.cube = new WebGLCubeRenderTarget(128, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
    this.probe = new CubeCamera(0.3, 2400, this.cube);
    LUX.uEnv.value = this.cube.texture;
    LUX.uNoise.value ??= noiseSquare();
    // A shadow picture must always be there to read, or the card refuses to draw at all.
    const none = new WebGLRenderTarget(4, 4, { minFilter: NearestFilter, magFilter: NearestFilter });
    none.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
    none.depthTexture.compareFunction = LessEqualCompare;
    renderer.initRenderTarget(none);
    this.none = none;
    LUX.uFarShadow.value = none.depthTexture;
    LUX.uFarAt.value.w = 0;
    this.sized(size);
  }

  /** How fine the shadows are (0: none). */
  sized(size: number) {
    if (size === this.shadowSize) return;
    this.key.shadow.map?.depthTexture?.dispose();
    this.key.shadow.map?.dispose();
    this.key.shadow.map = null;
    for (const t of [this.still, this.plain, this.stillPlain]) {
      t?.depthTexture?.dispose();
      t?.dispose();
    }
    this.still = this.plain = this.stillPlain = null;
    this.stillOld = true;
    this.shadowSize = size;
    const key = this.key;
    key.castShadow = size > 0;
    if (!size) return;
    const map = new WebGLRenderTarget(size, size, { minFilter: NearestFilter, magFilter: NearestFilter });
    const depth = new DepthTexture(size, size, UnsignedIntType);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    map.depthTexture = depth;
    key.shadow.map = map;
    key.shadow.mapSize.set(size, size);
    key.castShadow = true;
    LUX.uShadow.value = depth;
    // The same numbers as a plain picture, half as fine, for asking how far off a shadow's owner is.
    const half = size / 2;
    this.plain = new WebGLRenderTarget(half, half, { minFilter: NearestFilter, magFilter: NearestFilter });
    const d2 = new DepthTexture(half, half, UnsignedIntType);
    d2.minFilter = d2.magFilter = NearestFilter;
    this.plain.depthTexture = d2;
    LUX.uShadowD.value = d2;
    // (There from the start: a picture never made can't be read, and the card then refuses whatever wants to.)
    for (const t of [map, this.plain]) this.renderer.initRenderTarget(t);
  }
  private plain: WebGLRenderTarget | null = null;
  private none: WebGLRenderTarget;

  /** What the computer can manage (lib/graphics.ts): the dear techniques come and go with it. */
  setLevel(level: Level, size: number) {
    this.sized(size);
    if (level === this.level) return;
    this.level = level;
    for (const m of this.mats) {
      const w = m.userData.wear as [Skin, boolean, Wear, boolean];
      m.defines = this.defines(w[0], w[1], w[2]);
      if (w[3]) m.defines.CUT = m.defines.ONE_SIDE = "";
      if (w[0] === "leaf" || w[2].both) delete m.defines.ONE_SIDE;
      Object.assign(m, this.program());
      m.needsUpdate = true;
    }
  }
  private program() {
    return this.level === "low" ? { vertexShader: LEAN_VERT, fragmentShader: LEAN_FRAG } : { vertexShader: VERT, fragmentShader: FRAG };
  }

  /** Once the pixel pictures are here: the finer ones, painted by the graphics card. */
  detail() {
    if (this.fine || !LUX.uSheet.value) return;
    const t = paintDetail(this.renderer, LUX.uSheet.value);
    this.fine = t;
    LUX.uFine.value = t.texture;
  }

  /** Aim the sun or moon at a round patch of ground, in whole shadow pixels so edges never crawl. */
  aim(dir: Vector3, at: Vector3, r: number, high: number) {
    LUX.uSunDir.value.copy(dir);
    if (!this.shadowSize) return;
    const c = this.key.shadow.camera;
    const depth = r * 2 + high * 2;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 0;
    c.far = depth;
    c.updateProjectionMatrix();
    const m = new Matrix4().lookAt(dir, new Vector3(), new Vector3(0, 1, 0));
    const p = at.clone().applyMatrix4(m.clone().invert());
    const px = (r * 2) / this.shadowSize;
    p.x = Math.round(p.x / px) * px;
    p.y = Math.round(p.y / px) * px;
    p.applyMatrix4(m);
    this.key.target.position.copy(p);
    this.key.position.copy(p).addScaledVector(dir, depth / 2);
    this.key.target.updateMatrixWorld();
    this.key.updateMatrixWorld();
    const s = this.key.shadow;
    s.bias = 0;
    s.normalBias = 0;
    s.updateMatrices(this.key);
    LUX.uShadowM.value.copy(s.matrix);
    LUX.uShadowAt.value.set(r * 2, depth, this.shadowSize, px * 1.4);
  }

  private speck: WebGLRenderTarget | null = null;
  /** The river's picture and the light from all round are drawn onto another kind of paper, which the card also has to get ready for. */
  warmMirror(scene: Scene, camera: PerspectiveCamera) {
    this.speck ??= new WebGLRenderTarget(4, 4, { type: HalfFloatType });
    const was = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.speck);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(was);
  }

  /** Makes the shadow of one thing ready too; the next picture draws the real shadows over it. */
  warmShade(o: Object3D) {
    if (this.shadowSize && this.key.shadow.map && this.still) this.cast(o);
  }

  private plainShade: MeshDepthMaterial[] = [];
  /** The shaders of one thing's shadow, asked for early and made away from the page. */
  askShade(o: Object3D): Promise<unknown> {
    const swapped: [Mesh, Mesh["material"]][] = [];
    o.traverse((c) => {
      const m = c as Mesh;
      if (!m.isMesh || !m.castShadow) return;
      const own = m.material as Material;
      swapped.push([m, own]);
      if (m.customDepthMaterial) m.material = m.customDepthMaterial;
      else {
        // The same as three's own, which cannot be reached: the shader is shared by what it says.
        const side = own.shadowSide ?? (own.side === DoubleSide ? DoubleSide : own.side === BackSide ? FrontSide : BackSide);
        m.material = this.plainShade[side] ??= new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side });
      }
    });
    if (!swapped.length) return Promise.resolve();
    const was = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.nowhere);
    this.lampOnly.children = [this.key];
    // (Only what casts a shadow is asked for, not everything under it.)
    const casters = { traverse: (f: (m: Object3D) => void) => swapped.forEach(([m]) => f(m)), traverseVisible: () => undefined } as unknown as Object3D;
    const done = this.renderer.compileAsync(casters, this.away, this.lampOnly);
    this.renderer.setRenderTarget(was);
    for (const [m, own] of swapped) m.material = own;
    return done;
  }

  /** A picture of nothing, which still brings the shadows up to date. */
  private nowhere = new WebGLRenderTarget(1, 1);
  private away = new PerspectiveCamera(1, 1, 0.01, 0.02);
  private lampOnly = new Scene();
  private cast(scene: Object3D) {
    const r = this.renderer;
    r.shadowMap.needsUpdate = true;
    const was = r.getRenderTarget();
    this.away.layers.enable(1); // things drawn only as shadows
    this.away.position.set(0, -5000, 0);
    this.away.updateMatrixWorld();
    // three draws shadows only on the way to a picture. So: a picture of an
    // empty scene that has the light in it, with the shadows of the real one.
    const sm = r.shadowMap as unknown as { render: (l: unknown, s: Object3D, c: unknown) => void };
    const real = sm.render;
    scene.updateMatrixWorld();
    this.lampOnly.children = [this.key];
    this.lampOnly.matrixWorldAutoUpdate = false;
    sm.render = (l, _, c) => real.call(sm, l, scene, c);
    r.setRenderTarget(this.nowhere);
    r.render(this.lampOnly, this.away);
    sm.render = real;
    r.setRenderTarget(was);
  }

  /**
   * Shadows for this picture. What stands still is drawn into the shadow
   * picture once and kept; each time only what moves is added on top.
   */
  shadows(scene: Scene, movers: Object3D[], moved: boolean) {
    const r = this.renderer;
    const map = this.key.shadow.map;
    if (!this.shadowSize || !map || !this.plain) return;
    if (!this.still) {
      this.still = map.clone();
      const d = new DepthTexture(map.width, map.height, UnsignedIntType);
      d.compareFunction = LessEqualCompare;
      d.minFilter = d.magFilter = LinearFilter;
      this.still.depthTexture = d;
      for (const t of [this.still, map, this.plain]) r.initRenderTarget(t);
    }
    if (this.stillOld) {
      const was = movers.map((m) => m.visible);
      for (const m of movers) m.visible = false;
      this.cast(scene);
      this.blit(map, this.still);
      this.plainOld = true;
      movers.forEach((m, i) => (m.visible = was[i]));
      this.stillOld = false;
      moved = true;
    }
    if (!moved) return;
    const cast = this.casters.filter((o) => o.castShadow);
    for (const o of cast) o.castShadow = false;
    const clear = r.clear;
    r.clear = () => {
      if (r.getRenderTarget() === map) this.blit(this.still!, map);
      else clear.call(r);
    };
    this.cast(scene);
    r.clear = clear;
    for (const o of cast) o.castShadow = true;
    this.blit(map, this.plain);
  }
  /** Shadows of only what stands still, while the kept picture is drawn (rest.ts); then everybody's again. */
  before(on: boolean) {
    if (!this.still || !this.plain || !this.key.shadow.map) return;
    LUX.uShadow.value = on ? this.still.depthTexture : this.key.shadow.map.depthTexture;
    if (on) {
      this.stillPlain ??= this.plainOf(this.plain.width);
      if (this.plainOld) this.blit(this.still, this.stillPlain);
      this.plainOld = false;
    }
    LUX.uShadowD.value = on ? this.stillPlain!.depthTexture : this.plain.depthTexture;
  }
  get beforeMap(): Texture | null {
    return this.still?.depthTexture ?? null;
  }
  private stillPlain: WebGLRenderTarget | null = null;
  private plainOld = true;
  private plainOf(n: number) {
    const t = new WebGLRenderTarget(n, n, { minFilter: NearestFilter, magFilter: NearestFilter });
    const d = new DepthTexture(n, n, UnsignedIntType);
    d.minFilter = d.magFilter = NearestFilter;
    t.depthTexture = d;
    this.renderer.initRenderTarget(t);
    return t;
  }

  private blit(from: WebGLRenderTarget, to: WebGLRenderTarget) {
    const r = this.renderer;
    const gl = r.getContext() as WebGL2RenderingContext;
    const fb = (t: WebGLRenderTarget) => (r.properties.get(t) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
    const now = r.getRenderTarget();
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(from));
    r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(to));
    gl.disable(gl.SCISSOR_TEST);
    gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, to.width, to.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    r.setRenderTarget(now);
  }

  private farMap: WebGLRenderTarget | null = null;
  private farCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private farScene = new Scene();
  /**
   * One more shadow picture for everything that stands still, as far as the
   * eye can see: coarser, drawn only when the sun or moon has moved.
   */
  farShadows(what: Object3D[], dir: Vector3, at: Vector3, r: number, high: number) {
    if (!this.shadowSize || this.level === "low") return;
    const n = 2048;
    if (!this.farMap) {
      const d = new DepthTexture(n, n, UnsignedIntType);
      d.compareFunction = LessEqualCompare;
      d.minFilter = d.magFilter = LinearFilter;
      this.farMap = new WebGLRenderTarget(n, n, { minFilter: NearestFilter, magFilter: NearestFilter });
      this.farMap.depthTexture = d;
      this.farScene.overrideMaterial = new MeshBasicMaterial({ colorWrite: false });
      this.farCam.layers.enable(1);
    }
    const c = this.farCam;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 0;
    c.far = r * 2 + high * 2;
    c.position.copy(at).addScaledVector(dir, c.far / 2);
    c.up.set(0, 1, 0);
    c.lookAt(at);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    const home = what.map((o) => o.parent);
    for (const o of what) this.farScene.add(o);
    const was = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.farMap);
    this.renderer.clear();
    this.renderer.render(this.farScene, c);
    this.renderer.setRenderTarget(was);
    what.forEach((o, i) => home[i]?.add(o));
    LUX.uFarShadow.value = this.farMap.depthTexture;
    LUX.uFarM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    LUX.uFarAt.value.set(r * 2, c.far, n, 1);
  }

  /** What shiny things see, and the light that comes from all round: the sky and the scene itself, from one place. */
  reflect(scene: Scene, at: Vector3, hide: Object3D[] = []) {
    const was = hide.map((o) => o.visible);
    // A clear sky lights things paler than it looks overhead: shade stays neutral, not teal.
    const top = LIGHT.uTop.value.clone();
    const mid = LIGHT.uMid.value.clone();
    const post = LIGHT.uPost.value;
    const day = 1 - LIGHT.uNight.value;
    LIGHT.uPost.value = 1;
    LIGHT.uTop.value.lerp(new Color(0.46, 0.58, 0.8), 0.8 * day);
    LIGHT.uMid.value.lerp(new Color(0.6, 0.68, 0.8), 0.6 * day);
    for (const o of hide) o.visible = false;
    this.probe.position.copy(at);
    // (A thing can't be drawn into the very picture it is reading.)
    const env = LUX.uEnv.value;
    LUX.uEnv.value = this.blank();
    this.probe.update(this.renderer, scene);
    LUX.uEnv.value = env;
    hide.forEach((o, i) => (o.visible = was[i]));
    LIGHT.uTop.value.copy(top);
    LIGHT.uMid.value.copy(mid);
    LIGHT.uPost.value = post;
    this.gather();
  }
  /**
   * How much light reaches a surface from every side, worked out by the
   * graphics card and left there. (Reading it back stopped the page for up to
   * a tenth of a second while the card was busy.)
   */
  private soft: { to: WebGLCubeRenderTarget; scene: Scene; cam: OrthographicCamera; mat: ShaderMaterial } | null = null;
  inks(): ShaderMaterial[] {
    return [this.softly().mat];
  }
  private softly() {
    if (!this.soft) {
      const mat = new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { uCube: { value: this.cube.texture }, uFace: { value: 0 } },
        vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `uniform samplerCube uCube; uniform int uFace;
          vec3 way(int f, vec2 p) { return f == 0 ? vec3(1.0, -p.y, -p.x) : f == 1 ? vec3(-1.0, -p.y, p.x) : f == 2 ? vec3(p.x, 1.0, p.y) : f == 3 ? vec3(p.x, -1.0, -p.y) : f == 4 ? vec3(p.x, -p.y, 1.0) : vec3(-p.x, -p.y, -1.0); }
          void main(){ vec3 n = normalize(way(uFace, gl_FragCoord.xy / ${(SOFT / 2).toFixed(1)} - 1.0)); vec3 sum = vec3(0.0); float all = 0.0;
            for (int f = 0; f < 6; f++) for (int j = 0; j < 16; j++) for (int i = 0; i < 16; i++) {
              vec3 d = way(f, (vec2(i, j) + 0.5) / 8.0 - 1.0); float w = 1.0 / (length(d) * dot(d, d)); d = normalize(d); all += w; float k = dot(n, d);
              if (k > 0.0) sum += min(textureLod(uCube, vec3(-d.x, d.yz), 3.0).rgb, vec3(60.0)) * k * w; }
            gl_FragColor = vec4(sum * 4.0 / all, 1.0); }`,
      });
      const quad = new Mesh(new PlaneGeometry(2, 2), mat);
      quad.frustumCulled = false;
      const scene = new Scene();
      scene.add(quad);
      this.soft = { to: new WebGLCubeRenderTarget(SOFT, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false }), scene, cam: new OrthographicCamera(-1, 1, 1, -1, 0, 1), mat };
      LUX.uSky.value = this.soft.to.texture;
    }
    return this.soft;
  }
  private gather() {
    const { to, scene, cam, mat } = this.softly();
    const r = this.renderer;
    const was = r.getRenderTarget();
    for (let f = 0; f < 6; f++) {
      mat.uniforms.uFace.value = f;
      r.setRenderTarget(to, f);
      r.render(scene, cam);
    }
    r.setRenderTarget(was);
  }
  private empty: WebGLCubeRenderTarget | null = null;
  private blank() {
    if (!this.empty) {
      this.empty = new WebGLCubeRenderTarget(4, { type: HalfFloatType });
      this.renderer.initRenderTarget(this.empty);
    }
    return this.empty.texture;
  }

  private defines(skin: Skin, baked: boolean, w: Wear): Record<string, string> {
    const d: Record<string, unknown> = { RIM_K: skin === "coat" || skin === "leaf" ? "1.0" : w.bones ? "1.0" : "0.25", LAMP_K: "3.14159", BUMP: w.bones ? "1.0" : "2.6", SHADOW_TAPS: this.level === "high" ? 10 : 4 };
    const high = this.level === "high";
    if (baked) d.BAKED = "";
    if (w.bones) d.BONES = "";
    if (w.tint) d.TINTED = "";
    if (w.moves || w.bones) d.MOVES = "";
    if (w.rooms) d.ROOMS = "";
    if (w.rust && this.level !== "low" && skin === "solid") d.RUST = "";
    if (w.aged && this.level !== "low" && skin === "solid") Object.assign(d, { AGED: "", FALLEN: w.aged.keep.toFixed(3), UNDER: `vec3(${w.aged.under.map((v) => v.toFixed(3)).join(", ")})` });
    if (w.cloth && skin === "solid") d.CLOTH = "";
    if (w.ground) d.GROUND = "";
    if (w.stays) d.STAYS = "";
    if (skin === "coat") d.COAT = "";
    if (skin === "glass") d.GLASSY = "";
    if (skin === "leaf") d.LEAFY = d.SWAY = "";
    // (Shiny paint stays even: anything uneven there reads as dirt or streaks.)
    if (TECH.noise && this.level !== "low" && skin !== "coat" && skin !== "glass") d.USE_NOISE = "";
    if (TECH.normal && this.level !== "low" && skin !== "glass" && skin !== "coat") d.USE_NORMAL = "";
    if (TECH.rough && this.level !== "low" && skin !== "glass" && skin !== "coat") d.USE_ROUGH = "";
    if (TECH.ao) d.USE_AO = "";
    if (TECH.shadow && this.shadowSize && !w.apart) d.USE_SHADOW = "";
    if (TECH.sss && high) d.USE_SSS = "";
    if (TECH.rim && this.level !== "low" && skin !== "glass") d.USE_RIM = "";
    if (TECH.fog) d.USE_FOG = "";
    if (TECH.caustic && w.pool && this.level !== "low") d.USE_CAUSTIC = "";
    // (The short program knows only a few of these; a label it doesn't read would still make a slow computer build it again.)
    if (this.level === "low") for (const k in d) if (!LEAN_DEFINES.has(k)) delete d[k];
    return d as Record<string, string>;
  }

  material(skin: Skin, baked: Baked | null = null, w: Wear = {}): ShaderMaterial {
    const uniforms: Record<string, IUniform> = { ...LUX, uFade: { value: 1 }, uLitAll: this.litAll };
    if (w.ground) uniforms.uSide = { value: 0 };
    if (w.bones) uniforms.uBones = w.bones;
    if (baked) Object.assign(uniforms, { uDay: { value: baked.day }, uDark: { value: baked.dark }, uDarkMax: { value: baked.darkMax } });
    const m = new ShaderMaterial({ defines: this.defines(skin, !!baked, w), uniforms, ...this.program(), side: skin === "leaf" || w.both ? DoubleSide : FrontSide, transparent: skin === "glass", depthWrite: skin !== "glass" });
    m.name = `lux-${skin}`;
    m.shadowSide = skin === "leaf" || w.both ? DoubleSide : FrontSide;
    m.userData.wear = [skin, !!baked, w, false];
    this.mats.push(m);
    return m;
  }

  /** The same material, ending at a height: everything else is shared, so it always matches the uncut one. */
  cutting(m: ShaderMaterial, cut: IUniform<Vector4>, wash: IUniform<Vector4>): ShaderMaterial {
    const c = new ShaderMaterial({ defines: { ...m.defines, CUT: "", ...(m.side === FrontSide ? { ONE_SIDE: "" } : {}) }, uniforms: { ...m.uniforms, uCut: cut, uWash: wash }, ...this.program(), side: DoubleSide, transparent: m.transparent, depthWrite: m.depthWrite });
    c.name = m.name;
    c.shadowSide = DoubleSide;
    const w = m.userData.wear as [Skin, boolean, Wear, boolean];
    c.userData.wear = [w[0], w[1], w[2], true];
    this.mats.push(c);
    return c;
  }
  /** The same material with an air of its own (what stands far off), following the quality like every other. */
  inAir(m: ShaderMaterial, air: { uHaze: IUniform; uHazeAt: IUniform }): ShaderMaterial {
    const c = new ShaderMaterial({ defines: { ...m.defines }, uniforms: { ...m.uniforms, ...air }, ...this.program(), side: m.side });
    c.name = m.name;
    c.shadowSide = m.shadowSide;
    c.userData = { ...m.userData };
    this.mats.push(c);
    return c;
  }

  dispose() {
    for (const m of this.mats) m.dispose();
    this.cube.dispose();
    this.empty?.dispose();
    this.nowhere.dispose();
    this.fine?.dispose();
    this.speck?.dispose();
    if (this.soft) {
      if (LUX.uSky.value === this.soft.to.texture) LUX.uSky.value = null;
      this.soft.to.dispose();
      this.soft.mat.dispose();
    }
    for (const t of [this.still, this.plain, this.stillPlain, this.none, this.farMap, this.key.shadow.map]) {
      t?.depthTexture?.dispose();
      t?.dispose();
    }
    this.key.shadow.map = null;
    if (this.shadowSize) LUX.uShadow.value = LUX.uShadowD.value = null;
  }
}

/** What draws people's shadows: the same bones, depth only. */
export function boneDepth(bones: { value: Texture | null }): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.uniforms.uBones = bones;
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${BONES_GLSL}`).replace("#include <begin_vertex>", "vec3 transformed = (boneMix() * vec4(position, 1.0)).xyz;");
  };
  m.customProgramCacheKey = () => "bone-depth";
  return m;
}
