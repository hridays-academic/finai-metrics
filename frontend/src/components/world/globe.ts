// Phase 30: the Earth from the top of a 100. Seas, land and cloud in big soft
// pixels, day on the sun's side, city lights on the other, and a thin bright
// line of air along the edge.
import { Mesh, ShaderMaterial, SphereGeometry } from "three";
import { LIGHT } from "./materials";

export function earth(radius: number): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new ShaderMaterial({
    uniforms: { ...LIGHT },
    vertexShader: "varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vP; uniform vec3 uSunDir; uniform float uNight; uniform float uTime;
      float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x) { vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float fbm(vec3 p) { return n3(p) * 0.46 + n3(p * 2.1) * 0.25 + n3(p * 4.3) * 0.15 + n3(p * 9.1) * 0.09 + n3(p * 19.0) * 0.05; }
      void main() {
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
        // The land is drawn in squares, the size a toy map's would be.
        float cell = 640.0; vec3 q = floor(N * cell + 0.5) / cell;
        float land = smoothstep(0.5, 0.52, fbm(q * 9.0 + 3.0));
        float dry = fbm(q * 21.0 + 9.0);
        vec3 c = mix(mix(vec3(0.012, 0.1, 0.32), vec3(0.03, 0.27, 0.5), smoothstep(0.36, 0.5, fbm(q * 9.0 + 3.0))), mix(vec3(0.05, 0.3, 0.05), vec3(0.46, 0.34, 0.12), smoothstep(0.42, 0.6, dry)), land);
        // Swirls of cloud.
        vec3 w = N * 17.0 + vec3(uTime * 0.004, 0.0, 0.0); w += (vec3(n3(w * 1.3), n3(w * 1.3 + 7.0), n3(w * 1.3 + 13.0)) - 0.5) * 1.5;
        float cl = smoothstep(0.52, 0.6, fbm(w) + (n3(N * 190.0) - 0.5) * 0.07);
        float sun = max(dot(N, normalize(uSunDir + vec3(0.0, 0.25, 0.0))), 0.0);
        float day = mix(0.62 + 1.25 * sun, 0.06 + 0.08 * sun, uNight);
        vec3 H = normalize(V + normalize(uSunDir)); float glint = pow(max(dot(N, H), 0.0), 60.0) * (1.0 - land) * (1.0 - cl) * mix(1.1, 0.25, uNight);
        vec3 col = mix(c, vec3(1.0, 1.02, 1.06), cl * 0.96) * day * mix(vec3(1.0), vec3(0.55, 0.7, 1.25), uNight) + glint * vec3(1.0, 0.86, 0.6);
        float town = smoothstep(0.5, 0.72, n3(N * 34.0) * 0.6 + n3(N * 90.0) * 0.4); vec3 q2 = floor(N * 1500.0 + 0.5) / 1500.0;
        col += step(1.0 - 0.3 * town * town, h3(q2 * 311.0)) * land * (1.0 - cl) * uNight * vec3(1.0, 0.62, 0.25) * 0.7;
        // Air gathers towards the edge.
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        col = mix(col, mix(vec3(0.42, 0.74, 1.35), vec3(0.1, 0.24, 0.62), uNight), clamp(rim * 1.05, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  // Only its top is ever seen, so all its corners are there.
  const g = new SphereGeometry(radius, 160, 60, 0, Math.PI * 2, 0, 0.62);
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}
