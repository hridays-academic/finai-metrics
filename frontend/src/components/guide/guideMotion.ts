// The guide's page stack (2026-11-19, Hriday; motion copied from the
// services pages of kigo.studio, measured in Playwright: the incoming page
// is tilted about -7deg as it enters, eases to 0 as its top reaches the top,
// pivoting at its horizontal centre, 90% of the way down). Pure, so it is
// tested. Everything is scrubbed by scroll position, never timed.

export const TILT_DEG = -7;
export const COVER_SCALE = 0.96;
export const COVER_DIM = 0.35;

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

// How far a page has risen: 0 while its top is at (or below) the bottom of
// the visible area, 1 once it reaches the top. `top` is where its top would
// be on screen without sticking, measured from the visible area's top.
export function riseProgress(top: number, visibleHeight: number): number {
  return visibleHeight > 0 ? clamp(1 - top / visibleHeight) : 1;
}

// The incoming page's tilt. kigo eases it out (-5.1deg at 81% of the way up
// the screen still to go, -1.2deg at 31%), which fits (1 - p)^1.5.
export function tiltAt(p: number): number {
  const left = 1 - clamp(p);
  return left === 0 ? 0 : TILT_DEG * Math.pow(left, 1.5);
}

// The page underneath, as the next one covers it.
export function coverAt(p: number): { scale: number; dim: number } {
  const c = clamp(p);
  return { scale: 1 - (1 - COVER_SCALE) * c, dim: COVER_DIM * c };
}

// Which page counts as the current one: the last that has risen at least
// halfway. `progress[0]` is the first page, always fully up.
export function currentPage(progress: number[]): number {
  let current = 0;
  progress.forEach((p, i) => {
    if (i > 0 && p >= 0.5) current = i;
  });
  return current;
}

// ---------- Phase 13: spring-smoothed, scroll-linked motion ----------

// A critically damped spring (no overshoot, so no jolt as it settles) that
// follows a target set by the scroll position. `stiffness` sets the pace:
// higher catches up sooner. Steps are capped at 1/30 s so a dropped frame
// can't make it jump.
export class Spring {
  value: number;
  velocity = 0;
  constructor(
    start: number,
    private stiffness = 90,
  ) {
    this.value = start;
  }

  // `maxSpeed` (per second) caps how fast it may travel; it still eases in.
  step(target: number, dt: number, maxSpeed = Infinity): number {
    const t = Math.min(Math.max(dt, 0), 1 / 30);
    const omega = Math.sqrt(this.stiffness);
    const accel = this.stiffness * (target - this.value) - 2 * omega * this.velocity;
    this.velocity = Math.max(-maxSpeed, Math.min(maxSpeed, this.velocity + accel * t));
    this.value += this.velocity * t;
    return this.value;
  }

  settled(target: number, near = 1e-4): boolean {
    return Math.abs(target - this.value) < near && Math.abs(this.velocity) < near * 10;
  }

  jump(to: number): void {
    this.value = to;
    this.velocity = 0;
  }
}

// How far through its pause (the screen of scroll before the next page rises)
// a page is: 0 as the pause starts, 1 as the next page starts rising.
export function dwellProgress(spacerTop: number, visibleHeight: number): number {
  return visibleHeight > 0 ? clamp(1 - spacerTop / visibleHeight) : 1;
}

// Page 1's story: the ball hops card to card as the pause scrolls by. Each
// hop takes HOP of the pause; between hops it rests on a card. Returns the
// cards it is between, how far through the hop (0 resting on `from`), and
// for the text crossfade which card's text shows and how strongly.
export const STORY_CARDS = 4;
const HOP = 0.2;
const REST = (1 - HOP * (STORY_CARDS - 1)) / STORY_CARDS; // rest on each card, equal for all four

export function storyAt(t: number): { from: number; to: number; u: number; card: number; fade: number } {
  const p = clamp(t);
  for (let i = 0; i < STORY_CARDS - 1; i++) {
    const start = REST + i * (REST + HOP);
    if (p < start) return { from: i, to: i, u: 0, card: i, fade: 1 };
    if (p < start + HOP) {
      const u = (p - start) / HOP;
      // Old text fades out over the first half of the hop, new text in over the second.
      return { from: i, to: i + 1, u, card: u < 0.5 ? i : i + 1, fade: Math.abs(u - 0.5) * 2 };
    }
  }
  return { from: STORY_CARDS - 1, to: STORY_CARDS - 1, u: 0, card: STORY_CARDS - 1, fade: 1 };
}

// The hop's shape: eased across, a parabola up and down (height 1 at the top).
export function hopShape(u: number): { across: number; height: number } {
  const c = clamp(u);
  const across = c * c * (3 - 2 * c);
  return { across, height: 4 * c * (1 - c) };
}

// A tiny scroll-to-motion bus: GuidePage publishes page 1's story time from
// the one timeline; page 1's cards listen. `resting` is true once the motion
// has stopped: only then may React re-render (aria state, the spoken line).
// `seek` goes the other way: a tapped card asks the timeline to glide there.
type Listener = (t: number, resting: boolean) => void;
const listeners = new Map<number, Set<Listener>>();
const seekers = new Map<number, (t: number) => void>();
export const storyBus = {
  emit(page: number, t: number, resting = true): void {
    listeners.get(page)?.forEach((f) => f(t, resting));
  },
  on(page: number, f: Listener): () => void {
    if (!listeners.has(page)) listeners.set(page, new Set());
    listeners.get(page)!.add(f);
    return () => listeners.get(page)?.delete(f);
  },
  // Returns false when nothing drives the story (then the object moves itself).
  seek(page: number, t: number): boolean {
    const f = seekers.get(page);
    if (!f) return false;
    f(t);
    return true;
  },
  onSeek(page: number, f: (t: number) => void): () => void {
    seekers.set(page, f);
    return () => {
      if (seekers.get(page) === f) seekers.delete(page);
    };
  },
};

// ---------- A real bounce (phase 13, round 2: "like an actual ball") ----------

// Where the ball is at story time t, as physics would have it. Between cards:
// a gravity arc (constant speed across, a parabola up and down). On landing:
// a squash on impact, then two smaller settling bounces that die away, then
// rest; before taking off again, a short crouch. In flight it stretches along
// its fall and comes a little towards you at the top (depth). Everything is a
// function of t, so scrolling back plays it exactly in reverse.
export interface BallPose {
  x: number; // in cards: 0 = first card's centre, 1 = the second's ...
  lift: number; // 0 on the card, 1 at the top of a full hop
  sx: number; // squash and stretch (area kept about the same)
  sy: number;
  depth: number; // 1 = on the cards; up to about 1.1 at the top of a hop
  contact: { card: number; press: number } | null; // the card it's pressing on, 0 to 1
}

const SETTLE = [0.17, 0.05]; // settling bounces, as a share of a full hop
const LANDING = 0.16; // squash on impact
const impact = (d: number, width: number) => Math.exp(-((d / width) ** 2));

// After a landing (r: 0 at impact, 1 at rest): two settling bounces that die
// away, as a share of the fall's height, and how hard it presses (0 to 1).
function settleAfter(r: number, bounce = 1): { lift: number; press: number } {
  const b1 = 0.42, b2 = 0.68;
  let lift = 0;
  if (r < b1) lift = bounce * SETTLE[0] * 4 * (r / b1) * (1 - r / b1);
  else if (r < b2) lift = bounce * SETTLE[1] * 4 * ((r - b1) / (b2 - b1)) * (1 - (r - b1) / (b2 - b1));
  const press = Math.max(impact(r, 0.06), 0.45 * impact(r - b1, 0.05), 0.15 * impact(r - b2, 0.05));
  return { lift, press };
}

// Page 1's ball only (round 5, Hriday: "slower and floatier"): it hangs
// longer at the top, floats down onto the card, lands softly with a gentle
// squash and smaller settling bounces. Pages 2 to 10 keep dropPose's physics.
const FLOAT_TOP = 3.2; // higher: a flatter top, more time hanging
const FLOAT_LAND = 1.6; // above 1: it eases onto the card instead of dropping in
const SOFT_LANDING = 0.5 * LANDING;
const SOFT_CROUCH = 0.6 * SOFT_LANDING; // squash just before take-off
const SOFT_BOUNCE = 0.7;
export const floatArc = (u: number): number => Math.pow(1 - Math.pow(Math.abs(2 * clamp(u) - 1), FLOAT_TOP), FLOAT_LAND);

export function ballPose(t: number): BallPose {
  const p = clamp(t);
  const flightPose = (from: number, to: number, u: number): BallPose => {
    const lift = floatArc(u);
    const fall = Math.abs(1 - 2 * u); // speed up or down: 1 at take-off and landing, 0 at the top
    const stretch = 0.06 * fall * (1 - impact(u, 0.08)) * (1 - impact(1 - u, 0.08));
    // The crouch releases as it leaves the card; it squashes into the next as it lands.
    const leave = impact(u, 0.05);
    const land = impact(1 - u, 0.05);
    const sy = 1 + stretch - SOFT_CROUCH * leave - SOFT_LANDING * land;
    const contact = land > 0.02 ? { card: to, press: land } : leave > 0.02 ? { card: from, press: 0.6 * leave } : null;
    return { x: from + (to - from) * u, lift, sx: 1 / sy, sy, depth: 1 + 0.1 * lift, contact };
  };
  for (let i = 0; i < STORY_CARDS; i++) {
    const restStart = i === 0 ? 0 : REST + (i - 1) * (REST + HOP) + HOP;
    const restEnd = i === 0 ? REST : restStart + REST;
    if (p <= restEnd || i === STORY_CARDS - 1) {
      // Resting on card i: landing bounces first (not on the first card), a crouch at the end (not on the last).
      const r = clamp((p - restStart) / (restEnd - restStart));
      const landed = i > 0 ? settleAfter(r, SOFT_BOUNCE) : { lift: 0, press: 0 };
      const lift = landed.lift;
      let press = landed.press;
      if (i < STORY_CARDS - 1) press = Math.max(press, 0.6 * clamp((r - 0.8) / 0.2) * (r > 0.8 ? 1 : 0));
      const squash = SOFT_LANDING * press;
      return { x: i, lift, sx: 1 + squash, sy: 1 - squash, depth: 1 + 0.1 * lift, contact: press > 0.02 ? { card: i, press } : null };
    }
    const hopEnd = restEnd + HOP;
    if (p < hopEnd) return flightPose(i, i + 1, (p - restEnd) / HOP);
  }
  return { x: STORY_CARDS - 1, lift: 0, sx: 1, sy: 1, depth: 1, contact: null };
}

// ---------- Pages 2 to 10 (phase 13, round 3: the same motion everywhere) ----------

// Every other ball in the guide moves with page 1's physics: a gravity arc
// from `from` px above its resting place (`arc` sets how high the arc rises;
// the default, from / 4, is a ball let go from still), a squash on impact, the same two settling
// bounces, then rest. t: 0 at the start, 1 at rest. y is px above the resting
// place; sx, sy squash and stretch about the ball's foot.
export const FLIGHT = 0.42; // share of the time in the air before the first impact

export function dropPose(t: number, from: number, arc = Math.max(0, from / 4)): { y: number; sx: number; sy: number } {
  const p = clamp(t);
  if (p >= 1) return { y: 0, sx: 1, sy: 1 };
  // The fall's height (bounces and squash scale with it); a small hop squashes less.
  const top = 1 - from / (4 * (arc || 1e-9));
  const peak = arc > 0 && top > 0 ? Math.max(from, from * (1 - top / 2) + arc * top * (2 - top)) : Math.max(from, 0);
  const hard = Math.min(1, peak / 40);
  if (p < FLIGHT) {
    const u = p / FLIGHT;
    const y = from * (1 - u) + 4 * arc * u * (1 - u);
    // Stretched along the fall as it speeds up; squashed as it meets the ground.
    const speed = Math.abs(-from + 4 * arc * (1 - 2 * u)) / Math.max(1, from + 4 * arc);
    const land = impact(1 - u, 0.06);
    const sy = 1 + 0.1 * hard * speed * (1 - land) - LANDING * hard * land;
    return { y, sx: 1 / sy, sy };
  }
  const { lift, press } = settleAfter((p - FLIGHT) / (1 - FLIGHT));
  const sy = 1 - LANDING * hard * press;
  return { y: lift * peak, sx: 1 / sy, sy };
}

// A page's object as its page arrives (p, the page's smoothed rise): it rides
// in a little behind the page, as if further back, and settles into place
// with a slight overshoot as the page lands. Nothing moves once p is 1.
export const ARRIVE_FROM = 0.4;

export function arriveAt(p: number): { y: number; scale: number; a: number } {
  const a = clamp((p - ARRIVE_FROM) / (1 - ARRIVE_FROM));
  if (a >= 1) return { y: 0, scale: 1, a: 1 };
  // Travel eases in over most of the way; a dip of about 1px past the resting
  // place follows and eases back to it exactly as the page lands.
  const c = clamp(a / 0.85);
  const s = c * c * (3 - 2 * c);
  const dip = Math.sin(Math.PI * clamp((a - 0.5) / 0.5)) ** 2;
  return { y: 30 * (1 - s) - 2 * dip, scale: 0.97 + 0.03 * s, a };
}

// ---------- Phase 13, round 4: one heavy timeline (Hriday: "heavy, slow and smooth") ----------

// How much scrolling one page change takes, the same for a mouse wheel, a
// trackpad and a finger. The one number that sets the guide's weight.
// 6 Dec (Hriday: 20 wheel notches barely moved page 1): it was 1.5 screens
// (about 12 notches) and page 1's ball took 7.5 page changes. Now about 0.8
// of a screen, at most PAGE_SCROLL_MAX_PX: one normal trackpad swipe, or 6 to
// 7 wheel notches (5 glide on), turns a page on any screen. The heavy, smooth
// feel is the spring's (GLIDE_STIFFNESS), which is unchanged.
export const SCROLL_PER_PAGE = 0.8;
export const PAGE_SCROLL_MAX_PX = 680;
export const pageScroll = (pageHeight: number): number => Math.max(1, Math.min(PAGE_SCROLL_MAX_PX, SCROLL_PER_PAGE * pageHeight));
// How slowly page 1's ball crosses the four cards: its whole journey (and the
// text changes, on the same timeline) takes this many times 1.5 page changes
// of scrolling. Back to round 5's 1.5 (6 Dec: Hriday approved round 4 with
// "a slower ball, rest is fine" on 1 Dec; rounds 6 to 10 slowed it to 5, so a
// card change took a dozen notches). About 4 wheel notches per card now.
export const BALL_SLOWNESS = 1.5;
// After scrolling, the ball never travels faster than this many page changes
// a second, so a burst of scrolling can't fling it across every card at once.
// (Keys and taps are not capped.)
export const BALL_MAX_SPEED = 2;
export const STORY_LENGTH = 1.5 * BALL_SLOWNESS;
// The spring all of it goes through: critically damped (no wobble, never past
// its target while the target moves one way) and heavy: from rest, a glide
// settles in about 1.2 s.
export const GLIDE_STIFFNESS = 24;
// A wheel or trackpad gesture ends after this long without input.
export const GESTURE_GAP_MS = 180;
// A flick of the finger carries on for this long at its release speed.
export const FLING_S = 0.35;
// Let go this close to the next stop (heading for it) and it glides there.
// 6 Dec: 0.4 (was 0.25), so 5 notches or a gentle swipe still turn the page.
export const SNAP_ZONE = 0.4;

// Where page 1's ball rests on each card, in story time: after its settling
// bounces have died away (ballPose: by 0.68 of the rest) and before the crouch
// for the next hop (from 0.8), so it never stops in the air or squashed.
const CALM = 0.76;
export function storyStops(): number[] {
  return Array.from({ length: STORY_CARDS }, (_, i) =>
    i === 0 ? 0 : i === STORY_CARDS - 1 ? 1 : REST + (i - 1) * (REST + HOP) + HOP + CALM * REST
  );
}

// The timeline is measured in page changes: page 1's story, then one unit per
// page. Its stops are where everything can come to rest: each card of the
// story, then each page.
export function timelineStops(pages: number): number[] {
  const story = storyStops().map((t) => storyScroll(t) * STORY_LENGTH);
  return [...story, ...Array.from({ length: pages - 1 }, (_, k) => STORY_LENGTH + k + 1)];
}

// Round 11 (Hriday: "more fluid, less choppy"): scrolling over a card's rest
// counts for less than scrolling through a hop, so the ball keeps flowing
// instead of sitting still while the page scrolls. Story time (which the
// ball, the cards and the text all follow) against the share of page 1's
// scroll: piecewise straight, the rests at REST_WEIGHT of a hop's pace.
// 6 Dec: 0.8 (was 0.45, set for the much slower ball). At round 5's pace a
// rest is now about 1.3 wheel notches, so one notch leaves the ball on its
// card and the next sends it across, and a steady scroll still flows.
const REST_WEIGHT = 0.8;
const STORY_SEGMENTS = (() => {
  const segs: { t0: number; t1: number; f0: number; f1: number }[] = [];
  let t = 0;
  let f = 0;
  for (let i = 0; i < STORY_CARDS; i++) {
    for (const [len, w] of i < STORY_CARDS - 1 ? [[REST, REST_WEIGHT], [HOP, 1]] : [[REST, REST_WEIGHT]]) {
      segs.push({ t0: t, t1: t + len, f0: f, f1: f + len * w });
      t += len;
      f += len * w;
    }
  }
  return segs.map((g) => ({ ...g, f0: g.f0 / f, f1: g.f1 / f }));
})();

// The share of page 1's scroll at story time t, and back.
export function storyScroll(t: number): number {
  const c = clamp(t);
  const g = STORY_SEGMENTS.find((q) => c <= q.t1) ?? STORY_SEGMENTS[STORY_SEGMENTS.length - 1];
  return g.f0 + ((c - g.t0) / (g.t1 - g.t0)) * (g.f1 - g.f0);
}

export const storyTime = (x: number): number => {
  const f = clamp(x / STORY_LENGTH);
  if (f <= 0 || f >= 1) return f;
  const g = STORY_SEGMENTS.find((q) => f <= q.f1) ?? STORY_SEGMENTS[STORY_SEGMENTS.length - 1];
  return g.t0 + ((f - g.f0) / (g.f1 - g.f0)) * (g.t1 - g.t0);
};

// How far page k (0-based, k >= 1) has risen at timeline position x.
export const riseAt = (x: number, k: number): number => clamp(x - STORY_LENGTH - (k - 1));

// The ball is in the air (between two cards) at x: it never stops there.
export function storyAirborne(x: number): boolean {
  if (x <= 0 || x >= STORY_LENGTH) return false;
  const s = storyAt(storyTime(x));
  return s.from !== s.to;
}

// Wheel deltas in pixels, whatever unit the device reports. A line is a third
// of a 100 px notch, so a Firefox notch (3 lines) counts like a Chrome one.
export const LINE_PX = 100 / 3;
export function wheelPixels(delta: number, mode: number, page: number): number {
  return mode === 1 ? delta * LINE_PX : mode === 2 ? delta * page : delta;
}

// A lone wheel event (none for WHEEL_ALONE_MS before it) counts at least
// MIN_NOTCH_PX: some mice on a Mac report a slow notch as a few pixels. A
// trackpad's stream comes every frame, so only its first event can be raised.
export const WHEEL_ALONE_MS = 90;
export const MIN_NOTCH_PX = 40;
export function wheelStep(px: number, sinceLastMs: number): number {
  if (!px || sinceLastMs < WHEEL_ALONE_MS || Math.abs(px) >= MIN_NOTCH_PX) return px;
  return Math.sign(px) * MIN_NOTCH_PX;
}

// Where the timeline is heading, from scrolling, keys and taps. A gesture can
// move it at most one stop from where it was heading when the gesture began,
// so a big flick never skips a page. Let go and it rests where it is, unless
// it is near the stop it was heading for (then it glides there) or page 1's
// ball is in the air (then the hop finishes).
export class GuideTimeline {
  target: number;
  private lo: number;
  private hi: number;
  private dir = 0;

  constructor(
    readonly stops: number[],
    start = 0
  ) {
    this.target = this.clamp(start);
    this.lo = this.first;
    this.hi = this.last;
  }

  get first(): number {
    return this.stops[0];
  }

  get last(): number {
    return this.stops[this.stops.length - 1];
  }

  private clamp(x: number): number {
    return Math.min(this.last, Math.max(this.first, x));
  }

  private indexAt(x: number): number {
    return this.stops.findIndex((s) => Math.abs(s - x) < 1e-6);
  }

  // The stops either side of x (the same stop twice when x is on one).
  around(x: number): [number, number] {
    let a = this.first;
    let b = this.last;
    for (const s of this.stops) {
      if (s <= x + 1e-6) a = s;
      if (s >= x - 1e-6) {
        b = s;
        break;
      }
    }
    return [a, b];
  }

  // The limit counts pages, not page 1's cards (round 10, Hriday: it paused
  // after each hop until you stopped and scrolled again): one gesture flows
  // across all of page 1's cards, but never past page 2, and back from
  // page 2 it runs through the cards to the start.
  begin(): void {
    const x = this.target;
    const pages = this.stops.filter((s) => s >= STORY_LENGTH - 1e-6); // page 1 (its story's end), page 2, ...
    const at = pages.findIndex((s) => Math.abs(s - x) < 1e-6);
    let lo: number;
    let hi: number;
    if (x < STORY_LENGTH - 1e-6) {
      lo = this.first;
      hi = pages[1] ?? this.last;
    } else if (at >= 0) {
      lo = pages[at - 1] ?? this.first;
      hi = pages[at + 1] ?? this.last;
    } else {
      lo = [...pages].reverse().find((s) => s < x) ?? this.first;
      hi = pages.find((s) => s > x) ?? this.last;
    }
    this.lo = Math.abs(lo - STORY_LENGTH) < 1e-6 ? this.first : lo;
    this.hi = hi;
    this.dir = 0;
  }

  move(d: number): void {
    if (!d) return;
    this.dir = Math.sign(d);
    this.target = Math.min(this.hi, Math.max(this.lo, this.target + d));
  }

  release(): number {
    const [a, b] = this.around(this.target);
    if (a === b || this.indexAt(this.target) >= 0) return this.target;
    const f = (this.target - a) / (b - a);
    if (storyAirborne(this.target)) this.target = this.dir < 0 || (this.dir === 0 && f < 0.5) ? a : b;
    else if (this.dir > 0 && f >= 1 - SNAP_ZONE) this.target = b;
    else if (this.dir < 0 && f <= SNAP_ZONE) this.target = a;
    return this.target;
  }

  // The next stop beyond where it is heading (keys); `pages` skips the cards.
  step(n: 1 | -1, pages = false): number {
    const ok = (s: number) => !pages || s >= STORY_LENGTH - 1e-6 || s === this.first;
    const next =
      n > 0
        ? this.stops.find((s) => s > this.target + 1e-6 && ok(s))
        : [...this.stops].reverse().find((s) => s < this.target - 1e-6 && ok(s));
    if (next !== undefined) this.target = next;
    this.lo = this.first;
    this.hi = this.last;
    return this.target;
  }

  goTo(x: number): void {
    this.target = this.clamp(x);
    this.lo = this.first;
    this.hi = this.last;
  }
}
