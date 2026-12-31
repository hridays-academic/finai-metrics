import { describe, expect, it } from "vitest";
import { ROAD, townPlan } from "../plan";
import { size } from "../plan.test";
import { downs, Village } from "./village";

// Phase 46: the green village's own country (it has no models of its own, so places.test.ts doesn't see it).
describe("the green village", () => {
  it("keeps your plot and the road clear, and has no more trees than can be drawn", () => {
    for (let t = 0; t < 9; t++) for (const lean of [false, true]) {
      const p = townPlan(size(t, lean), Village);
      const [x0, z0, x1, z1] = p.plot;
      // (What a group of copies holds of one kind: land.ts.)
      for (const k of new Set(p.green.map((g) => g.kind))) expect(p.green.filter((g) => g.kind === k).length, `${k}, size ${t}`).toBeLessThanOrEqual(1700);
      expect(p.build.filter((b) => b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1)).toEqual([]);
      expect([...p.green, ...p.things].filter((g) => g.kind !== "garland" && g.z > p.road[0] && g.z < p.road[0] + ROAD).map((g) => g.kind), `size ${t}`).toEqual([]);
      expect(p.green.filter((g) => ![g.x, g.z, g.y ?? 0].every(Number.isFinite))).toEqual([]);
    }
  });
  it("closes the view all along the back", () => {
    const far = townPlan(size(5), Village).green.filter((g) => g.z < -900).map((g) => g.x).sort((a, b) => a - b);
    expect(far[0]).toBeLessThan(-1000);
    expect(far[far.length - 1]).toBeGreaterThan(1000);
    expect(Math.max(...far.slice(1).map((x, i) => x - far[i]))).toBeLessThan(45);
  });
  it("lays its downs under the fields where they meet", () => {
    const g = downs(size(3)).getAttribute("position");
    for (let i = 0; i < g.count; i++) if (g.getZ(i) > -453) expect(g.getY(i)).toBeLessThanOrEqual(0.001);
  });
});
