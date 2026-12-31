import { Matrix4, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { track } from "./moves";
import { BEASTS, walker } from "./walk";

const road = track(Array.from({ length: 90 }, (_, i) => [Math.cos((i / 90) * Math.PI * 2) * 50, 0, Math.sin((i / 90) * Math.PI * 2) * 14] as [number, number, number]), true);
const M = new Matrix4();
const V = new Vector3();

describe.each(Object.values(BEASTS))("$kind", (b) => {
  const parts = walker(b, road, 0, 0, 1, 0);
  const shins = parts.filter((p) => p.kind.endsWith("shin"));
  const legs = parts.filter((p) => p.kind.endsWith("leg"));
  const foot = (i: number, t: number) => (shins[i].at(t, M.identity()), V.set(0, -b.lower, 0).applyMatrix4(M).clone());

  test("a foot on the ground stays on its spot", () => {
    for (let i = 0; i < 4; i++) for (let t = 0; t < 90; t += 1 / 60) {
      const [p, q] = [foot(i, t), foot(i, t + 1 / 60)];
      if (p.y < 0.03 && q.y < 0.03) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(0.015);
      expect(p.y).toBeGreaterThan(-0.02);
    }
  });
  test("its knees hold together and nothing jumps", () => {
    for (let i = 0; i < 4; i++) {
      let was: Vector3 | null = null;
      for (let t = 0; t < 50; t += 1 / 60) {
        legs[i].at(t, M.identity());
        const end = V.set(0, -b.upper, 0).applyMatrix4(M).clone();
        shins[i].at(t, M.identity());
        expect(end.distanceTo(V.setFromMatrixPosition(M))).toBeLessThan(0.01);
        if (was) expect(end.distanceTo(was)).toBeLessThan(0.11);
        was = end;
      }
    }
  });
  test("all four feet are down when it stands", () => {
    // (It stands from 34 to 45 seconds of every 45.)
    const t = Array.from({ length: 600 }, (_, k) => k / 10).find((q) => { parts[0].at(q, M.identity()); const a = V.setFromMatrixPosition(M).clone(); parts[0].at(q + 2, M.identity()); return a.distanceTo(V.setFromMatrixPosition(M)) < 1e-6; })!;
    expect(t).toBeDefined();
    for (let i = 0; i < 4; i++) expect(foot(i, t + 0.5).y).toBeLessThan(0.03);
  });
});
