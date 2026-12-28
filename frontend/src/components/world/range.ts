// Mountains far off with a real shape (after phase 38): worked out once (models/peaks.py), fetched with the place, and
// drawn by the ground's own shader (lux.ts, "Rock and snow"). In front of them stand lower shoulders with pine woods.
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, Object3D, ShaderMaterial, Vector4 } from "three";
import { LUX, type Lux } from "./lux";
import { chance } from "./plan";
import type { Crags } from "./places/place";
import { loadModel } from "./real";

/** Haze: only a little on the last range, hardly any on the big peaks, so their rock and snow stay clear. Where it starts, where it ends, how much. */
const AIR = { near: [500, 1900, 0.3], faint: [500, 1700, 0.62] } as const;

const lin = (h: number) => new Color(h).toArray();

/** Every tree in one drawing: skirts of needles (with a cushion of snow on each, where it snows), or two round crowns. trees: x, y, z, size in hundredths. */
function woods(trees: number[], lean: boolean, like: NonNullable<Crags["trees"]>, snowy: boolean): BufferGeometry {
  const M = 5;
  const T = like.round || lean ? 2 : 3;
  const S = snowy || like.round ? 2 : 1;
  const each = T * S * (M + 1);
  const pick = trees.length / 4;
  const some = Array.from({ length: pick }, (_, i) => i).filter((i) => !lean || i % 2 === 0);
  const n = some.length * each;
  const [P, N, U, C, W] = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 2), new Float32Array(n * 4), new Float32Array(n * 4)];
  const ix = new Uint32Array(some.length * T * S * M * 3 * (like.round ? 1.5 : 1));
  const greens = like.colours.map(lin);
  const white = lin(0xf4f8fc);
  let v = 0;
  let f = 0;
  const put = (p: number[], m: number[], c: number[], dark: number, open: number) => {
    const l = Math.hypot(m[0], m[1], m[2]);
    P.set(p, v * 3);
    N.set([m[0] / l, m[1] / l, m[2] / l], v * 3);
    U.set([p[0] / 3200 + 0.5, -p[2] / 1600], v * 2);
    C.set([c[0] * dark, c[1] * dark, c[2] * dark, open], v * 4);
    W.set([33.5 / 64, 0.85, 0, 0], v * 4);
    return v++;
  };
  for (const i of some) {
    const [x, y, z, s] = trees.slice(i * 4, i * 4 + 4);
    const [H, R, turn, dark] = [0.14 * s, 0.036 * s, chance(i, 3) * 6, 0.75 + chance(i, 5) * 0.4];
    const green = greens[i % greens.length];
    if (like.round) {
      // Two crowns, each a ring at its widest, a smaller one above and a top.
      for (let t = 0; t < T; t++) {
        const [cx, cz, r] = [x + (t ? 0.7 : -0.35) * R * Math.cos(turn), z + (t ? 0.7 : -0.35) * R * Math.sin(turn), R * (t ? 0.78 : 1.05)];
        const lo = y + H * (t ? 0.16 : 0.24);
        const at = v;
        for (const [grow, up, open] of [[1, 0, 0.55], [0.72, 0.7, 0.85]])
          for (let q = 0; q < M; q++) {
            const a = (q / M) * 2 * Math.PI + turn + up;
            put([cx + Math.cos(a) * r * grow, lo + r * up, cz + Math.sin(a) * r * grow], [Math.cos(a), up * 1.3 - 0.1, Math.sin(a)], green, dark, open);
          }
        put([cx, lo + r * 1.05, cz], [0, 1, 0], green, dark, 1);
        put([cx, lo - r * 0.55, cz], [0, -1, 0.3], green, dark * 0.6, 0.35);
        for (let q = 0; q < M; q++) {
          const n = (q + 1) % M;
          for (const face of [[n, q, M + q], [n, M + q, M + n], [M + n, M + q, 2 * M]]) ix.set(face.map((w) => at + w), f++ * 3);
        }
      }
      continue;
    }
    for (let t = 0; t < T; t++) {
      const lo = y - 0.4 + H * (0.1 + (0.9 * t) / T);
      const r = R * (1 - t / T) ** 0.85 + 0.1 * R;
      const h = ((H * 0.9) / T) * (t < T - 1 ? 1.7 : 1);
      for (const [grow, lift, c, d, up] of [[1, 0, green, dark, 0.3], [0.72, h * 0.27, white, 1, 1.6]].slice(0, S) as [number, number, number[], number, number][]) {
        const at = v;
        for (let q = 0; q < M; q++) {
          const a = (q / M) * 2 * Math.PI + turn + t * 0.9 + lift * 0.2;
          put([x + Math.cos(a) * r * grow, lo + lift, z + Math.sin(a) * r * grow], [Math.cos(a), up, Math.sin(a)], c, d, 0.62);
        }
        put([x, lo + h * (lift ? 1.03 : 1), z], [0, 1, 0.3], c, d, 0.95);
        for (let q = 0; q < M; q++) ix.set([at + ((q + 1) % M), at + q, at + M], f++ * 3);
      }
    }
  }
  const g = new BufferGeometry();
  for (const [name, a, k] of [["position", P, 3], ["normal", N, 3], ["uv", U, 2], ["color", C, 4], ["_mat", W, 4]] as const) g.setAttribute(name, new BufferAttribute(a, k));
  g.setIndex(new BufferAttribute(ix, 1));
  return g;
}

/** The colours of a place's rock, given to the ground's shader. */
export function wearCrags(k: Crags) {
  [LUX.uCragA, LUX.uCragB, LUX.uCragC, LUX.uCragD].forEach((u, i) => u.value.fromArray(lin([...k.rock, ...k.cover][i])));
  LUX.uCragBy.value.set(k.holds ?? 0, k.snow ? 1 : 0, k.beds ?? 0, k.line ?? 0);
}

export class Range {
  readonly root = new Group();
  private airs: { at: Vector4; k: (typeof AIR)[keyof typeof AIR] }[] = [];
  constructor(lux: Lux, from: Object3D, trees: number[], lean: boolean, private like: Crags) {
    const land = lux.material("solid", null, { ground: true }) as ShaderMaterial;
    const wood = lux.material("solid", null) as ShaderMaterial;
    const clear = (m: ShaderMaterial, k: (typeof AIR)[keyof typeof AIR]) => {
      const at = new Vector4();
      this.airs.push({ at, k });
      return lux.inAir(m, { uHaze: LUX.uHaze, uHazeAt: { value: at } });
    };
    const near = clear(land, AIR.near);
    const faint = clear(land, AIR.faint);
    from.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.material = /faint/.test(o.name) ? faint : near;
      o.castShadow = o.receiveShadow = false;
    });
    this.root.add(from);
    if (like.trees && trees.length) this.root.add(new Mesh(woods(trees, lean, like.trees, !!like.snow), clear(wood, AIR.near)));
    this.root.traverse((o) => {
      o.frustumCulled = false;
      o.updateMatrixWorld(true);
      o.matrixAutoUpdate = false;
    });
  }
  /** Before each picture: the same air as everywhere else, only thinner. */
  see() {
    wearCrags(this.like);
    const h = LUX.uHazeAt.value;
    for (const { at, k } of this.airs) at.set(k[0], k[1], h.z * k[2], h.w * 0.25);
  }
}

/** Everything beyond a place's last slope, or nothing if it can't be fetched. */
export async function fetchRange(lux: Lux, base: string, lean: boolean, like: Crags | null): Promise<Range | null> {
  if (!like) return null;
  try {
    const [m, trees] = await Promise.all([loadModel(`${base}-far${lean ? 2 : 1}.glb`, lux), fetch(`${base}-far.json`).then((r) => r.json())]);
    return new Range(lux, m.root, trees, lean, like);
  } catch {
    return null;
  }
}
