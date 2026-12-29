// Phase 31: the same things drawn the short way, for computers with a slow
// graphics card or none (Low). The light is worked out at each corner instead
// of at each pixel, and a pixel only reads its picture and the baked light.
// Same inputs and same colours as lux.ts, without shadows, bumps or sheen.
import { SCREEN_GLSL } from "./materials";

export const leanVert = (bones: string, lamps: number, grow: string) => /* glsl */ `
attribute vec4 _mat; attribute vec4 color;
varying vec3 vCol; varying vec3 vTile; varying vec4 vFog; varying vec3 vLit; varying vec4 vShine;
#ifdef BAKED
attribute vec2 uv1; varying vec2 vLight; varying vec3 vAmb;
#endif
#ifdef ROOMS
varying vec4 vPane; varying vec3 vWay;
#endif
#if defined(GROUND) || defined(CUT)
varying vec3 vAt;
#endif
#ifdef BONES
${bones}
#endif
#ifdef TINTED
attribute vec4 iTint;
#endif
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform samplerCube uSky; uniform float uSkyK; uniform samplerCube uEnv; uniform vec3 uShadeTint; uniform vec3 uBounce;
uniform vec4 uTop; uniform vec4 uFoot;
uniform float uLampOn; uniform vec4 uLampPos[${lamps}]; uniform vec3 uLampCol[${lamps}];
uniform vec3 uHaze; uniform vec3 uHazeSun; uniform vec4 uHazeAt; uniform vec4 uMist;
${grow}
void main() {
  mat4 m = modelMatrix; float seed = 0.0;
  #ifdef USE_INSTANCING
  m = m * instanceMatrix; seed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.311);
  #endif
  #ifdef BONES
  m = m * boneMix();
  #endif
  vec4 w = grown(m * vec4(position, 1.0));
  vec3 n = normalize(mat3(m) * (normal / vec3(dot(m[0].xyz, m[0].xyz), dot(m[1].xyz, m[1].xyz), dot(m[2].xyz, m[2].xyz))));
  vCol = color.rgb; float rough = _mat.y; float metal = _mat.z; float glow = _mat.w; float layer = floor(_mat.x * 64.0);
  #ifdef GROUND
  // (Rock with snow on it, as lux.ts's softly() has it, corner by corner.)
  if (abs(glow * 32.0 - 8.0) < 0.5) vCol = mix(vec3(0.17, 0.18, 0.23), vec3(0.62, 0.69, 0.8), smoothstep(0.2, 0.46, n.y + 0.09 * sin(w.x * 0.21 + w.y * 0.13) + 0.07 * sin(w.y * 0.37 - w.x * 0.08)));
  glow = 0.0;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vCol *= instanceColor;
  #endif
  #ifdef TINTED
  vCol = _mat.y > 0.9995 ? iTint.rgb * vCol : vCol; seed = mod(iTint.a, 2.0);
  #endif
  if (rough > 0.9995) rough = 0.55;
  #if !defined(GROUND) && !defined(BONES) && !defined(GLASSY)
  if (uTop.w > 0.0) vCol = mix(vCol, uTop.rgb, smoothstep(0.45, 0.7, n.y) * uTop.w * (1.0 - glow));
  #endif
  vTile = vec3((uv - 0.5) * 64.0, layer);
  vec3 eye = w.xyz - cameraPosition; float away = length(eye); eye /= away;
  #ifdef ROOMS
  vPane = vec4(seed, metal, glow, layer); if (layer > 59.5) { metal = 0.0; glow = 0.0; rough = layer > 62.5 ? 0.3 : 0.8; }
  vec3 up = reflect(eye, n); up.y = abs(up.y) * 0.75 + 0.06; vWay = layer > 59.5 ? textureLod(uEnv, vec3(-up.x, up.yz), 1.2).rgb * uSkyK : vec3(0.0);
  #endif
  #ifdef LEAFY
  vec3 sun = uSunCol * 0.31831 * (0.3 + 0.7 * max(dot(n, uSunDir), 0.0));
  #else
  vec3 sun = uSunCol * 0.31831 * max(dot(n, uSunDir), 0.0);
  #endif
  vec3 all = textureLod(uSky, n, 0.0).rgb * uSkyK * uShadeTint + uBounce * (0.6 - 0.4 * n.y) * exp(-max(w.y, 0.0) * 0.1);
  float ao = color.a; vec3 lamp = vec3(0.0);
  #ifndef BAKED
  if (uLampOn > 0.001) for (int i = 0; i < ${lamps}; i++) {
    vec3 to = uLampPos[i].xyz - w.xyz; float d2 = dot(to, to); float r2 = uLampPos[i].w * uLampPos[i].w; if (d2 >= r2) continue; float f = 1.0 - d2 * d2 / (r2 * r2); f = f * f / (d2 + 0.6);
    lamp += uLampCol[i] * f * uLampOn * (0.125 + 0.875 * max(dot(n, normalize(to)), 0.0));
  }
  #endif
  sun *= 1.0 - metal; all *= 1.0 - metal; lamp *= 1.0 - metal; vec3 own = vec3(glow * mix(0.12, 3.4, uLampOn));
  #ifdef BAKED
  vLit = sun + own; vAmb = all;
  #else
  vLit = sun + all * ao + lamp * ao + own;
  #endif
  vShine = vec4(0.0);
  #if defined(COAT) || defined(GLASSY)
  bool shines = true;
  #else
  bool shines = metal > 0.1;
  #endif
  if (shines) {
    vec3 r = reflect(eye, n); float edge = pow(1.0 - clamp(-dot(n, eye), 0.0, 1.0), 4.0); vec3 s = textureLod(uEnv, vec3(-r.x, r.yz), sqrt(rough) * 6.2).rgb * uSkyK * mix(0.4, 1.0, ao);
    #if defined(COAT) || defined(GLASSY)
    vShine = vec4(s * (0.05 + 0.95 * edge), 0.13 + 0.87 * edge); vLit += s * metal * 0.8;
    #else
    vLit += s * metal;
    #endif
  }
  float low = uHazeAt.w > 0.001 ? exp(-max(w.y, 0.0) * uMist.z) * uHazeAt.w * (1.0 - exp(-away * uMist.w)) : 0.0;
  vFog = vec4(mix(uHaze, uHazeSun, pow(max(dot(eye, uSunDir), 0.0), 6.0)), clamp(smoothstep(uHazeAt.x, uHazeAt.y, away) * uHazeAt.z + low, 0.0, 0.97));
  #ifdef BAKED
  vLight = uv1;
  #endif
  #if defined(GROUND) || defined(CUT)
  vAt = w.xyz;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const leanFrag = (wave: string) => /* glsl */ `
precision highp float; precision mediump sampler2DArray;
${SCREEN_GLSL}
uniform float uPost; uniform float uExp; uniform float uFade; uniform float uLampOn; uniform float uLitAll;
varying vec3 vCol; varying vec3 vTile; varying vec4 vFog; varying vec3 vLit; varying vec4 vShine;
uniform sampler2DArray uSheet;
#ifdef BAKED
varying vec2 vLight; varying vec3 vAmb; uniform sampler2D uDay; uniform sampler2D uDark; uniform float uDarkMax;
#endif
#if defined(GROUND) || defined(CUT)
varying vec3 vAt;
#endif
#ifdef GROUND
uniform sampler2D uBase; uniform vec4 uBaseAt; uniform vec4 uBandAt; uniform vec3 uBand; uniform vec4 uHazeAt; uniform vec4 uMist;
${wave}
#endif
#ifdef CUT
uniform vec4 uCut; uniform vec4 uWash; uniform float uKeen;
#endif
#ifdef ROOMS
varying vec4 vPane; varying vec3 vWay;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float within(vec2 f, vec2 a, vec2 b, vec2 w) { vec2 k = clamp((f - a) / w + 0.5, 0.0, 1.0) * clamp((b - f) / w + 0.5, 0.0, 1.0); return k.x * k.y; }
const vec4 STYLES[4] = vec4[4](vec4(0.27, 0.22, 0.82, 0.0), vec4(0.16, 0.26, 0.84, 1.0), vec4(0.24, 0.03, 0.80, 0.0), vec4(0.03, 0.32, 0.86, 1.0));
#endif
void main() {
  #ifdef GROUND
  if (elsewhere(vAt.xz)) discard;
  #endif
  #ifdef CUT
  #ifdef ONE_SIDE
  if (!gl_FrontFacing && vAt.y < uCut.x - 4.0) discard;
  #endif
  { vec3 size = vec3(uCut.z, uCut.z * 0.6, uCut.z); float row = floor(vAt.y / size.y); vec3 b = vec3(floor((vAt.xz + mod(row, 2.0) * size.xz * 0.5) / size.xz), row); if ((row + fract(sin(dot(b, vec3(12.9898, 78.233, 37.719))) * 43758.5453) * uCut.y) * size.y > uCut.x) discard; }
  #endif
  vec3 col = vCol; float layer = floor(vTile.z + 0.5); vec3 lit = vLit; vec3 glass = vec3(0.0); float ask = 0.0; float glassK = 0.0;
  #ifdef ROOMS
  float kind = floor(vPane.w + 0.5);
  if (kind > 59.5) {
    vec2 f = fract(vTile.xy); vec2 cell = floor(vTile.xy); vec2 w = max(fwidth(vTile.xy), vec2(1e-3)); vec3 bar = vec3(0.8); float barK = 0.0; vec3 clear_ = vec3(1.0); glassK = 1.0; layer = 0.0;
    float h = hash(cell + vPane.x * 71.0); float on = max(step(0.42, hash(cell + vPane.x * 37.0 + 9.1)), uLitAll);
    vec3 inside = h < 0.45 ? vec3(0.5, 0.36, 0.2) : h < 0.6 ? vec3(0.65, 0.24, 0.2) : vec3(0.42, 0.44, 0.42);
    if (kind > 62.5) { barK = 1.0 - within(f, vec2(0.035, 0.0), vec2(0.965, 0.86), w); bar = mix(vec3(0.035, 0.042, 0.05), col, 0.3); clear_ = mix(vec3(0.62), col * 1.1, 0.75); on *= 0.8; }
    else if (kind > 61.5) {
      vec4 st = STYLES[int(vPane.z * 8.0)]; vec2 lo = vec2(st.x, st.y), hi = vec2(1.0 - st.x, st.z); glassK = within(f, lo, hi, w); barK = 1.0 - within(f, lo + vec2(0.035, 0.03), hi - vec2(0.035, 0.03), w); bar = st.w > 0.5 ? vec3(0.025, 0.03, 0.04) : vec3(0.82, 0.78, 0.7); layer = floor(vPane.y * 64.0);
      col = mix(col, vec3(0.72, 0.65, 0.53), within(f, vec2(lo.x - 0.05, lo.y - 0.05), vec2(hi.x + 0.05, lo.y), w));
    } else if (kind > 60.5) { inside = mix(vec3(0.7, 0.5, 0.3), vec3(0.6, 0.3, 0.16), step(0.5, hash(floor(vTile.xy * vec2(6.0, 4.0))))); on = 1.6; }
    else if (vPane.z > 0.3) on = vPane.z > 0.6 ? 1.0 : uLitAll;
    glass = inside * clear_ * lit * 0.4 + inside * vec3(1.0, 0.64, 0.32) * 1.7 * uLampOn * on + vWay * clear_ * (kind > 62.5 ? 0.42 : 0.16);
    glass = mix(glass, bar * lit, barK); ask = uLampOn * on * 0.35 * (1.0 - barK) * glassK;
  }
  #endif
  col *= texture(uSheet, vec3(vTile.xy, layer)).rgb * 2.0;
  #ifdef BAKED
  { vec3 d = texture2D(uDay, vLight).rgb; lit += vAmb * d * d; if (uLampOn > 0.01) { vec3 k = texture2D(uDark, vLight).rgb; lit += k * k * uDarkMax * uLampOn; } }
  #endif
  #ifdef GROUND
  { vec2 g = (vAt.xz - uBaseAt.xy) * uBaseAt.z; if (uBaseAt.w > 0.5 && all(lessThan(abs(g - 0.5), vec2(0.5)))) lit *= 0.35 + 0.65 * texture2D(uBase, g).r; }
  #endif
  vec3 o = col * lit; float alpha = 1.0;
  #ifdef COAT
  o += vShine.rgb;
  #endif
  #ifdef GLASSY
  alpha = clamp(vShine.a * 0.8, 0.12, 0.96); o = vShine.rgb / alpha + col * 0.02;
  #endif
  o = mix(o, glass, glassK);
  #ifdef CUT
  { float k = exp(-pow((vAt.y - uWash.w) / (uCut.w * 0.11 + 0.8), 2.0)); o = mix(o, uWash.rgb, min(0.7, k * uKeen * 0.42)) + uWash.rgb * k * 0.3; }
  #endif
  #ifdef GROUND
  if (uBand.x + uBand.y + uBand.z > 0.0) { vec2 e = max(uBandAt.xy - vAt.xz, vAt.xz - uBandAt.zw); float d = length(max(e, 0.0)); o += uBand * col * exp(-d * d / 60.0); }
  // (The ground is few and wide triangles: its haze is worked out here.)
  { float away = length(vAt - cameraPosition); o = mix(o, vFog.rgb, clamp(smoothstep(uHazeAt.x, uHazeAt.y, away) * uHazeAt.z + (uHazeAt.w > 0.001 ? exp(-max(vAt.y, 0.0) * uMist.z) * uHazeAt.w * (1.0 - exp(-away * uMist.w)) : 0.0), 0.0, 0.97)); }
  #else
  o = mix(o, vFog.rgb, vFog.a);
  #endif
  gl_FragColor = vec4(uPost > 0.5 ? o : screen(o * uExp), alpha * uFade + (alpha >= 1.0 ? ask : 0.0));
}`;
