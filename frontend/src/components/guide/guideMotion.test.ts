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

import { arriveAt, ballPose, dropPose } from "./guideMotion";

describe("a real bounce (phase 13, round 2)", () => {
  const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;
  it("rests on each card, arcs between them, and plays backwards exactly", () => {
    expect(ballPose(0)).toMatchObject({ x: 0, lift: 0 });
    expect(ballPose(0.2).lift).toBeCloseTo(1, 6); // the top of the first hop
    expect(ballPose(0.2).x).toBeCloseTo(0.5, 6);
    expect(ballPose(0.38).x).toBe(1);
    expect(ballPose(1).x).toBe(3);
    expect(ballPose(0.55)).toEqual(ballPose(0.55)); // a pure function of t: reverse = replay
  });

  it("squashes on impact, settles with smaller bounces, and has no jumps", () => {
    const landing = ballPose(0.3);
    expect(landing.sy).toBeLessThan(0.86);
    expect(landing.contact?.card).toBe(1);
    const settle = Math.max(...[0.31, 0.32, 0.33].map((t) => ballPose(t).lift));
    expect(settle).toBeGreaterThan(0.05);
    expect(settle).toBeLessThan(0.2);
    // Continuous everywhere: no frame-to-frame pop in height or shape.
    let prev = ballPose(0);
    for (let k = 1; k <= 2000; k++) {
      const cur = ballPose(k / 2000);
      expect(Math.abs(cur.lift - prev.lift)).toBeLessThan(0.02);
      expect(Math.abs(cur.sy - prev.sy)).toBeLessThan(0.02);
      expect(Math.abs(cur.x - prev.x)).toBeLessThan(0.02);
      prev = cur;
    }
    expect(near(ballPose(0.2).sy, 1, 0.01)).toBe(true); // round at the top
  });
});

describe("the same motion on pages 2 to 10 (phase 13, round 3)", () => {
  it("drops a ball with gravity, squashes it on impact and settles it, with no jumps", () => {
    expect(dropPose(0, 64).y).toBe(64);
    expect(dropPose(1, 64)).toEqual({ y: 0, sx: 1, sy: 1 });
    // Gravity: a quarter of the way through the fall it has fallen a sixteenth.
    expect(dropPose(0.42 / 4, 64).y).toBeCloseTo(60, 6);
    expect(dropPose(0.42, 64).sy).toBeLessThan(0.86); // the impact
    const bounce = Math.max(...[0.45, 0.5, 0.55].map((t) => dropPose(t, 64).y));
    expect(bounce).toBeGreaterThan(5);
    expect(bounce).toBeLessThan(12);
    let prev = dropPose(0, 64);
    for (let k = 1; k <= 2000; k++) {
      const cur = dropPose(k / 2000, 64);
      expect(Math.abs(cur.y - prev.y)).toBeLessThan(0.6);
      expect(Math.abs(cur.sy - prev.sy)).toBeLessThan(0.02);
      prev = cur;
    }
  });

  it("hops a ball a few pixels up or down with a small arc, squashing less", () => {
    const up = dropPose(0, -4, 10);
    expect(up.y).toBe(-4);
    expect(Math.max(...[0.1, 0.2, 0.3].map((t) => dropPose(t, -4, 10).y))).toBeGreaterThan(4);
    expect(dropPose(0.42, -4, 10).sy).toBeGreaterThan(0.95);
    expect(dropPose(1, 4, 10).y).toBe(0);
  });

  it("settles a page's object into place as the page arrives, and nothing moves once it has", () => {
    expect(arriveAt(0).y).toBeCloseTo(30, 6);
    expect(arriveAt(0.4).a).toBe(0);
    expect(arriveAt(1)).toEqual({ y: 0, scale: 1, a: 1 });
    const ys = Array.from({ length: 101 }, (_, k) => arriveAt(0.4 + (0.6 * k) / 100).y);
    expect(Math.min(...ys)).toBeLessThan(0); // a slight overshoot
    expect(Math.min(...ys)).toBeGreaterThan(-3);
    for (let k = 1; k < ys.length; k++) expect(Math.abs(ys[k] - ys[k - 1])).toBeLessThan(1.5);
    for (let k = 0; k <= 100; k++) expect(arriveAt(k / 100).scale).toBeLessThanOrEqual(1);
  });
});
