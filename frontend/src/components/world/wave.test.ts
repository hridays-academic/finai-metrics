import { describe, expect, it } from "vitest";
import { pairs } from "./city";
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

describe("what stands in both towns", () => {
  it("a landmark glides, however far; a house only if it is the same one a few steps aside", () => {
    const at = (kind: string, x: number, z: number, tint = 0) => ({ kind, x, z, tint });
    const old = [at("light", 0, -90), at("house", 10, 10), at("house", 60, 10), at("house", 90, 0, 5)];
    const next = [at("light", 12, -110), at("house", 13, 12), at("house", 74, 10), at("house", 91, 0, 6)];
    const both = pairs(old, next);
    expect(both.get(next[0])).toBe(old[0]);
    expect(both.get(next[1])).toBe(old[1]);
    expect(both.get(next[2])).toBeUndefined();
    expect(both.get(next[3])).toBeUndefined(); // (another colour is another house)
  });
});
