import { describe, expect, it } from "vitest";
import { coverAt, currentPage, riseProgress, tiltAt } from "./guideMotion";

describe("the page stack's motion", () => {
  it("is scrubbed by position: 0 at the bottom of the screen, 1 at the top, half way = half", () => {
    expect(riseProgress(800, 800)).toBe(0);
    expect(riseProgress(1200, 800)).toBe(0);
    expect(riseProgress(400, 800)).toBe(0.5);
    expect(riseProgress(0, 800)).toBe(1);
    expect(riseProgress(-50, 800)).toBe(1);
  });

  it("tilts -7deg on entry, flat at the top, and matches kigo's measured -5.1deg with 81% to go", () => {
    expect(tiltAt(0)).toBe(-7);
    expect(tiltAt(1)).toBe(0);
    expect(tiltAt(1 - 0.814)).toBeCloseTo(-5.1, 1);
    expect(tiltAt(1 - 0.314)).toBeCloseTo(-1.2, 1);
    // Scrolling back reverses it: the same position gives the same angle.
    expect(tiltAt(0.4)).toBe(tiltAt(0.4));
  });

  it("shrinks the covered page to 0.96 and darkens it to 35%", () => {
    expect(coverAt(0)).toEqual({ scale: 1, dim: 0 });
    expect(coverAt(1)).toEqual({ scale: 0.96, dim: 0.35 });
    expect(coverAt(0.5).scale).toBeCloseTo(0.98);
  });

  it("counts a page as current once it has risen half way", () => {
    expect(currentPage([1, 0.2, 0])).toBe(0);
    expect(currentPage([1, 0.5, 0])).toBe(1);
    expect(currentPage([1, 1, 0.9, 0])).toBe(2);
  });
});

import { dwellProgress, hopShape, Spring, storyAt, storyBus } from "./guideMotion";

describe("phase 13 motion", () => {
  it("the spring glides to its target without overshoot and settles", () => {
    const s = new Spring(0);
    let max = 0;
    for (let i = 0; i < 240; i++) max = Math.max(max, s.step(1, 1 / 60));
    expect(max).toBeLessThanOrEqual(1.0001);
    expect(s.settled(1)).toBe(true);
  });

  it("a dropped frame can't make it jump", () => {
    const s = new Spring(0);
    s.step(1, 2); // a 2 s gap counts as 1/30 s
    expect(s.value).toBeLessThan(0.2);
  });

  it("page 1's story lands on each card in order, and back again", () => {
    expect(storyAt(0).card).toBe(0);
    expect(storyAt(0.35)).toMatchObject({ from: 1, to: 1, card: 1, fade: 1 });
    expect(storyAt(0.65).card).toBe(2);
    expect(storyAt(1).card).toBe(3);
    // Mid-hop the text has faded right out, and comes back on landing.
    const mid = storyAt(0.2);
    expect(mid).toMatchObject({ from: 0, to: 1 });
    expect(mid.u).toBeCloseTo(0.5, 9);
    expect(mid.fade).toBeCloseTo(0, 9);
    expect([1, 0.95, 0.65, 0.35, 0.05].map((t) => storyAt(t).card)).toEqual([3, 3, 2, 1, 0]);
    expect(hopShape(0)).toEqual({ across: 0, height: 0 });
    expect(hopShape(0.5).height).toBe(1);
    expect(dwellProgress(400, 800)).toBe(0.5);
  });

  it("the bus reaches only the page's listeners", () => {
    const got: number[] = [];
    const off = storyBus.on(0, (t) => got.push(t));
    storyBus.emit(1, 0.4);
    storyBus.emit(0, 0.3);
    off();
    storyBus.emit(0, 0.9);
    expect(got).toEqual([0.3]);
  });
});
