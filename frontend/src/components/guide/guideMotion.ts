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

  step(target: number, dt: number): number {
    const t = Math.min(Math.max(dt, 0), 1 / 30);
    const omega = Math.sqrt(this.stiffness);
    const accel = this.stiffness * (target - this.value) - 2 * omega * this.velocity;
    this.velocity += accel * t;
    this.value += this.velocity * t;
    return this.value;
  }

  settled(target: number): boolean {
    return Math.abs(target - this.value) < 1e-4 && Math.abs(this.velocity) < 1e-3;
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

// A tiny scroll-to-motion bus: GuidePage publishes each page's smoothed pause
// progress; a page's object (page 1's cards) listens. Never re-renders React.
type Listener = (t: number) => void;
const listeners = new Map<number, Set<Listener>>();
export const storyBus = {
  emit(page: number, t: number): void {
    listeners.get(page)?.forEach((f) => f(t));
  },
  on(page: number, f: Listener): () => void {
    if (!listeners.has(page)) listeners.set(page, new Set());
    listeners.get(page)!.add(f);
    return () => listeners.get(page)?.delete(f);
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
const CROUCH = 0.6 * LANDING; // squash just before take-off
const impact = (d: number, width: number) => Math.exp(-((d / width) ** 2));

// After a landing (r: 0 at impact, 1 at rest): two settling bounces that die
// away, as a share of the fall's height, and how hard it presses (0 to 1).
function settleAfter(r: number): { lift: number; press: number } {
  const b1 = 0.42, b2 = 0.68;
  let lift = 0;
  if (r < b1) lift = SETTLE[0] * 4 * (r / b1) * (1 - r / b1);
  else if (r < b2) lift = SETTLE[1] * 4 * ((r - b1) / (b2 - b1)) * (1 - (r - b1) / (b2 - b1));
  const press = Math.max(impact(r, 0.06), 0.45 * impact(r - b1, 0.05), 0.15 * impact(r - b2, 0.05));
  return { lift, press };
}

export function ballPose(t: number): BallPose {
  const p = clamp(t);
  const flightPose = (from: number, to: number, u: number): BallPose => {
    const lift = 4 * u * (1 - u);
    const fall = Math.abs(1 - 2 * u); // speed up or down: 1 at take-off and landing, 0 at the top
    const stretch = 0.1 * fall * (1 - impact(u, 0.08)) * (1 - impact(1 - u, 0.08));
    // The crouch releases as it leaves the card; it squashes into the next as it lands.
    const leave = impact(u, 0.05);
    const land = impact(1 - u, 0.05);
    const sy = 1 + stretch - CROUCH * leave - LANDING * land;
    const contact = land > 0.02 ? { card: to, press: land } : leave > 0.02 ? { card: from, press: 0.6 * leave } : null;
    return { x: from + (to - from) * u, lift, sx: 1 / sy, sy, depth: 1 + 0.1 * lift, contact };
  };
  for (let i = 0; i < STORY_CARDS; i++) {
    const restStart = i === 0 ? 0 : REST + (i - 1) * (REST + HOP) + HOP;
    const restEnd = i === 0 ? REST : restStart + REST;
    if (p <= restEnd || i === STORY_CARDS - 1) {
      // Resting on card i: landing bounces first (not on the first card), a crouch at the end (not on the last).
      const r = clamp((p - restStart) / (restEnd - restStart));
      const landed = i > 0 ? settleAfter(r) : { lift: 0, press: 0 };
      const lift = landed.lift;
      let press = landed.press;
      if (i < STORY_CARDS - 1) press = Math.max(press, 0.6 * clamp((r - 0.8) / 0.2) * (r > 0.8 ? 1 : 0));
      const squash = LANDING * press;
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
