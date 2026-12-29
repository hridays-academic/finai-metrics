// The loading scene's own 3D (phase 43): boxes and studs, a sun with real
// shadows, and nothing else. It weighs a few kilobytes, so it is there long
// before the game's engine, and it draws in a worker (worker.ts), so it keeps
// moving while the page is busy making the world.

/** What a box is made of. */
export const PLAIN = 0;
export const BRICK = 1; // rows of bricks
export const PANE = 2; // a window: sky in it by day, a lamp behind it by night
export const TURF = 3; // the ground, darker close to the building
export const GLOW = 4; // gives light of its own at night

const FLOATS = 20;
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n;
layout(location=2) in vec4 ax; layout(location=3) in vec4 ay; layout(location=4) in vec4 az; layout(location=5) in vec4 tint; layout(location=6) in vec4 size;
uniform mat4 view; uniform mat4 sun; out vec3 vN; out vec3 vL; out vec3 vS; out vec3 vAt; out vec3 vON; flat out vec4 vTint; flat out vec4 vSize;
void main() {
  vec3 at = ax.xyz * p.x + ay.xyz * p.y + az.xyz * p.z + vec3(ax.w, ay.w, az.w);
  vN = normalize(ax.xyz * n.x / dot(ax.xyz, ax.xyz) + ay.xyz * n.y / dot(ay.xyz, ay.xyz) + az.xyz * n.z / dot(az.xyz, az.xyz));
  vON = n; vL = p * size.xyz; vAt = at; vTint = tint; vSize = size;
  vS = (sun * vec4(at + vN * 0.09, 1.0)).xyz * 0.5 + 0.5; gl_Position = view * vec4(at, 1.0);
}`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vN; in vec3 vL; in vec3 vS; in vec3 vAt; in vec3 vON; flat in vec4 vTint; flat in vec4 vSize; out vec4 o;
uniform sampler2DShadow dark; uniform vec3 toSun; uniform vec3 sunCol; uniform vec3 skyCol; uniform vec3 lowCol; uniform vec3 lamp; uniform vec3 lampCol; uniform float night; uniform vec4 foot; uniform float px;
void main() {
  vec3 N = normalize(vN); vec3 c = vTint.rgb; float kind = vTint.a; float glow = 0.0; vec3 a = abs(vON);
  vec2 q = a.x > 0.5 ? vL.zy : a.y > 0.5 ? vL.xz : vL.xy; vec2 s = a.x > 0.5 ? vSize.zy : a.y > 0.5 ? vSize.xz : vSize.xy;
  if (vSize.w < 0.5) {
    // The light catches a toy's edges.
    vec2 e = min(q, s - q); float w = max(0.07, fwidth(q.x) + fwidth(q.y)); float line = 1.0 - smoothstep(0.0, w, min(e.x, e.y));
    c *= 1.0 + (N.y > 0.5 ? 0.16 : -0.1) * line;
    if (kind > 0.5 && kind < 1.5 && a.y < 0.5) {
      vec2 b = vec2(1.1, 0.55); float row = floor(q.y / b.y); vec2 r = vec2(q.x + mod(row, 2.0) * b.x * 0.5, q.y); vec2 g = abs(fract(r / b) - 0.5) * b; float f = fwidth(q.x) + fwidth(q.y);
      float m = max(smoothstep(b.x * 0.5 - 0.045 - f, b.x * 0.5 - 0.045, g.x), smoothstep(b.y * 0.5 - 0.045 - f, b.y * 0.5 - 0.045, g.y));
      vec2 id = floor(r / b); c *= 1.0 + (fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5) - 0.5) * 0.16; c = mix(c, c * 0.74, m * clamp(0.16 / f, 0.0, 1.0));
    }
    if (kind > 1.5 && kind < 2.5) { float up = q.y / s.y; vec3 day = mix(vec3(0.24, 0.47, 0.72), vec3(0.75, 0.9, 1.0), up); day = mix(day, vec3(0.95), 0.5 * step(0.62, fract((q.x + q.y * 0.6) * 0.8))); c = mix(day * 0.8, c, night); glow = night * vTint.r * 1.15; }
  }
  if (kind > 2.5 && kind < 3.5 && N.y > 0.5) { vec2 d = max(abs(vAt.xz - foot.xy) - foot.zw, 0.0); c *= 1.0 - 0.34 * exp(-length(d) * 0.9); }
  if (kind > 3.5) glow = night * 1.4;
  float day = 0.0; float l = max(dot(N, toSun), 0.0);
  if (l > 0.0) { for (int i = 0; i < 12; i++) { float t = float(i) * 2.39996 + 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))); day += texture(dark, vec3(vS.xy + vec2(cos(t), sin(t)) * sqrt((float(i) + 0.5) / 12.0) * px, vS.z - 0.0012)); } day /= 12.0; }
  vec3 light = mix(lowCol, skyCol, N.y * 0.5 + 0.5) + sunCol * l * day;
  if (night > 0.0) { vec3 d = lamp - vAt; float r2 = dot(d, d); light += lampCol * night * max(dot(N, normalize(d)) * 0.8 + 0.2, 0.0) / (1.0 + r2 * 0.035); }
  vec3 v = c * light + c * glow; v = v / (1.0 + max(max(v.r, v.g), v.b) * 0.12) * 1.1;
  o = vec4(pow(clamp(v, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;
const DEPTH = `#version 300 es
precision mediump float; void main() {}`;

type M4 = Float32Array;
const mul = (a: M4, b: M4): M4 => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
type V3 = [number, number, number];
const unit = ([x, y, z]: V3): V3 => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const look = (eye: V3, to: V3): M4 => {
  const z = unit([eye[0] - to[0], eye[1] - to[1], eye[2] - to[2]]);
  const x = unit(cross([0, 1, 0], z));
  const y = cross(z, x);
  const d = (v: V3) => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]);
};
export const lin = (hex: number): V3 => [16, 8, 0].map((s) => (((hex >> s) & 255) / 255) ** 2.2) as V3;

/** Boxes and studs, one after another, each where the pen stands. */
export class Pile {
  boxes = new Float32Array(FLOATS * 512);
  studs = new Float32Array(FLOATS * 512);
  n = 0;
  m = 0;
  // The pen: three directions and a place.
  private t = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  private kept: number[][] = [];
  clear() {
    this.n = this.m = 0;
  }
  /** Something drawn with the pen moved here and turned (about y, then x, then z). */
  at(x: number, y: number, z: number, ry: number, rx: number, rz: number, draw: () => void, k = 1) {
    this.kept.push(this.t);
    const o = this.t;
    const p = [0, 1, 2].map((i) => o[i] * x + o[3 + i] * y + o[6 + i] * z + o[9 + i]);
    const [cy, sy, cx, sx, cz, sz] = [Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx), Math.cos(rz), Math.sin(rz)];
    const r = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx].map((v) => v * k);
    this.t = [...[0, 1, 2].flatMap((c) => [0, 1, 2].map((i) => o[i] * r[c * 3] + o[3 + i] * r[c * 3 + 1] + o[6 + i] * r[c * 3 + 2])), ...p];
    draw();
    this.t = this.kept.pop()!;
  }
  private put(list: "boxes" | "studs", i: number, x: number, y: number, z: number, w: number, h: number, d: number, c: V3, kind: number) {
    if ((i + 1) * FLOATS > this[list].length) {
      const more = new Float32Array(this[list].length * 2);
      more.set(this[list]);
      this[list] = more;
    }
    const [t, a, o] = [this.t, this[list], i * FLOATS];
    for (let k = 0; k < 3; k++) {
      const s = [w, h, d][k];
      // (a row for each direction, with one part of the place at its end)
      for (let j = 0; j < 3; j++) a[o + k * 4 + j] = t[k * 3 + j] * s;
      a[o + k * 4 + 3] = t[k] * x + t[3 + k] * y + t[6 + k] * z + t[9 + k];
    }
    a.set([c[0], c[1], c[2], kind, w, h, d, list === "studs" ? 1 : 0], o + 12);
  }
  /** From its left, lower, back corner. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: V3, kind = PLAIN) {
    this.put("boxes", this.n++, x, y, z, w, h, d, c, kind);
  }
  /** About its middle. */
  mid(x: number, y: number, z: number, w: number, h: number, d: number, c: V3, kind = PLAIN) {
    this.box(x - w / 2, y - h / 2, z - d / 2, w, h, d, c, kind);
  }
  /** Standing on y, its middle at x and z. */
  stud(x: number, y: number, z: number, r: number, h: number, c: V3, kind = PLAIN) {
    this.put("studs", this.m++, x, y, z, r, h, r, c, kind);
  }
}

export interface Shot {
  /** The page and the part of it the scene is framed in, in its own pixels. */
  W: number;
  H: number;
  rect: [x: number, y: number, w: number, h: number];
  yaw: number;
  pitch: number;
  /** 0: the whole scene; towards 1 the camera flies in. */
  near: number;
  to: V3;
  night: number;
}

const SIZE = 1536;
/** What has to be in the picture. */
const HOLD: V3[] = [[-13, -2.6, 9], [13, -2.6, 9], [13, -2.6, -8], [-13, 0, -8], [-7.6, 28.4, -4.2], [6, 27, -1]];

export class Toy {
  private gl: WebGL2RenderingContext;
  private main: WebGLProgram;
  private depth: WebGLProgram;
  private fb: WebGLFramebuffer;
  private map: WebGLTexture;
  private vao: { array: WebGLVertexArrayObject; buffer: WebGLBuffer; n: number }[] = [];
  private set = new Map<string, WebGLUniformLocation | null>();

  constructor(readonly canvas: HTMLCanvasElement | OffscreenCanvas) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "low-power" }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    const make = (fs: string) => {
      const p = gl.createProgram()!;
      for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(k)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      return p;
    };
    this.main = make(FS);
    this.depth = make(DEPTH);
    if (!gl.getProgramParameter(this.main, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.main) ?? "link");
    this.map = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.map);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SIZE, SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.map, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    for (const shape of [cube(), prism()]) {
      const array = gl.createVertexArray()!;
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, shape, gl.STATIC_DRAW);
      for (const i of [0, 1]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
      }
      const buffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (let i = 0; i < 5; i++) {
        gl.enableVertexAttribArray(2 + i);
        gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
        gl.vertexAttribDivisor(2 + i, 1);
      }
      this.vao.push({ array, buffer, n: shape.length / 6 });
    }
  }
  private u(name: string) {
    if (!this.set.has(name)) this.set.set(name, this.gl.getUniformLocation(this.main, name));
    return this.set.get(name)!;
  }

  draw(pile: Pile, shot: Shot) {
    const { gl, canvas } = this;
    const { night, rect } = shot;
    // The camera.
    const far = 96 - 58 * shot.near;
    const [cp, sp] = [Math.cos(shot.pitch), Math.sin(shot.pitch)];
    const eye: V3 = [shot.to[0] + far * Math.sin(shot.yaw) * cp, shot.to[1] + far * sp, shot.to[2] + far * Math.cos(shot.yaw) * cp];
    const V = look(eye, shot.to);
    // How large, so that everything that matters is in its part of the page. (Measured from the far place, so flying in is flying in.)
    const full: V3 = [shot.to[0] + 96 * Math.sin(0.62) * Math.cos(0.4), shot.to[1] + 96 * Math.sin(0.4), shot.to[2] + 96 * Math.cos(0.62) * Math.cos(0.4)];
    const F = look(full, shot.to);
    let [x0, x1, y0, y1] = [9, -9, 9, -9];
    for (const [x, y, z] of HOLD) {
      const p = [0, 1, 2].map((i) => F[i] * x + F[4 + i] * y + F[8 + i] * z + F[12 + i]);
      [x0, x1, y0, y1] = [Math.min(x0, -p[0] / p[2]), Math.max(x1, -p[0] / p[2]), Math.min(y0, -p[1] / p[2]), Math.max(y1, -p[1] / p[2])];
    }
    const f = Math.min(rect[2] / (x1 - x0), rect[3] / (y1 - y0));
    const cx = rect[0] + rect[2] / 2 - ((x0 + x1) / 2) * f;
    const cy = rect[1] + rect[3] / 2 + ((y0 + y1) / 2) * f;
    const [n, z] = [4, 260];
    const P = new Float32Array([(2 * f) / shot.W, 0, 0, 0, 0, (2 * f) / shot.H, 0, 0, 1 - (2 * cx) / shot.W, (2 * cy) / shot.H - 1, -(z + n) / (z - n), -1, 0, 0, (-2 * z * n) / (z - n), 0]);
    // The sun, from the left and in front.
    const s = unit([-0.5, 0.86, 0.6]);
    const L = look([s[0] * 60, 9 + s[1] * 60, s[2] * 60], [0, 9, 0]);
    const R = 23;
    const S = mul(new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / 50, 0, 0, 0, -60 / 50, 1]), L);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.vao[0].buffer);
    gl.bufferData(gl.ARRAY_BUFFER, pile.boxes, gl.DYNAMIC_DRAW, 0, pile.n * FLOATS);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vao[1].buffer);
    gl.bufferData(gl.ARRAY_BUFFER, pile.studs, gl.DYNAMIC_DRAW, 0, pile.m * FLOATS);
    const all = () => {
      for (const [i, count] of [pile.n, pile.m].entries()) {
        gl.bindVertexArray(this.vao[i].array);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, this.vao[i].n, count);
      }
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.viewport(0, 0, SIZE, SIZE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.depth, "view"), false, S);
    all();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.main);
    gl.bindTexture(gl.TEXTURE_2D, this.map);
    gl.uniformMatrix4fv(this.u("view"), false, mul(P, V));
    gl.uniformMatrix4fv(this.u("sun"), false, S);
    const mix = (a: V3, b: V3) => a.map((v, i) => v + (b[i] - v) * night) as V3;
    gl.uniform3fv(this.u("toSun"), s);
    gl.uniform3fv(this.u("sunCol"), mix([1.02, 0.94, 0.8], [0.2, 0.26, 0.46]));
    gl.uniform3fv(this.u("skyCol"), mix([0.48, 0.56, 0.68], [0.13, 0.17, 0.36]));
    gl.uniform3fv(this.u("lowCol"), mix([0.3, 0.29, 0.27], [0.06, 0.07, 0.17]));
    gl.uniform3fv(this.u("lamp"), [-10.6, 5.4, 8.6]);
    gl.uniform3fv(this.u("lampCol"), [1.9, 1.25, 0.6]);
    gl.uniform1f(this.u("night"), night);
    gl.uniform4fv(this.u("foot"), [0, 0, 4.4, 3.4]);
    gl.uniform1f(this.u("px"), 2.6 / SIZE);
    all();
  }
  dispose() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

function cube(): Float32Array {
  const out: number[] = [];
  for (let a = 0; a < 3; a++)
    for (const s of [0, 1]) {
      const [b, c] = s ? [(a + 1) % 3, (a + 2) % 3] : [(a + 2) % 3, (a + 1) % 3];
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        const p = [0, 0, 0];
        const n = [0, 0, 0];
        p[a] = s;
        p[b] = u;
        p[c] = v;
        n[a] = s ? 1 : -1;
        out.push(...p, ...n);
      }
    }
  return new Float32Array(out);
}
/** A round stud, 14 sides, standing on 0. */
function prism(): Float32Array {
  const out: number[] = [];
  const N = 14;
  for (let i = 0; i < N; i++) {
    const [a, b] = [(i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2];
    const [x, z, X, Z] = [Math.cos(a), -Math.sin(a), Math.cos(b), -Math.sin(b)];
    for (const [px, py, pz] of [[x, 0, z], [X, 0, Z], [X, 1, Z], [x, 0, z], [X, 1, Z], [x, 1, z]]) out.push(px, py, pz, px, 0, pz);
    out.push(0, 1, 0, 0, 1, 0, x, 1, z, 0, 1, 0, X, 1, Z, 0, 1, 0);
  }
  return new Float32Array(out);
}
