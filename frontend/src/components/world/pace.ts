// Phase 32: how finely the world is drawn on this device, and when that may
// change. Everyone starts as high as their device could manage. A step down
// comes only after a long slow spell, one small step at a time, and it must
// help: if the pictures come no faster, the screen itself is being held back
// (low power mode, a busy computer), so the step is taken back. When the
// slow spell is over it climbs up again.
import type { Quality } from "../../lib/graphics";

export interface Step {
  quality: Quality;
  /** Canvas pixels for each pixel of the page. */
  density: number;
}

export interface Device {
  small: boolean; // a phone
  dpr: number;
  strong: boolean; // never leaves High
  bare: boolean; // no graphics card at all
}

/** Finest first. A strong device's list ends while it is still High. */
export function steps(d: Device): Step[] {
  if (d.bare) return [0.5, 0.42, 0.36].map((k) => ({ quality: "low" as const, density: d.small ? k * 1.6 : k }));
  const top = Math.min(d.dpr, d.small ? 2 : 1.5);
  const high = (d.small ? [top, 1.75, 1.5] : [top, 1.25, 1]).filter((k, i) => i === 0 || k < top - 0.05);
  const out: Step[] = high.map((density) => ({ quality: "high" as const, density }));
  if (d.strong) return out;
  const m = Math.min(top, d.small ? 1.5 : 1);
  return [...out, { quality: "medium", density: m }, { quality: "medium", density: m * 0.85 }, { quality: "low", density: m }, { quality: "low", density: m * 0.8 }];
}

const LOOK = 40; // pictures in one look
const TIRED = 6; // slow looks in a row before a step down (4 to 8 seconds)
const FRESH = 10; // good looks in a row before a step up (about 7 seconds)

export class Pace {
  at = 0;
  /** How long a picture takes when nothing is wrong: 1000/60, or 1000/30 where the screen is held to that. */
  own = 1000 / 60;
  last = 1000 / 60; // the last look
  why = "none";
  private times: number[] = [];
  private tired = 0;
  private good = 0;
  private need = FRESH;
  private trial: { before: number; from: number; looks: number } | null = null;

  constructor(readonly list: Step[], start = 0) {
    this.at = Math.min(start, list.length - 1);
  }
  get step() {
    return this.list[this.at];
  }

  /** A pause, a hidden page, a new building: what came before says nothing now. */
  forget() {
    this.times = [];
    this.tired = this.good = 0;
  }

  /** One picture was drawn at this time. True: the step has changed. */
  drew(now: number): boolean {
    this.times.push(now);
    if (this.times.length <= LOOK) return false;
    const gaps = this.times.slice(1).map((t, i) => t - this.times[i]).sort((a, b) => a - b);
    this.times = [];
    return this.look(gaps[Math.floor(gaps.length * 0.6)]);
  }

  look(ms: number): boolean {
    this.last = ms;
    if (this.trial) {
      // Did the step down help? Two looks to settle, the third decides.
      if (++this.trial.looks < 3) return false;
      const { before, from } = this.trial;
      this.trial = null;
      this.tired = this.good = 0;
      if (ms > before * 0.9) {
        // No: it isn't the drawing that is slow. This is simply how fast pictures come here.
        this.own = Math.max(1000 / 60, ms);
        this.at = from;
        this.why = `taken back, the screen gives ${Math.round(1000 / ms)} a second`;
        return true;
      }
      return false;
    }
    if (ms < this.own * 0.8) this.own = Math.max(1000 / 60, ms);
    if (ms > Math.max(20, this.own * 1.2)) {
      this.good = 0;
      if (++this.tired < TIRED || this.at >= this.list.length - 1) return false;
      this.trial = { before: ms, from: this.at, looks: 0 };
      this.at++;
      this.tired = 0;
      this.need = Math.min(120, this.need * 1.6);
      this.why = `down a step at ${Math.round(1000 / ms)} a second`;
      return true;
    }
    this.tired = 0;
    if (this.at > 0 && ++this.good >= this.need) {
      this.good = 0;
      this.at--;
      this.why = "up a step again";
      return true;
    }
    return false;
  }

  /** Slow even on the last step, for a long time. */
  get spent() {
    return this.at === this.list.length - 1 && this.tired > TIRED * 3 && this.last > 200;
  }
}
