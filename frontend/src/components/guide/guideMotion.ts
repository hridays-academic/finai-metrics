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
