// Phase 30: the Earth from the top of a 100. Seas, land and cloud in big soft
// pixels, day on the sun's side, city lights on the other, and a thin bright
// line of air along the edge.
import { Color, Mesh, ShaderMaterial, SphereGeometry, Vector2, Vector4 } from "three";
import { LIGHT } from "./materials";

export function earth(radius: number): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new ShaderMaterial({
    // (Where you live on it, phase 36: how far off, and the colour of that place's land; w says whether the sea is there.)
    uniforms: { ...LIGHT, uHomeAt: { value: new Vector2() }, uHome: { value: new Vector4(0, 0, 0, -1) }, uBare: { value: 0 } },
    vertexShader: "varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vP; uniform vec3 uSunDir; uniform float uNight; uniform float uTime; uniform vec2 uHomeAt; uniform vec4 uHome; uniform float uBare;
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float n2(vec2 x) { vec2 i = floor(x); vec2 f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float high(vec2 p) { p += 41.0; return n2(p) * 0.46 + n2(p * 2.1 + 5.0) * 0.25 + n2(p * 4.3 + 9.0) * 0.15 + n2(p * 9.1 + 2.0) * 0.09 + n2(p * 19.0) * 0.05; }
      // One size of crater: a dark bowl on the sun's side, a bright far wall, a pale rim. (x: light, y: how much of it is here.)
      float bowl(vec2 p, vec2 to) { vec2 i = floor(p); float o = 0.0; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 c = i + vec2(a, b); float k = h2(c + 5.0);
        vec2 d = p - c - vec2(0.2 + 0.6 * h2(c), 0.2 + 0.6 * h2(c + 17.0)); float r = 0.14 + 0.26 * k * k; float l = length(d) / r;
        o += step(0.35, k) * (smoothstep(1.0, 0.8, l) * dot(d / r, -to) * 0.75 + smoothstep(0.24, 0.0, abs(l - 1.06)) * 0.22); } return o; }
      float puff(vec2 p) { return n2(p) * 0.5 + n2(p * 2.3 + 3.0) * 0.27 + n2(p * 5.1) * 0.15 + n2(p * 11.0) * 0.08; }
      void main() {
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP); vec3 S = normalize(uSunDir + vec3(0.0, 0.25, 0.0));
        // Only the top is seen: laid flat, its squares stay square.
        vec2 at = N.xz * 2.0 / (1.0 + N.y);
        // The land is built in blocks, each with a height of its own, so hills have a sunny side.
        float cell = 1500.0; vec2 g = at * cell; vec2 q = (floor(g) + 0.5) / cell; float near = 1.0 - smoothstep(0.25, 0.9, max(length(dFdx(g)), length(dFdy(g))));
        float e = 1.0 / cell;
        float z = high(q * 9.0); float zx = high((q + vec2(e, 0.0)) * 9.0); float zy = high((q + vec2(0.0, e)) * 9.0);
        float fine = n2(q * 420.0); float dry = n2(q * 23.0 + 7.0) * 0.6 + n2(q * 61.0) * 0.4; float one = h2(floor(g));
        float up = z + (fine - 0.5) * 0.012;
        // Your own place: its land, its shore, and a small bright town you can find from up here.
        vec2 away = q - uHomeAt; float ragged = length(away) + (n2(q * 70.0) - 0.5) * 0.05; float mine = uHome.w < 0.0 ? 0.0 : 1.0 - smoothstep(0.075, 0.1, ragged);
        float shore = uHome.w > 0.5 ? step(0.0, away.x * 0.55 - away.y + (n2(q * 95.0) - 0.5) * 0.03 + 0.012) : 1.0;
        up = mix(up, mix(0.47, 0.57, shore), step(0.5, mine));
        float land = step(0.5, up);
        vec3 sea = mix(vec3(0.008, 0.08, 0.27), vec3(0.02, 0.22, 0.42), smoothstep(0.36, 0.47, up)); sea = mix(sea, vec3(0.08, 0.5, 0.52), smoothstep(0.47, 0.5, up));
        vec3 green = mix(vec3(0.05, 0.24, 0.05), vec3(0.17, 0.38, 0.07), fine); green = mix(green, vec3(0.42, 0.36, 0.13), smoothstep(0.5, 0.68, dry));
        // Fields, in long strips of a few colours.
        vec2 f = floor(at * 260.0 + vec2(n2(at * 40.0) * 3.0, 0.0)); float crop = h2(f + 0.5);
        green = mix(green, mix(vec3(0.5, 0.42, 0.12), vec3(0.24, 0.42, 0.08), step(0.5, crop)), step(0.72, h2(f * 1.7)) * smoothstep(0.6, 0.5, up) * 0.75);
        vec3 c = mix(vec3(0.72, 0.6, 0.36), green, smoothstep(0.508, 0.516, up));
        c = mix(c, vec3(0.3, 0.25, 0.2), smoothstep(0.62, 0.67, up)); c = mix(c, vec3(0.95, 0.97, 1.0), smoothstep(0.715, 0.745, up));
        c = mix(c, uHome.rgb * (0.85 + 0.3 * fine), mine * 0.85);
        vec2 slope = vec2(z - zx, z - zy) * 60.0;
        c *= 1.0 + clamp(dot(slope, normalize(S.xz + 1e-4)) * 1.6, -0.5, 0.6) * mix(0.55, 1.0, near);
        c *= 1.0 + (one - 0.5) * 0.26 * near;
        // Each block has a lit edge and a dark one, close up.
        vec2 b = fract(g); c *= 1.0 + near * 0.16 * (step(b.x, 0.12) - step(0.88, b.x) + step(b.y, 0.12) - step(0.88, b.y));
        c = mix(sea * (1.0 + (one - 0.5) * 0.1 * near), c, land);
        // (The Moon, when that is where you live: grey dust, dark plains and craters; no sea, no air, no other towns.)
        if (uBare > 0.5) {
          land = 1.0; up = 0.55; vec2 to = normalize(S.xz + 1e-4);
          c = mix(vec3(0.1, 0.1, 0.115), vec3(0.26, 0.26, 0.28), smoothstep(0.38, 0.56, z)) * (0.92 + 0.16 * fine) * (1.0 + (one - 0.5) * 0.14 * near);
          c *= 1.0 + bowl(q * 13.0, to) + bowl(q * 37.0 + 3.0, to) * 0.8 + bowl(q * 96.0 + 8.0, to) * 0.6;
        }
        // Heaps of cloud in the same toy blocks as the ones over the town, white on the sun's side, with their shade on the ground.
        vec2 air = at + vec2(uTime * 0.0003, 0.0); vec2 cg = air * 1500.0; vec2 cq = (floor(cg) + 0.5) / 1500.0; vec2 to = normalize(S.xz + 1e-4);
        vec2 bend = (vec2(n2(cq * 14.0), n2(cq * 14.0 + 7.0)) - 0.5) * 0.02; float some = 0.665 + 0.26 * (0.5 - n2(cq * 13.0));
        float d = puff((cq + bend) * 84.0); float cl = step(some, d);
        float step2 = floor(clamp((d - some) * 22.0, 0.0, 4.0)); float d2 = puff((cq + bend + to / 1500.0) * 84.0); float rise2 = floor(clamp((d2 - some) * 22.0, 0.0, 4.0));
        float shade = smoothstep(some - 0.02, some + 0.03, puff((air + bend - to * 0.004) * 84.0)); vec2 cb = fract(cg);
        float body = step2 * 0.12 + (step2 - rise2) * 0.3 + 0.07 * (h2(floor(cg)) - 0.5) + near * 0.1 * (step(cb.x, 0.1) - step(0.9, cb.x) + step(cb.y, 0.1) - step(0.9, cb.y));
        cl *= (1.0 - mine) * (1.0 - uBare); shade *= (1.0 - mine) * (1.0 - uBare); // (No cloud over it.)
        c *= 1.0 - 0.42 * shade * (1.0 - cl);
        float sun = max(dot(N, S), 0.0);
        float day = mix(0.62 + 1.25 * sun, 0.06 + 0.08 * sun, uNight);
        vec3 H = normalize(V + normalize(uSunDir)); float glint = pow(max(dot(N, H), 0.0), 60.0) * (1.0 - land) * (1.0 - cl) * mix(1.1, 0.25, uNight);
        vec3 white = mix(vec3(0.56, 0.66, 0.84), vec3(1.02, 1.02, 1.04), clamp(0.42 + body, 0.0, 1.0));
        vec3 col = mix(c, white, cl * 0.97) * day * mix(vec3(1.0), vec3(0.55, 0.7, 1.25), uNight) * (1.0 + 3.4 * uBare * uNight) + glint * vec3(1.0, 0.86, 0.6);
        float town = smoothstep(0.5, 0.72, n2(at * 34.0) * 0.6 + n2(at * 90.0) * 0.4);
        col += step(1.0 - 0.3 * town * town, h2(floor(at * 3000.0) + 71.0)) * land * (1.0 - cl) * step(up, 0.62) * uNight * (1.0 - uBare) * vec3(1.0, 0.62, 0.25) * 0.7;
        // Its roofs, and a ring of light round them that comes and goes slowly.
        float inTown = uHome.w < 0.0 ? 0.0 : land * step(length(away), 0.012 + 0.006 * one) * step(0.35, h2(floor(g) + 13.0));
        col = mix(col, mix(vec3(0.95, 0.9, 0.8) * (0.7 + 0.5 * h2(floor(g) + 3.0)) * day, vec3(1.0, 0.72, 0.34) * 1.5, uNight), inTown);
        float round_ = length(at - uHomeAt); float ring = uHome.w < 0.0 ? 0.0 : smoothstep(0.0022, 0.0006, abs(round_ - 0.026 - 0.004 * sin(uTime * 1.6)));
        col = mix(col, vec3(1.35, 1.0, 0.42), ring * 0.9);
        // Air gathers towards the edge.
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        col = mix(col, mix(vec3(0.42, 0.74, 1.35), vec3(0.1, 0.24, 0.62), uNight), clamp(rim * 1.05, 0.0, 1.0) * (1.0 - uBare));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  // Only its top is ever seen, so all its corners are there.
  const g = new SphereGeometry(radius, 160, 60, 0, Math.PI * 2, 0, 0.62);
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

/** Marks where you live: where on the ball (its flat map, 0 straight below you), the colour of the land there, whether it is by the sea, and whether it is the Moon. */
export function home(m: ShaderMaterial, at: [number, number], land?: number, sea = false, bare = false) {
  (m.uniforms.uHomeAt.value as Vector2).set(...at);
  m.uniforms.uBare.value = bare ? 1 : 0;
  const c = new Color(land ?? 0);
  (m.uniforms.uHome.value as Vector4).set(c.r, c.g, c.b, land === undefined ? -1 : sea ? 1 : 0);
}
