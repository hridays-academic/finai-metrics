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
    // Round 5: a gentle squash (it was 0.84).
    expect(landing.sy).toBeLessThan(0.95);
    expect(landing.sy).toBeGreaterThan(0.9);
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

import {
  BALL_SLOWNESS, floatArc, storyScroll, GLIDE_STIFFNESS, GuideTimeline, MIN_NOTCH_PX, pageScroll, PAGE_SCROLL_MAX_PX, riseAt, SCROLL_PER_PAGE, SNAP_ZONE, STORY_LENGTH, storyAirborne, storyStops, storyTime, timelineStops, wheelPixels, wheelStep,
} from "./guideMotion";

describe("round 4: one heavy timeline", () => {
  const stops = timelineStops(10);
  const page = (k: number) => STORY_LENGTH + k; // page k (0-based) at rest

  it("is page 1's four cards, then a stop per page; the distance is one constant", () => {
    expect(SCROLL_PER_PAGE).toBe(0.8);
    expect(STORY_LENGTH).toBe(1.5 * BALL_SLOWNESS);
    expect(BALL_SLOWNESS).toBe(1.5); // round 5, approved 1 Dec ("slower ball, rest is fine")
    expect(storyStops()).toEqual([0, 0.376, 0.676, 1].map((v) => expect.closeTo(v, 9)));
    // Resting on each card, the ball is on the card and round (no bounce, no crouch).
    for (const t of storyStops()) {
      const pose = ballPose(t);
      expect(pose.lift).toBe(0);
      expect(Math.abs(pose.sy - 1)).toBeLessThan(0.005);
    }
    expect(stops).toHaveLength(13);
    expect(stops.slice(3)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(page));
    // Page k rises over exactly one unit; the story is over before page 2 moves.
    expect(riseAt(page(0), 1)).toBe(0);
    expect(riseAt(page(0) + 0.5, 1)).toBe(0.5);
    expect(riseAt(page(1), 1)).toBe(1);
    expect(riseAt(page(1), 2)).toBe(0);
    expect(storyTime(page(0))).toBe(1);
  });

  it("a big flick never moves more than one stop; the next gesture can go one more", () => {
    const tl = new GuideTimeline(stops, page(3));
    tl.begin();
    tl.move(5);
    expect(tl.target).toBe(page(4));
    tl.release();
    expect(tl.target).toBe(page(4));
    tl.begin();
    tl.move(-9);
    expect(tl.target).toBe(page(3));
    // Mid-way, a gesture is held between the two stops either side.
    tl.goTo(page(3) + 0.4);
    tl.begin();
    tl.move(3);
    expect(tl.target).toBe(page(4));
  });

  it("one gesture flows across all of page 1's cards (no pause after a hop), but stops at page 2", () => {
    const tl = new GuideTimeline(stops, 0);
    tl.begin();
    tl.move(STORY_LENGTH * 0.9); // past two cards, in one scroll
    expect(tl.target).toBeCloseTo(STORY_LENGTH * 0.9, 9);
    tl.move(50);
    expect(tl.target).toBe(page(1));
    // Back from page 2, it runs through the cards to the start.
    tl.release();
    tl.begin();
    tl.move(-50);
    expect(tl.target).toBe(0);
    // From partway through the story, still no further than page 2.
    tl.goTo(stops[1]);
    tl.begin();
    tl.move(50);
    expect(tl.target).toBe(page(1));
  });

  it("let go halfway, it rests there; near the next stop, it glides on; never against the way it was going", () => {
    const tl = new GuideTimeline(stops, page(2));
    tl.begin();
    tl.move(0.5);
    expect(tl.release()).toBe(page(2) + 0.5);
    tl.begin();
    tl.move(0.3);
    expect(tl.release()).toBe(page(3));
    tl.begin();
    tl.move(-0.2);
    expect(tl.release()).toBeCloseTo(page(2) + 0.8, 9); // heading back, not near page 3's start: rests
    tl.begin();
    tl.move(-0.6);
    expect(tl.release()).toBe(page(2));
  });

  it("page 1's ball never stops in the air: let go mid-hop, the hop finishes the way it was going", () => {
    const tl = new GuideTimeline(stops, 0);
    tl.begin();
    const L = STORY_LENGTH;
    tl.move(0.03 * L); // still on the first card
    expect(storyAirborne(tl.target)).toBe(false);
    expect(tl.release()).toBeCloseTo(0.03 * L, 9);
    tl.begin();
    tl.move(0.2 * L); // well into the hop
    expect(storyAirborne(tl.target)).toBe(true);
    expect(tl.release()).toBeCloseTo(stops[1], 9);
    tl.begin();
    tl.move(-0.2 * L);
    expect(tl.release()).toBe(0);
  });

  it("keys: arrows go stop to stop, page keys skip the cards; both stop at the ends", () => {
    const tl = new GuideTimeline(stops, 0);
    expect(tl.step(1)).toBeCloseTo(stops[1], 9);
    expect(tl.step(1, true)).toBe(page(0));
    expect(tl.step(1, true)).toBe(page(1));
    expect(tl.step(-1)).toBe(page(0));
    expect(tl.step(-1, true)).toBe(0);
    expect(tl.step(-1)).toBe(0);
    tl.goTo(page(9));
    expect(tl.step(1)).toBe(page(9));
  });

  it("the heavy spring: from rest a glide takes about 1.2 s, with no wobble or overshoot", () => {
    const s = new Spring(0, GLIDE_STIFFNESS);
    let t = 0;
    let max = 0;
    let arrived = 0;
    while (t < 4) {
      s.step(1, 1 / 60);
      t += 1 / 60;
      max = Math.max(max, s.value);
      if (!arrived && s.value > 0.98) arrived = t;
    }
    expect(max).toBeLessThanOrEqual(1);
    expect(arrived).toBeGreaterThan(1.0);
    expect(arrived).toBeLessThan(1.4);
  });

  it("following a scroll that only goes one way, it never passes the target", () => {
    const s = new Spring(0, GLIDE_STIFFNESS);
    let target = 0;
    for (let f = 0; f < 600; f++) {
      if (f < 200 && f % 7 === 0) target += 0.05 + ((f * 37) % 11) / 100; // uneven wheel steps
      s.step(target, 1 / 60);
      expect(s.value).toBeLessThanOrEqual(target + 1e-9);
    }
  });

  it("page 1's ball floats: longer at the top than a plain parabola, and eases onto the card", () => {
    const hang = (f: (u: number) => number) => Array.from({ length: 1001 }, (_, k) => f(k / 1000)).filter((v) => v > 0.9).length / 1001;
    expect(hang(floatArc)).toBeGreaterThan(1.25 * hang((u) => 4 * u * (1 - u)));
    // Its speed down onto the card is far gentler than gravity's.
    const descent = (f: (u: number) => number) => (f(0.98) - f(1)) / 0.02;
    expect(descent(floatArc)).toBeLessThan(0.5 * descent((u) => 4 * u * (1 - u)));
    expect(floatArc(0.5)).toBe(1);
    expect(floatArc(0)).toBe(0);
  });

  it("a speed cap slows the glide but it still arrives, without overshoot", () => {
    const s = new Spring(0, GLIDE_STIFFNESS);
    let t = 0;
    let fastest = 0;
    while (!s.settled(4, 1e-4) && t < 10) {
      const before = s.value;
      s.step(4, 1 / 60, 1.5);
      fastest = Math.max(fastest, (s.value - before) * 60);
      expect(s.value).toBeLessThanOrEqual(4 + 1e-9);
      t += 1 / 60;
    }
    expect(fastest).toBeLessThanOrEqual(1.5 + 1e-9);
    expect(t).toBeGreaterThan(4 / 1.5);
    expect(t).toBeLessThan(6);
  });

  it("scrolling over a card's rest counts for less, so the ball keeps flowing; the mapping runs both ways", () => {
    const [, s1, s2] = storyStops();
    // A rest (on card 1, t 0 to 0.1) takes less of the scroll than its share of story time; a hop more.
    expect(storyScroll(0.1)).toBeLessThan(0.1);
    expect(storyScroll(0.3) - storyScroll(0.1)).toBeGreaterThan(0.2);
    for (const t of [0, 0.05, 0.1, 0.2, s1, 0.5, s2, 0.9, 1]) expect(storyTime(storyScroll(t) * STORY_LENGTH)).toBeCloseTo(t, 9);
    // Continuous and never backwards.
    let prev = 0;
    for (let k = 1; k <= 1000; k++) {
      const t = storyTime((k / 1000) * STORY_LENGTH);
      expect(t).toBeGreaterThanOrEqual(prev);
      expect(t - prev).toBeLessThan(0.003);
      prev = t;
    }
  });

  it("wheel lines and pages become pixels; a Firefox notch counts like a Chrome one", () => {
    expect(wheelPixels(100, 0, 800)).toBe(100);
    expect(wheelPixels(3, 1, 800)).toBeCloseTo(100, 9);
    expect(wheelPixels(1, 2, 800)).toBe(800);
  });

  // 6 Dec (Hriday: 20 wheel notches barely moved page 1 of 10).
  it("one page change is about 6 to 7 wheel notches or a normal swipe, on any screen", () => {
    expect(pageScroll(836)).toBeCloseTo(668.8, 6); // 1440 x 900: 6.7 notches of 100 px
    expect(pageScroll(1400)).toBe(PAGE_SCROLL_MAX_PX); // a big monitor: still under 7 notches
    expect(pageScroll(560)).toBeCloseTo(448, 6); // a 375 px phone: a short swipe of the finger
    const notch = 100 / pageScroll(836);
    // From page 2 at rest: 5 notches glide on to page 3, 3 notches rest part way.
    const from = (n: number) => {
      const tl = new GuideTimeline(stops, page(1));
      tl.begin();
      for (let i = 0; i < n; i++) tl.move(notch);
      return tl.release();
    };
    expect(5 * notch).toBeGreaterThanOrEqual(1 - SNAP_ZONE);
    expect(from(5)).toBeCloseTo(page(2), 9);
    expect(from(7)).toBeCloseTo(page(2), 9);
    expect(from(3)).toBeCloseTo(page(1) + 3 * notch, 9);
    // A huge flick still turns one page, never two.
    expect(from(40)).toBeCloseTo(page(2), 9);
  });

  it("page 1: one notch leaves the ball on its first card, two send it across; the story is about 15 notches, not 90", () => {
    const notchX = 100 / pageScroll(836);
    expect(storyAirborne(notchX)).toBe(false);
    expect(storyAirborne(2 * notchX)).toBe(true);
    const notches = (STORY_LENGTH * pageScroll(836)) / 100;
    expect(notches).toBeGreaterThan(12);
    expect(notches).toBeLessThan(18);
  });

  it("a lone small wheel event counts as a notch; a trackpad's stream is left alone", () => {
    expect(wheelStep(4, 400)).toBe(MIN_NOTCH_PX);
    expect(wheelStep(-6, 400)).toBe(-MIN_NOTCH_PX);
    expect(wheelStep(4, 16)).toBe(4);
    expect(wheelStep(100, 400)).toBe(100);
    expect(wheelStep(0, 400)).toBe(0);
  });
});
