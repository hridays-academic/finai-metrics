// Phase 27: how everything in the world is lit. One shader for all solid
// things, one for glass and one for soft dark pads under things, sharing one
// set of light values.
//
// - A sun or moon with soft shadows, light from the sky and from the ground.
// - The sky is a formula, not a picture, so glass, gold and car paint reflect
//   the sky as it is now (and a hint of the city), at any hour, for free.
// - Windows and lamps light in the shader, each at its own moment as the sky
//   darkens, so a whole city's windows cost nothing extra.
// - Brick joints, marble veins, wood grain, studded grass, water and office
//   fronts are drawn by the shader too ("patterns", mesher.ts).
// - LOW: the same light worked out per corner instead of per pixel, no
//   patterns except windows, no shadows.
import {
  Color,
  DoubleSide,
  FrontSide,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
  Vector4,
  type IUniform,
} from "three";
import { PAT } from "./mesher";

export const WARM_LIGHTS = 6;

/** The light, shared by every material: change a value here and everything follows. */
export const LIGHT = {
  uKeyDir: { value: new Vector3(0.4, 0.8, 0.4) },
  uKeyCol: { value: new Color(1, 1, 1) },
  uTop: { value: new Color() },
  uMid: { value: new Color() },
  uHor: { value: new Color() },
  uGround: { value: new Color() },
  uAmb: { value: 0.6 },
  uNight: { value: 0 },
  uTime: { value: 0 },
  uDim: { value: 1 }, // the breath held before a 100
  uFogNear: { value: 120 },
  uFogFar: { value: 700 },
  uFogMax: { value: 1 },
  uPost: { value: 0 }, // 1: leave the picture as light for the glow pass
  uExp: { value: 1 },
  uWarmPos: { value: Array.from({ length: WARM_LIGHTS }, () => new Vector4(0, -100, 0, 1)) },
  uWarmCol: { value: Array.from({ length: WARM_LIGHTS }, () => new Color(0, 0, 0)) },
  uRing: { value: new Vector4(0, 0, 0, 0) }, // a ring of air: x, z, radius, strength
  uLitAll: { value: 0 }, // 1: every window on (the ending)
} satisfies Record<string, IUniform>;

const SKY_GLSL = /* glsl */ `
uniform vec3 uKeyDir; uniform vec3 uKeyCol; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uGround;
uniform float uAmb; uniform float uNight; uniform float uTime; uniform float uDim; uniform float uExp; uniform float uPost;
vec3 skyCol(float y) {
  float h = clamp(y, 0.0, 1.0);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.26, h));
  return mix(c, uTop, smoothstep(0.16, 0.8, h));
}
float hash1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 toneMap(vec3 c) {
  // Khronos neutral: whites stay white and colours keep their hue.
  float x = min(c.r, min(c.g, c.b));
  float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  c -= off;
  float pk = max(c.r, max(c.g, c.b));
  if (pk < 0.76) return c;
  float np = 1.0 - 0.0576 / (pk + 0.24 - 0.76);
  c *= np / pk;
  return mix(vec3(np), c, 1.0 / (0.15 * (pk - np) + 1.0));
}
vec3 toScreen(vec3 c) {
  c = toneMap(max(c * uExp, 0.0));
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
`;

const VERT = /* glsl */ `
#include <common>
#ifndef FLAT
#include <shadowmap_pars_vertex>
#endif
attribute vec4 tint; attribute vec4 surf; attribute vec4 glow;
#ifdef LOW
varying vec3 vLit; varying vec4 vWin;
${SKY_GLSL}
uniform vec4 uWarmPos[${WARM_LIGHTS}]; uniform vec3 uWarmCol[${WARM_LIGHTS}]; uniform float uFogNear; uniform float uFogFar; uniform float uFogMax; uniform float uLitAll;
#else
varying vec3 vW; varying vec3 vN; varying vec4 vC; varying vec3 vS; varying vec4 vG; varying float vP; varying vec3 vO; varying vec3 vON;
#endif
uniform float uTimeV; uniform vec4 uRing;
#ifdef PEOPLE
attribute vec2 limb; // which part (0 body, 1 2 legs, 3 4 arms, 5 head) and which colour (0 shirt 1 trousers 2 skin 3 hair)
attribute vec4 mood; // phase, walk, cheer, jump
attribute vec3 cShirt; attribute vec3 cSkin; attribute vec3 cLegs;
#endif
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
void main() {
  vec3 p = position; vec3 n = normal; vec4 col = tint;
  #ifdef PEOPLE
  float ph = uTimeV * (6.0 + mood.x * 2.0) + mood.x * 40.0;
  float sw = sin(ph) * 0.62 * mood.y;
  if (limb.x > 0.5 && limb.x < 2.5) { float s = limb.x < 1.5 ? 1.0 : -1.0; vec3 o = vec3(0.0, 1.0, 0.0); mat3 r = rotX(sw * s); p = r * (p - o) + o; n = r * n; }
  if (limb.x > 2.5 && limb.x < 4.5) {
    float s = limb.x < 3.5 ? 1.0 : -1.0; vec3 o = vec3(s * 0.52, 2.08, 0.0);
    float up = mood.z * (2.75 + 0.3 * sin(ph * 1.7 + s));
    mat3 r = rotZ(s * up) * rotX(-sw * s * (1.0 - mood.z));
    p = r * (p - o) + o; n = r * n;
  }
  p.y += mood.w * abs(sin(ph * 0.9)) * 0.9;
  col.rgb *= limb.y < 0.5 ? cShirt : limb.y < 1.5 ? cLegs : limb.y < 2.5 ? cSkin : vec3(1.0);
  #endif
  vec3 own = p; vec3 ownN = n;
  #ifdef USE_INSTANCING
  p = (instanceMatrix * vec4(p, 1.0)).xyz; n = mat3(instanceMatrix) * n;
  #endif
  #ifdef USE_INSTANCING_COLOR
  col.rgb *= instanceColor;
  #endif
  vec4 worldPosition = modelMatrix * vec4(p, 1.0);
  float pt = surf.z * 255.0;
  if (uRing.w > 0.0 && (pt > 7.5 && pt < 8.5)) {
    vec2 d = worldPosition.xz - uRing.xy; float l = length(d);
    float w = exp(-pow((l - uRing.z) / 7.0, 2.0)) * uRing.w;
    worldPosition.xz += normalize(d + 0.001) * w * max(worldPosition.y, 0.0) * 0.22;
  }
  vec3 wn = normalize(mat3(modelMatrix) * n);
  #ifndef LOW
  vec3 transformedNormal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
  #ifndef FLAT
  #include <shadowmap_vertex>
  #endif
  vO = own; vON = ownN; vP = pt;
  vW = worldPosition.xyz; vN = wn; vC = vec4(pow(col.rgb, vec3(2.2)), col.a); vS = vec3(surf.x, surf.y, surf.w); vG = vec4(pow(glow.rgb, vec3(2.2)), glow.a);
  #else
  // Low: all of the light, haze and tone here, once per corner; a pixel only copies it.
  vec3 at = worldPosition.xyz;
  float nl = max(dot(wn, uKeyDir), 0.0);
  float up = wn.y * 0.5 + 0.5;
  vec3 amb = mix(uGround, mix(uHor, uMid, 0.5), up) * uAmb;
  float ao = pt > 3.5 && pt < 6.5 ? 1.0 : mix(0.62, 1.0, smoothstep(0.0, 2.4, at.y));
  vec3 lit = uKeyCol * nl * (0.75 + 0.25 * ao) + amb * ao;
  if (uNight > 0.02) for (int i = 0; i < ${WARM_LIGHTS}; i++) { vec3 d = uWarmPos[i].xyz - at; float a = clamp(1.0 - dot(d, d) / (uWarmPos[i].w * uWarmPos[i].w), 0.0, 1.0); lit += uWarmCol[i] * a * a * (0.35 + 0.65 * max(dot(normalize(d), wn), 0.0)); }
  vec3 vv = cameraPosition - at; float away = length(vv); vv /= away;
  vec3 rr = reflect(-vv, wn);
  float fr = 1.0 - max(dot(wn, vv), 0.0); fr *= fr; fr *= fr;
  vec3 alb = col.rgb * col.rgb * (0.8 + 0.2 * col.rgb);
  vec3 spec = mix(vec3(0.04), alb, surf.y) + (1.0 - surf.x) * fr * 0.6;
  vec3 sky = skyCol(max(rr.y, 0.0));
  // Gold stays warm at any hour, as in the full picture.
  if (surf.y > 0.5) sky = mix(sky, vec3(1.0, 0.82, 0.6) * (mix(0.9, 0.5, uNight) + 0.7 * smoothstep(-0.5, 0.7, rr.y)), 0.7);
  vec3 c = alb * (1.0 - surf.y * 0.85) * lit + sky * spec * (1.15 - surf.x) * uAmb * 1.6;
  c *= col.a;
  if (pt > 5.5 && pt < 6.5) c = mix(c, uMid, 0.35); // water
  float on = glow.a < 0.004 ? 1.0 : glow.a > 0.985 ? 0.0 : max(smoothstep(glow.a - 0.03, glow.a + 0.03, uNight), uLitAll * step(glow.a, 0.97));
  c += glow.rgb * glow.rgb * on * 1.4;
  float haze = smoothstep(uFogNear, uFogFar, away) * uFogMax;
  c = mix(c, mix(uHor, uMid, 0.12), haze) * uDim;
  vLit = toScreen(c);
  // A wall of windows: where on it this is, which kind, and how clear of the haze.
  float kind = abs(ownN.y) > 0.5 ? 0.0 : pt > ${PAT.office - 0.5} && pt < ${PAT.office + 0.5} ? 1.0 : pt > ${PAT.homes - 0.5} && pt < ${PAT.homes + 0.5} ? 2.0 : pt > ${PAT.curtain - 0.5} && pt < ${PAT.curtain + 0.5} ? 3.0 : 0.0;
  vec2 cell = (kind < 1.5 ? vec2(2.1, 3.2) : kind < 2.5 ? vec2(2.9, 3.3) : vec2(1.7, 3.2)) * surf.w * 2.0;
  vWin = vec4((abs(ownN.x) > abs(ownN.z) ? own.z : own.x) / max(cell.x, 0.01), own.y / max(cell.y, 0.01), kind, (1.0 - haze) * uDim * uExp);
  #endif
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const WINDOWS_GLSL = /* glsl */ `
float inBox(vec2 f, vec2 lo, vec2 hi, vec2 fw) {
  vec2 a = smoothstep(lo - fw, lo + fw, f); vec2 b = 1.0 - smoothstep(hi - fw, hi + fw, f);
  return a.x * a.y * b.x * b.y;
}
// Windows: a grid on a wall. Returns glass coverage; lit is how much each glows now.
float windowGrid(vec2 uv, vec2 cell, vec2 lo, vec2 hi, out float lit, out vec2 id) {
  vec2 q = uv / cell; id = floor(q); vec2 f = fract(q); vec2 fw = fwidth(q);
  float far = smoothstep(0.35, 0.9, max(fw.x, fw.y));
  float cov = mix(inBox(f, lo, hi, fw * 0.6), (hi.x - lo.x) * (hi.y - lo.y), far);
  float h = hash2(id + 3.7); float h2 = hash2(id.yx + 11.1);
  float on = smoothstep(0.0, 0.05, uNight - (0.3 + 0.5 * h)) * step(h2, 0.62);
  on = max(on, uLitAll * step(h2, 0.9));
  lit = mix(on * (0.55 + 0.45 * h2), 0.34 * smoothstep(0.3, 0.8, uNight), far);
  return cov;
}
vec3 warmth(float h) { return mix(vec3(1.0, 0.62, 0.24), vec3(1.0, 0.86, 0.62), h); }
`;

const FRAG_HEAD = /* glsl */ `
${SKY_GLSL}
uniform float uFogNear; uniform float uFogFar; uniform float uFogMax; uniform float uLitAll; uniform vec3 uRimCol; uniform float uRimK;
varying vec3 vW; varying vec3 vN; varying vec4 vC; varying vec3 vS; varying vec4 vG; varying float vP; varying vec3 vO; varying vec3 vON;
float lineAA(float d, float w, float fw) { return 1.0 - smoothstep(w, w + max(fw, 0.0001) * 1.2, abs(d)); }
float noise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
bool pat(float id) { return abs(vP - id) < 0.5; }
${WINDOWS_GLSL}
vec3 finish(vec3 c) {
  float d = length(vW - cameraPosition);
  float f = smoothstep(uFogNear, uFogFar, d) * uFogMax;
  c = mix(c, mix(uHor, uMid, 0.12), f);
  c *= uDim;
  return uPost > 0.5 ? c : toScreen(c);
}
`;

const FRAG_HIGH = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${FRAG_HEAD}
uniform vec4 uWarmPos[${WARM_LIGHTS}]; uniform vec3 uWarmCol[${WARM_LIGHTS}];
vec3 env(vec3 d, float rough) {
  float b = mix(0.015, 0.55, rough);
  vec3 c = mix(uGround, skyCol(d.y), smoothstep(-b, b, d.y));
  #ifdef FINE
  if (rough < 0.16 && d.y > -0.02 && d.y < 0.5) {
    // Clear glass and paint also catch the shapes of a town along the horizon.
    float a = atan(d.z, d.x) * 9.0; float i = floor(a);
    float tall = 0.05 + 0.2 * hash1(i) * hash1(i + 7.0);
    float in_ = smoothstep(tall + 0.01, tall, d.y) * smoothstep(0.0, 0.08, fract(a)) * smoothstep(1.0, 0.92, fract(a));
    vec3 tower = mix(uHor * 0.42, uGround, 0.35) + vec3(1.0, 0.7, 0.35) * 0.35 * uNight * step(0.55, hash2(floor(vec2(a * 6.0, d.y * 60.0))));
    c = mix(c, tower, in_ * 0.75);
  }
  #endif
  float s = clamp(dot(d, uKeyDir), 0.0, 1.0);
  c += uKeyCol * pow(s, mix(1400.0, 6.0, sqrt(rough))) * mix(pat(${PAT.paint}.0) ? 9.0 : 1.2, 0.12, sqrt(rough));
  return c;
}
void main() {
  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
  if (!gl_FrontFacing) N = -N;
  vec3 alb = vC.rgb; float rough = vS.x; float metal = vS.y; vec3 glo = vec3(0.0); float ao = vC.a; float coat = 0.0;
  vec3 aN = abs(vON);
  float u = aN.x > aN.z ? vO.z : vO.x; float v = vO.y; vec2 fuv = fwidth(vec2(u, v));
  float px = max(fuv.x, fuv.y);
  float k = vS.z * 2.0;
  #ifdef FINE
  if (pat(${PAT.brick}.0) && aN.y < 0.6) {
    float bh = 1.2 * k; float row = floor(v / bh + 0.001); float off = mod(row, 2.0) * k; float bx = (u + off) / (2.0 * k);
    float fy = (fract(v / bh) - 0.5) * bh; float fx = (fract(bx) - 0.5) * 2.0 * k;
    float near = 1.0 - smoothstep(0.12 * k, 0.42 * k, px); float jw = 0.03 * sqrt(k);
    float j = max(lineAA(bh * 0.5 - abs(fy), jw, fuv.y), lineAA(k - abs(fx), jw, fuv.x));
    alb = mix(alb, alb * 0.5 + 0.16, 0.62 * j * near);
    alb *= 0.9 + 0.2 * hash2(vec2(floor(bx), row));
    // The brick's own rounded edge catches light just above each joint.
    alb *= 1.0 + 0.14 * near * smoothstep(0.09, 0.0, abs(abs(fy) - bh * 0.43)) * sign(fy);
  } else if (pat(${PAT.marble}.0)) {
    vec3 q = vO * 0.42 * k; float w = noise(q * 1.3) * 2.4 + noise(q * 3.1) * 0.9;
    float vein = abs(sin((q.x + q.y * 0.7 + q.z) * 1.6 + w * 2.2)); vein = pow(1.0 - vein, 9.0);
    float fine = pow(1.0 - abs(sin((q.x * 1.7 - q.y + q.z * 0.6) * 3.4 + w * 3.4)), 14.0);
    alb = mix(alb, vec3(0.42, 0.44, 0.5), clamp(vein * 0.62 + fine * 0.3, 0.0, 0.75));
    alb *= 0.96 + 0.05 * noise(q * 0.8);
  } else if (pat(${PAT.wood}.0)) {
    vec3 q = vO * vec3(1.0, 1.0, 1.0); float g = noise(vec3(q.x * 5.0, q.y * 0.6, q.z * 5.0)) * 0.6 + noise(vec3(q.x * 13.0, q.y * 1.4, q.z * 13.0)) * 0.4;
    alb *= 0.8 + 0.36 * g;
  } else if (pat(${PAT.grass}.0)) {
    float big = noise(vec3(vW.xz * 0.045, 1.0)); float mid = noise(vec3(vW.xz * 0.35, 5.0));
    alb *= 0.86 + 0.22 * big + 0.1 * mid;
    alb = mix(alb, alb * vec3(1.18, 1.05, 0.7), smoothstep(0.55, 0.85, big) * 0.4);
    vec2 cell = fract(vW.xz) - 0.5; float d = length(cell); float fw = max(fwidth(vW.x), fwidth(vW.z));
    float near = 1.0 - smoothstep(0.1, 0.34, fw);
    float rim = smoothstep(0.36, 0.31, d) * smoothstep(0.22, 0.29, d);
    N = normalize(N + vec3(cell.x, 0.0, cell.y) / max(d, 0.001) * rim * 0.85 * near);
    alb *= 1.0 + near * (0.07 * smoothstep(0.31, 0.28, d) - 0.13 * smoothstep(0.1, 0.0, abs(d - 0.37)));
  } else if (pat(${PAT.asphalt}.0)) {
    alb *= 0.86 + 0.2 * noise(vec3(vW.xz * 7.0, 2.0)) + 0.1 * noise(vec3(vW.xz * 0.3, 2.0));
  } else if (pat(${PAT.water}.0)) {
    float t = uTime; vec2 q = vW.xz;
    vec2 g = vec2(cos(q.x * 1.3 + t * 1.1) + 0.7 * cos(q.x * 2.9 - q.y * 1.7 + t * 1.7), cos(q.y * 1.5 - t * 0.9) + 0.7 * cos(q.y * 3.1 + q.x * 1.1 + t * 1.3));
    N = normalize(vec3(g.x * 0.05, 1.0, g.y * 0.05));
    alb *= 0.85 + 0.3 * noise(vec3(q * 0.4, t * 0.15));
  } else if (pat(${PAT.tiles}.0)) {
    float s = vO.y * 1.4 + (aN.x > aN.z ? 0.0 : 0.0); float along = aN.x > aN.z ? vO.z : vO.x;
    float row = floor(s / 0.55); float fy = fract(s / 0.55); float fx = fract(along / 0.8 + mod(row, 2.0) * 0.5);
    float near = 1.0 - smoothstep(0.1, 0.35, px);
    alb *= mix(1.0, (0.74 + 0.36 * fy) * (0.9 + 0.1 * smoothstep(0.0, 0.12, min(fx, 1.0 - fx))), near);
    alb *= 0.92 + 0.16 * hash2(vec2(floor(along / 0.8 + mod(row, 2.0) * 0.5), row));
  } else if (pat(${PAT.leaf}.0)) {
    float g = noise(vW * 1.7) * 0.6 + noise(vW * 4.3) * 0.4; alb *= 0.72 + 0.56 * g;
    N = normalize(N + (vec3(noise(vW * 3.0), noise(vW * 3.0 + 9.0), noise(vW * 3.0 + 21.0)) - 0.5) * 0.55);
  } else if (pat(${PAT.paving}.0)) {
    vec2 q = vW.xz / (2.0 * k); vec2 f = fract(q) - 0.5; vec2 fw = fwidth(q); float near = 1.0 - smoothstep(0.1, 0.4, max(fw.x, fw.y));
    alb *= 0.93 + 0.12 * hash2(floor(q)); alb *= 1.0 - 0.3 * near * max(lineAA(0.5 - abs(f.x), 0.02, fw.x), lineAA(0.5 - abs(f.y), 0.02, fw.y));
  } else if (pat(${PAT.gravel}.0)) {
    alb *= 0.8 + 0.28 * noise(vec3(vW.xz * 5.0, 3.0)) + 0.16 * noise(vec3(vW.xz * 11.0, 4.0));
  } else if (pat(${PAT.field}.0)) {
    float f = fract(vW.x * 0.42); float fw = fwidth(vW.x * 0.42); float near = 1.0 - smoothstep(0.2, 0.7, fw);
    alb *= mix(1.0, 0.72 + 0.5 * smoothstep(0.15, 0.5, f) * smoothstep(0.98, 0.6, f), near) * (0.9 + 0.2 * noise(vec3(vW.xz * 1.2, 1.0)));
  } else if (pat(${PAT.corrugated}.0)) {
    float s = sin(u * 9.0); float near = 1.0 - smoothstep(0.08, 0.3, fuv.x); alb *= 1.0 + 0.16 * s * near;
  } else if (pat(${PAT.panels}.0) && aN.y < 0.7) {
    vec2 q = vec2(u, v) / vec2(2.4 * k, 1.6 * k); vec2 f = fract(q) - 0.5; vec2 fw = fwidth(q); float near = 1.0 - smoothstep(0.1, 0.4, max(fw.x, fw.y));
    alb *= 0.96 + 0.07 * hash2(floor(q)); alb *= 1.0 - 0.22 * near * max(lineAA(0.5 - abs(f.x), 0.012, fw.x), lineAA(0.5 - abs(f.y), 0.018, fw.y));
  }
  #endif
  if (pat(${PAT.office}.0) && aN.y < 0.5) {
    float lit; vec2 id; float w = windowGrid(vec2(u, v), vec2(2.1, 3.2) * k, vec2(0.16, 0.2), vec2(0.84, 0.82), lit, id);
    vec3 pane = vec3(0.035, 0.06, 0.09); float h = hash2(id);
    alb = mix(alb, pane, w); rough = mix(rough, 0.06, w); metal = mix(metal, 0.0, w); coat = w * 0.5;
    glo += warmth(h) * lit * w * 1.5;
  } else if (pat(${PAT.homes}.0) && aN.y < 0.5) {
    float lit; vec2 id; float w = windowGrid(vec2(u, v), vec2(2.9, 3.3) * k, vec2(0.27, 0.26), vec2(0.73, 0.78), lit, id);
    alb *= 1.0 - 0.2 * inBox(fract(vec2(u, v) / (vec2(2.9, 3.3) * k)), vec2(0.0, 0.1), vec2(1.0, 0.16), fwidth(vec2(u, v) / (vec2(2.9, 3.3) * k)));
    alb = mix(alb, vec3(0.04, 0.06, 0.09), w); rough = mix(rough, 0.08, w); coat = w * 0.4;
    glo += warmth(hash2(id)) * lit * w * 1.5;
  } else if (pat(${PAT.curtain}.0) && aN.y < 0.6) {
    vec2 cell = vec2(1.7, 3.2) * k; vec2 q = vec2(u, v) / cell; vec2 f = fract(q); vec2 fw = fwidth(q); vec2 id = floor(q);
    float far = smoothstep(0.3, 0.8, max(fw.x, fw.y));
    float mull = max(lineAA(0.5 - abs(f.x - 0.5), 0.035, fw.x), lineAA(0.5 - abs(f.y - 0.5), 0.05, fw.y)) * (1.0 - far);
    float band = inBox(f, vec2(0.0), vec2(1.0, 0.2), fw) * (1.0 - far);
    float h = hash2(id); float h2 = hash2(id.yx + 5.0);
    // Each pane sits a touch differently, so the sky breaks up across the tower.
    N = normalize(N + (vec3(hash2(id + 1.0), hash2(id + 2.0), hash2(id + 3.0)) - 0.5) * 0.035 * (1.0 - far));
    float on = max(smoothstep(0.0, 0.05, uNight - (0.3 + 0.5 * h)) * step(h2, 0.5), uLitAll * step(h2, 0.85));
    glo += warmth(h) * mix(on * (0.4 + 0.6 * h2), 0.24 * smoothstep(0.3, 0.8, uNight), far) * (1.0 - mull) * (1.0 - band) * 1.15;
    alb = mix(alb, alb * 0.5, band); alb = mix(alb, vec3(0.62, 0.66, 0.72), mull);
    rough = mix(0.04, 0.4, mull); metal = mix(0.0, 0.7, mull); coat = (1.0 - mull) * 1.0;
  } else if (pat(${PAT.room}.0)) {
    // A pane with a room behind: deeper at the bottom, a pale edge of curtain.
    rough = 0.05; coat = 0.75; alb *= 0.75 + 0.35 * noise(vO * 0.9);
  }
  float grass = pat(${PAT.grass}.0) || pat(${PAT.field}.0) || pat(${PAT.asphalt}.0) || pat(${PAT.water}.0) || pat(${PAT.gravel}.0) || pat(${PAT.paving}.0) ? 1.0 : 0.0;
  // Shade where things meet the ground.
  ao *= mix(mix(0.6, 1.0, smoothstep(0.0, 2.6, vW.y)), 1.0, grass);
  if (pat(${PAT.paint}.0)) coat = 1.0;
  if (pat(${PAT.water}.0)) coat = 1.0;
  float sh = 1.0;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  sh = getShadowMask();
  vec2 e = abs(vDirectionalShadowCoord[0].xy - 0.5) * 2.0; sh = mix(sh, 1.0, smoothstep(0.86, 1.0, max(e.x, e.y)));
  #endif
  float nl = dot(N, uKeyDir); float lam = max(nl, 0.0);
  if (pat(${PAT.leaf}.0)) lam = max(nl * 0.75 + 0.25, 0.0);
  float nv = max(dot(N, V), 0.001);
  vec3 R = reflect(-V, N);
  vec3 F0 = mix(vec3(0.04), alb, metal);
  vec3 dif = alb * (1.0 - metal);
  float up = N.y * 0.5 + 0.5;
  vec3 amb = mix(uGround, mix(uHor, uMid, 0.5), up) * uAmb * mix(1.0, 0.86, 1.0 - sh);
  vec3 c = dif * (uKeyCol * lam * sh + amb * ao);
  // Highlight from the sun or moon.
  vec3 H = normalize(V + uKeyDir); float nh = max(dot(N, H), 0.0); float a2 = pow(max(rough, 0.06), 4.0);
  float den = nh * nh * (a2 - 1.0) + 1.0; float D = a2 / (3.14159 * den * den);
  float vis = 0.25 / max(mix(nv, 1.0, rough * 0.5) * mix(max(nl, 0.0), 1.0, rough * 0.5), 0.05);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(V, H), 0.0), 5.0);
  c += uKeyCol * sh * max(nl, 0.0) * min(D * vis, pat(${PAT.paint}.0) ? 10.0 : metal > 0.5 ? 24.0 : coat > 0.0 || rough < 0.14 ? 1.8 : 24.0) * F * 0.8;
  // The sky (and the town) in the surface.
  float fres = pow(1.0 - nv, 5.0);
  vec3 Fe = F0 + (max(vec3(1.0 - rough), F0) - F0) * fres;
  vec3 er = env(R, rough);
  // Gold and brass stay warm at any hour, not green from the lawn or blue from the sky.
  if (metal > 0.5) er = mix(er, vec3(1.0, 0.82, 0.6) * (mix(0.75, 0.35, uNight) + 0.75 * smoothstep(-0.5, 0.7, R.y)), 0.62);
  c += er * Fe * (metal > 0.5 ? 1.0 : uAmb * 1.4 * (1.0 - rough * 0.7)) * mix(0.55, 1.0, ao);
  if (coat > 0.0) {
    float fc = 0.06 + 0.94 * fres; if (pat(${PAT.curtain}.0) || pat(${PAT.office}.0)) fc = 0.34 + 0.66 * fres;
    if (pat(${PAT.room}.0)) fc = 0.32 + 0.68 * fres;
    if (pat(${PAT.water}.0)) fc = 0.1 + 0.9 * pow(1.0 - nv, 3.0);
    vec3 Rc = pat(${PAT.room}.0) || pat(${PAT.curtain}.0) || pat(${PAT.office}.0) ? normalize(vec3(R.x, abs(R.y) + 0.04, R.z)) : R;
    c = mix(c, env(Rc, 0.02) * mix(0.6, 1.0, sh), fc * coat);
  }
  // Lamps, windows and gold light near them.
  for (int i = 0; i < ${WARM_LIGHTS}; i++) {
    vec3 d = uWarmPos[i].xyz - vW; float at = clamp(1.0 - dot(d, d) / (uWarmPos[i].w * uWarmPos[i].w), 0.0, 1.0);
    if (at > 0.0) { vec3 L = normalize(d); c += uWarmCol[i] * at * at * ((0.3 + 0.7 * max(dot(L, N), 0.0)) * dif + F0 * pow(max(dot(R, L), 0.0), 24.0) * (1.0 - rough)); }
  }
  // A faint cool edge at night, so nothing melts into the dark.
  c += uRimCol * uRimK * pow(1.0 - nv, 2.6) * (0.35 + 0.65 * up) * (1.0 - grass) * (0.35 + alb);
  float on = vG.a < 0.004 ? 1.0 : vG.a > 0.985 ? 0.0 : max(smoothstep(vG.a - 0.03, vG.a + 0.03, uNight), uLitAll * step(vG.a, 0.97));
  c = mix(c, c * 0.35, on * step(0.004, dot(vG.rgb, vec3(1.0))) * step(0.004, vG.a));
  c += (vG.rgb * on * 1.7 + glo);
  gl_FragColor = vec4(finish(c), 1.0);
}
`;

const FRAG_LOW = /* glsl */ `
${SKY_GLSL}
uniform float uLitAll;
varying vec3 vLit; varying vec4 vWin;
${WINDOWS_GLSL}
void main() {
  if (vWin.z < 0.5) { gl_FragColor = vec4(vLit, 1.0); return; }
  bool ho = vWin.z > 1.5 && vWin.z < 2.5; bool cu = vWin.z > 2.5;
  float lit; vec2 id;
  float w = windowGrid(vWin.xy, vec2(1.0), ho ? vec2(0.27, 0.26) : vec2(0.12, 0.2), ho ? vec2(0.73, 0.78) : vec2(0.88, 0.84), lit, id);
  vec3 c = vLit * vLit;
  c = mix(c, c * (cu ? 0.8 : 0.3) + uMid * (cu ? 0.18 : 0.12) * vWin.w, w) + warmth(hash2(id)) * (lit * w * 1.3 * vWin.w);
  gl_FragColor = vec4(sqrt(min(c, 1.0)), 1.0);
}
`;

const FRAG_GLASS = /* glsl */ `
#include <common>
${FRAG_HEAD}
void main() {
  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); if (!gl_FrontFacing) N = -N;
  vec3 R = reflect(-V, N); float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 c = mix(uGround, skyCol(R.y), smoothstep(-0.02, 0.02, R.y)) * mix(0.7, 1.0, uNight * 0.0 + 0.5);
  c += uKeyCol * pow(max(dot(R, uKeyDir), 0.0), 900.0) * 1.4;
  float a = mix(0.16, 0.92, fres) + 0.1;
  vec3 tintc = vC.rgb;
  c = mix(tintc * uAmb, c, 0.72);
  float on = vG.a < 0.004 ? 1.0 : vG.a > 0.985 ? 0.0 : max(smoothstep(vG.a - 0.03, vG.a + 0.03, uNight), uLitAll * step(vG.a, 0.97));
  float g = on * step(0.004, dot(vG.rgb, vec3(1.0)));
  c += vG.rgb * g * 0.75; a = mix(a, max(a, 0.42), g);
  gl_FragColor = vec4(finish(c), a);
}
`;

const FRAG_PAD = /* glsl */ `
#include <common>
${FRAG_HEAD}
void main() {
  float a = vC.a * vC.a * (3.0 - 2.0 * vC.a) * vS.x;
  vec3 c = vC.rgb;
  gl_FragColor = vec4(finish(c), a * mix(1.0, 0.75, uNight));
}
`;

export type Detail = "fine" | "plain" | "low";

const uTimeV = { value: 0 };

function uniforms(rim: { col: Color; k: IUniform<number> }): Record<string, IUniform> {
  return {
    ...UniformsUtils.clone(UniformsLib.lights),
    ...LIGHT,
    uTimeV,
    uRimCol: { value: rim.col },
    uRimK: rim.k,
  };
}

const defs = (d: Detail): Record<string, string> => (d === "low" ? { LOW: "" } : d === "fine" ? { FINE: "" } : {});

/** The world's materials. The hero (your building) has its own night edge, a little brighter than the town's. */
export class Materials {
  readonly rimHero = { value: 0 };
  readonly rimTown = { value: 0 };
  readonly hero: ShaderMaterial;
  readonly town: ShaderMaterial;
  readonly people: ShaderMaterial;
  readonly glass: ShaderMaterial;
  readonly pad: ShaderMaterial;
  private all: ShaderMaterial[];

  constructor(private detail: Detail) {
    const rim = new Color(0x9db8ff);
    const solid = (k: IUniform<number>, extra: Record<string, string> = {}, side: typeof FrontSide | typeof DoubleSide = FrontSide) => {
      const m = new ShaderMaterial({
        uniforms: uniforms({ col: rim, k }),
        vertexShader: VERT,
        fragmentShader: this.detail === "low" ? FRAG_LOW : FRAG_HIGH,
        defines: { ...defs(this.detail), ...extra },
        lights: this.detail !== "low",
        side,
      });
      // Faces the camera can't see are left out of the models, so both sides of the rest cast shadows.
      m.shadowSide = DoubleSide;
      m.userData.extra = extra;
      return m;
    };
    this.hero = solid(this.rimHero, {}, DoubleSide);
    this.town = solid(this.rimTown);
    this.people = solid(this.rimHero, { PEOPLE: "" });
    const clear = (frag: string) => new ShaderMaterial({ uniforms: uniforms({ col: rim, k: this.rimTown }), vertexShader: VERT, fragmentShader: frag, defines: { FLAT: "" }, transparent: true, depthWrite: false, side: DoubleSide });
    this.glass = clear(FRAG_GLASS);
    this.pad = clear(FRAG_PAD);
    this.pad.side = FrontSide;
    this.pad.polygonOffset = true;
    this.pad.polygonOffsetFactor = -2;
    this.pad.polygonOffsetUnits = -2;
    this.all = [this.hero, this.town, this.people];
  }

  /** Change how much detail is drawn; the shapes stay the same. */
  setDetail(d: Detail) {
    if (d === this.detail) return;
    this.detail = d;
    for (const m of this.all) {
      m.fragmentShader = d === "low" ? FRAG_LOW : FRAG_HIGH;
      m.defines = { ...defs(d), ...(m.userData.extra as Record<string, string>) };
      m.lights = d !== "low";
      m.needsUpdate = true;
    }
  }

  /** A copy with its own haze (the clouds) that still follows the quality. */
  adopt(m: ShaderMaterial) {
    this.all.push(m);
  }

  tick(t: number) {
    LIGHT.uTime.value = t;
    uTimeV.value = t;
  }

  dispose() {
    for (const m of [...this.all, this.glass, this.pad]) m.dispose();
  }
}

/** The sky itself: a smooth dome with the sun's glow, finely dithered so it never bands. */
export function skyMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...LIGHT, uSunDir: { value: new Vector3(0, 1, 0) }, uSunGlow: { value: new Color(0, 0, 0) } },
    vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }",
    fragmentShader: `${SKY_GLSL}
      varying vec3 vD; uniform vec3 uSunDir; uniform vec3 uSunGlow;
      void main(){ vec3 d = normalize(vD); vec3 c = skyCol(max(d.y, 0.0));
        float s = max(dot(d, uSunDir), 0.0);
        c += uSunGlow * (pow(s, 6.0) * 0.22 + pow(s, 42.0) * 0.4);
        c *= mix(1.0, uDim, 0.85);
        c += (hash2(gl_FragCoord.xy) - 0.5) / 255.0 * 1.5;
        gl_FragColor = vec4(uPost > 0.5 ? c : toScreen(c), 1.0); }`,
    side: DoubleSide,
    depthWrite: false,
    depthTest: true,
  });
}

/** The sky and tone functions, for the other small shaders (glows, sparks, the cloud layer). */
export const SHARED_GLSL = SKY_GLSL;
