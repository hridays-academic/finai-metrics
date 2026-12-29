import { describe, expect, it } from "vitest";
import { GROWN, about, apart, comes, goes, reach, when, type Rect } from "./wave";

const PLOT: Rect = [-20, -14, 20, 18];

describe("the town grows", () => {
  it("measures from the plot's edge, below zero inside it", () => {
    expect(apart(PLOT, 0, 0)).toBeLessThan(0);
    expect(apart(PLOT, 23, 22)).toBeCloseTo(5);
    expect(apart(PLOT, 30, 0)).toBe(10);
  });
  it("rolls outwards, never back, and `when` says when", () => {
    let was = -1e9;
    for (let t = -1; t < GROWN; t += 0.05) {
      const r = reach(t, PLOT);
      expect(r).toBeGreaterThanOrEqual(was);
      was = r;
    }
    for (const d of [1, 20, 90, 300]) expect(reach(when(d), PLOT)).toBeCloseTo(d, 3);
    expect(reach(-0.001, PLOT)).toBeLessThan(0);
  });
  it("takes an old thing away before the ground under it changes, and brings a new one after", () => {
    for (const d of [2, 15, 60, 200]) {
      expect(goes(d, 3, 0.5)[1]).toBeLessThanOrEqual(Math.max(0.3, when(d)));
      expect(comes(d, 12, 0.5)[0]).toBeGreaterThanOrEqual(when(d));
      expect(comes(d, 90, 1)[1]).toBeLessThan(GROWN);
    }
    expect(goes(-4, 1, 0.9)[1]).toBeLessThan(0);
    expect(comes(-4, 3, 0)[0]).toBeGreaterThan(0);
  });
  it("cars and people are away in between, and back at the end", () => {
    expect(about(-1)).toBe(1);
    expect(about(0)).toBe(0);
    expect(about(GROWN)).toBe(1);
  });
});
