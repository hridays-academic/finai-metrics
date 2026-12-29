// Phase 36: what falls or drifts through a place's air: snow, dust, petals.
// One draw, worked out on the card: every flake lives in a box that moves with
// you, so there are always as many round you and none are ever made or dropped.
import { BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector3 } from "three";
import { LIGHT } from "./materials";
import type { Place } from "./places/place";

const BOX = 84;

export class Air {
  readonly points: Points;
  private mat: ShaderMaterial;
  constructor(a: NonNullable<Place["air"]>) {
    const n = a.many;
    const pos = new Float32Array(n * 3);
    const own = new Float32Array(n * 2);
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) % 100000) / 100000;
    for (let i = 0; i < n; i++) {
      pos.set([r() * BOX, r() * BOX, r() * BOX], i * 3);
      own.set([0.6 + r() * 0.8, r() * 6.28], i * 2);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos, 3));
    g.setAttribute("a", new BufferAttribute(own, 2));
    const [fall, blow, size] = { snow: [2.1, 0.7, 0.17], dust: [0.15, 3.2, 0.06], petal: [1.1, 1.0, 0.2] }[a.kind];
    this.mat = new ShaderMaterial({
      uniforms: { ...LIGHT, uCol: { value: new Color(a.colour) }, uScale: { value: 1000 }, uGo: { value: new Vector3(blow, -fall, 0.4 * blow) }, uSize: { value: size } },
      vertexShader: `attribute vec2 a; uniform float uTime; uniform float uScale; uniform float uSize; uniform vec3 uGo; varying float vA;
        void main() {
          vec3 p = position + uGo * uTime * a.x; p.x += sin(uTime * 0.7 + a.y) * 0.9; p.z += cos(uTime * 0.6 + a.y * 1.7) * 0.8;
          // Its box is ahead of you, not round you: nothing is spent behind your back.
          vec3 look = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vec3 mid = cameraPosition + look * ${(BOX * 0.46).toFixed(1)};
          p = mod(p - mid, ${BOX}.0) - ${BOX / 2}.0 + mid;
          vec4 v = viewMatrix * vec4(p, 1.0); float d = -v.z; gl_Position = projectionMatrix * v; gl_PointSize = clamp(uSize * a.x * uScale / max(d, 1.0), 1.0, 16.0);
          vA = smoothstep(3.0, 9.0, d) * (1.0 - smoothstep(${BOX * 0.7}, ${BOX * 0.95}, d)) * step(0.05, p.y);
        }`,
      fragmentShader: "uniform vec3 uCol; uniform float uNight; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uCol * mix(1.0, 0.42, uNight), smoothstep(1.0, 0.45, d) * vA * 0.85); }",
      transparent: true,
      depthWrite: false,
    });
    this.points = new Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
  }
  /** How many pixels a thing one unit high takes, one unit away. */
  fit(px: number) {
    this.mat.uniforms.uScale.value = px;
  }
  dispose() {
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}

const PUFFS = 7;
/** Smoke from chimneys, steam from pans: a few soft puffs each, rising and leaning with the wind. One draw. */
export class Smoke {
  readonly points: Points;
  private mat = new ShaderMaterial({
    uniforms: { ...LIGHT, uScale: { value: 1000 }, uHere: { value: 1 } },
    vertexShader: `attribute vec3 a; uniform float uTime; uniform float uScale; varying float vA; varying float vS;
      void main() {
        float k = fract(uTime * 0.085 * (1.4 - 0.3 * a.x) + a.y); vec3 p = position; p.y += k * 4.4 * a.x; p.x += (k * k * 2.6 + sin(k * 7.0 + a.y * 40.0) * 0.22 * k) * a.x; p.z += cos(k * 5.0 + a.y * 23.0) * 0.18 * k * a.x;
        vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = min(mix(0.7, 2.7, sqrt(k)) * a.x * uScale / max(-v.z, 1.0), 260.0);
        vA = smoothstep(0.0, 0.1, k) * pow(1.0 - k, 1.4) * a.z * (1.0 - smoothstep(130.0, 260.0, -v.z)); vS = a.y * 6.2832 + k * 1.5;
      }`,
    fragmentShader: `uniform float uNight; uniform float uHere; varying float vA; varying float vS;
      void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q); float r = 0.86 + 0.1 * sin(atan(q.y, q.x) * 3.0 + vS) + 0.05 * sin(atan(q.y, q.x) * 7.0 - vS); float s = smoothstep(r, r * 0.3, d); vec3 c = mix(mix(vec3(0.78, 0.82, 0.9), vec3(1.0, 0.98, 0.95), 0.5 - q.y * 0.5), vec3(0.2, 0.25, 0.4), uNight * 0.85); gl_FragColor = vec4(c, s * vA * 0.5 * uHere); }`,
    transparent: true,
    depthWrite: false,
  });
  /** How much of it there is (0 while the town changes). */
  set here(k: number) {
    this.mat.uniforms.uHere.value = k;
  }
  constructor() {
    this.points = new Points(new BufferGeometry(), this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.points.visible = false;
  }
  set(from: [number, number, number, number][]) {
    const pos: number[] = [];
    const a: number[] = [];
    from.forEach(([x, y, z, k], i) => {
      for (let q = 0; q < PUFFS; q++) {
        pos.push(x, y, z);
        a.push(k, (q / PUFFS + i * 0.37) % 1, k < 0.6 ? 0.8 : 1);
      }
    });
    this.points.geometry.dispose();
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("a", new BufferAttribute(new Float32Array(a), 3));
    this.points.geometry = g;
    this.points.visible = from.length > 0;
  }
  fit(px: number) {
    this.mat.uniforms.uScale.value = px;
  }
  dispose() {
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}
