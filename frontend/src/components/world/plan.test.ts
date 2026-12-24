import { describe, expect, it } from "vitest";
import { ROAD, townPlan, type TownSize } from "./plan";

export const FEET: [number, number, number, number, number][] = [[-7, -4, 7, 4, 11], [-8, -5, 8, 5, 12], [-9, -6, 9, 5, 14], [-11, -7, 11, 6, 17], [-14, -9, 14, 8, 21], [-10, -10, 10, 8, 22], [-22, -26, 22, 10, 38], [-14, -14, 14, 12, 36], [-26, -20, 26, 10, 44]];
const HIGH = [7.8, 11, 15.4, 21.1, 22.6, 54.4, 32, 97, 97];
export const size = (type: number, lean = false): TownSize => {
  const [x0, z0, x1, z1, radius] = FEET[type];
  return { type, foot: [x0, z0, x1, z1], door: { x: 0, z: z1 + 1 }, radius, height: HIGH[type], dist: Math.max(radius * 3.1, HIGH[type] * 2.5), lean };
};

describe("the town's plan", () => {
  it("is the same every time", () => {
    expect(townPlan(size(5))).toEqual(townPlan(size(5)));
  });

  it("grows with the company", () => {
    const n = FEET.map((_, t) => townPlan(size(t)).build.length);
    expect(n[0]).toBeGreaterThan(3);
    expect(n[5]).toBeGreaterThan(n[0]);
    expect(n[8]).toBeGreaterThan(n[5]);
    expect(n[8]).toBeLessThan(700);
  });

  it("never builds on your plot, the main road or the river", () => {
    for (let t = 0; t < 9; t++) {
      const p = townPlan(size(t));
      const [x0, z0, x1, z1] = p.plot;
      for (const b of p.build) {
        expect(b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1, `${t} ${b.kind} on the plot`).toBe(false);
        expect(b.z, `${t} ${b.kind} on the road`).toBeLessThan(p.road[0]);
      }
      for (const g of [...p.green, ...p.things]) expect(g.z > p.road[0] && g.z < p.road[0] + ROAD, `${t} ${g.kind} on the road`).toBe(false);
    }
  });
});
