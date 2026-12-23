import { MeshBasicMaterial, type DataTexture } from "three";
import { describe, expect, it } from "vitest";
import raw from "../../../public/models/folk.json";
import { Folk, rolled, type FolkInfo } from "./folk";
import type { Lux } from "./lux";

const info = raw as unknown as FolkInfo;
const lux = { material: () => new MeshBasicMaterial() } as unknown as Lux;
const make = () => new Folk([null, null, null], info, lux, 32);

/** Where a bone's own joint is, read back from what the graphics card is given. */
function joint(f: Folk, row: number, name: string) {
  const i = info.bones.findIndex(([n]) => n === name);
  const [x, y, z] = info.bones[i][1];
  const d = (f.bones.value as DataTexture).image.data as unknown as Float32Array;
  const at = (row * info.bones.length * 3 + i * 3) * 4;
  return [0, 4, 8].map((o) => d[at + o] * x + d[at + o + 1] * y + d[at + o + 2] * z + d[at + o + 3]);
}

describe("the town's people", () => {
  it("has eighteen of them", () => expect(info.looks.length).toBe(18));

  it("keeps a planted foot exactly where it landed", () => {
    const f = make();
    f.set(Array.from({ length: 18 }, (_, look) => ({ look, path: [[0, 0, 0], [30, 0, 0], [30, 0, 12], [0, 0, 12]] as [number, number, number][], start: look / 18, speed: 1.6 })));
    const was = f.people.map((o) => o.feet.map((q) => ({ ...q })));
    let steps = 0;
    let worst = 0;
    let gap = 0;
    for (let n = 1; n < 1200; n++) {
      f.tick(n / 60, 1 / 60, null, true);
      f.people.forEach((o, i) =>
        o.feet.forEach((q, k) => {
          const w = was[i][k];
          if (!q.up && !w.up) worst = Math.max(worst, Math.hypot(q.x - w.x, q.z - w.z));
          if (q.up && !w.up) steps++;
          // The leg really reaches it.
          const a = joint(f, i, k ? "foot_r" : "foot_l");
          const r = rolled(q.toe)[0] * o.h;
          if (!q.up) gap = Math.max(gap, Math.hypot(a[0] - q.x - Math.sin(q.turn) * r, a[2] - q.z - Math.cos(q.turn) * r));
          was[i][k] = { ...q };
        })
      );
    }
    expect(steps).toBeGreaterThan(300);
    expect(worst).toBe(0);
    expect(gap).toBeLessThan(0.06);
  });

  it("never sends the graphics card anything but numbers, whatever they are doing", () => {
    const f = make();
    f.set([{ at: [0, 0, 0], wave: true }, { at: [2, 0, 0], cheer: 1, jump: 1 }, { at: [4, 0, 0], sit: 0.92 }, { at: [6, 0, 0] }, { path: [[0, 0, 5], [9, 0, 5]] }]);
    for (let n = 0; n < 400; n++) {
      f.joy = n > 200 && n < 300 ? 1 : 0;
      f.tick(n / 30, 1 / 30, null, true);
      const d = (f.bones.value as DataTexture).image.data as unknown as Float32Array;
      expect(d.every(Number.isFinite)).toBe(true);
    }
  });

  it("starts everyone at a different point in their step", () => {
    const f = make();
    f.set(Array.from({ length: 24 }, () => ({ path: [[0, 0, 0], [30, 0, 0]] as [number, number, number][] })));
    expect(new Set(f.people.map((o) => o.seed.toFixed(3))).size).toBe(24);
  });
});
