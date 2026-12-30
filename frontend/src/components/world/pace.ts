// Phase 35 (after 32's): how finely the world is drawn on this device, and
// when that may change. On High a resting picture always has every pixel of the
// page (rest.ts); the steps say how many a moving one gets, and moving pictures
// gather more from the ones before (steady.ts), so a step is not seen. A step
// down comes after a second or two of late pictures while the camera moves,
// never in the first seconds and never for one slow moment, and it must help:
// if the pictures come no faster, the screen itself is being held back (low
// power mode, a busy computer), so the step is taken back. It climbs again as
// soon as there is time to.
import type { Quality } from "../../lib/graphics";

export interface Step {
  quality: Quality;
  /** Pixels drawn for each one of the page, while the camera moves. */
  density: number;
}

export interface Device {
  small: boolean; // a phone
  dpr: number;
  strong: boolean; // never leaves High
  bare: boolean; // no graphics card at all
  light?: boolean; // a weak phone (isWeak): starts on Medium, with lighter models
}

/** Finest first. A strong device's list ends while it is still High. */
export function steps(d: Device): Step[] {
  if (d.bare) return [0.5, 0.42, 0.36].map((k) => ({ quality: "low" as const, density: d.small ? k * 1.6 : k }));
  if (d.light && !d.strong) {
    const m = Math.min(d.dpr, 1.5);
    return [{ quality: "medium", density: m }, { quality: "medium", density: m * 0.85 }, { quality: "low", density: m }, { quality: "low", density: m * 0.8 }];
  }
  const top = Math.min(d.dpr, d.small ? 2 : 1.5);
  const high = (d.small ? [top, 1.75, 1.5] : [top, 1.35, 1.2, 1]).filter((k, i) => i === 0 || k < top - 0.05);
  const out: Step[] = high.map((density) => ({ quality: "high" as const, density }));
  if (d.strong) return out;
  const m = Math.min(top, d.small ? 1.5 : 1);
  return [...out, { quality: "medium", density: m }, { quality: "medium", density: m * 0.85 }, { quality: "low", density: m }, { quality: "low", density: m * 0.8 }];
}

/**
 * A phone that should get the lighter world (pilot check, 30 Dec): little memory, or a graphics chip of the cheaper kinds.
 * Only ever a phone: a computer keeps everything it had. An iPhone doesn't say which it is, so it is never one of these.
 */
export function isWeak(d: { small: boolean; touch: boolean; memory?: number; chip: string; saves?: boolean }): boolean {
  if (!d.small || !d.touch || /apple/i.test(d.chip)) return false;
  return !!d.saves || (!!d.memory && d.memory <= 4) || /adreno \(tm\) ([2-5]\d\d|6[01]\d)|mali-(t|g3|g5)\d|powervr|videocore/i.test(d.chip);
}

const LOOK = 24; // pictures in one look
const TIRED = 3; // slow looks in a row before moving pictures get fewer pixels (a second or two)
const SPENT = 12; // and before a whole quality is given up (five to ten seconds)
const FRESH = 8; // good looks in a row before a step up (about three seconds)

export class Pace {
  at = 0;
  /** How long a picture takes when nothing is wrong: 1000/60, or 1000/30 where the screen is held to that. */
  own = 1000 / 60;
  last = 1000 / 60; // the last look
  why = "none";
  private times: number[] = [];
  private still: number[] = [];
  private tired = 0;
  private weary = 0;
  private good = 0;
  private need = FRESH;
  private trial: { before: number; from: number; looks: number } | null = null;

  constructor(readonly list: Step[], start = 0) {
    this.at = Math.min(start, list.length - 1);
  }
  get step() {
    return this.list[this.at];
  }
  /** The next step down is only fewer pixels, which nobody sees happen. */
  private get easy() {
    return this.list[this.at + 1]?.quality === this.step.quality;
  }

  /** A pause, a hidden page, a new building: what came before says nothing now. */
  forget() {
    this.times = [];
    this.still = [];
  }

  /** One moving picture was drawn at this time. True: the step has changed. */
  drew(now: number): boolean {
    this.still = [];
    const ms = this.gather(this.times, now);
    return ms ? this.look(ms) : false;
  }
  /** One picture was drawn while the camera rests. It always has the page's own pixels, so only a device that can't keep up at all goes down, a whole quality at once. */
  rested(now: number): boolean {
    this.times = [];
    const ms = this.gather(this.still, now);
    if (!ms || this.step.quality !== "high") return false;
    this.last = ms;
    this.weary = ms > Math.max(26, this.own * 1.3) ? this.weary + 1 : 0;
    const next = this.list.findIndex((s) => s.quality !== this.step.quality && s.quality !== "high");
    if (this.weary < SPENT || next <= this.at) return false;
    this.weary = 0;
    this.at = next;
    this.why = `another quality at ${Math.round(1000 / ms)} a second`;
    return true;
  }
  /** The usual gap between pictures over one look: how many came, not how evenly. One long stop counts once. */
  private gather(times: number[], now: number): number {
    times.push(now);
    if (times.length <= LOOK) return 0;
    const gaps = times.slice(1).map((t, i) => Math.min(t - times[i], 400));
    times.length = 0;
    // (One long stop, a page or a model being made ready, isn't a slow spell.)
    const worst = Math.max(...gaps);
    return (gaps.reduce((a, b) => a + b, 0) - worst) / (gaps.length - 1);
  }

  look(ms: number): boolean {
    this.last = ms;
    if (this.trial) {
      // Did the step down help? One look to settle, the second decides.
      if (++this.trial.looks < 2) return false;
      const { before, from } = this.trial;
      this.trial = null;
      this.tired = this.good = 0;
      if (ms > before * 0.95 && ms > this.own * 1.06) {
        // No: it isn't the drawing that is slow. This is simply how fast pictures come here.
        this.own = Math.max(1000 / 60, ms);
        this.at = from;
        this.why = `taken back, the screen gives ${Math.round(1000 / ms)} a second`;
        return true;
      }
      return false;
    }
    if (ms < this.own * 0.8) this.own = Math.max(1000 / 60, ms);
    // (A whole quality is seen going: that takes more than a late picture now and then.)
    if (ms > (this.easy ? this.own * 1.06 : Math.max(20, this.own * 1.2))) {
      this.good = 0;
      if (++this.tired < (this.easy ? TIRED : SPENT) || this.at >= this.list.length - 1) return false;
      this.trial = { before: ms, from: this.at, looks: 0 };
      this.at++;
      this.tired = 0;
      this.need = Math.min(100, this.need * 1.5);
      this.why = `down a step at ${Math.round(1000 / ms)} a second`;
      return true;
    }
    this.tired = 0;
    if (this.at > 0 && ++this.good >= this.need * (this.list[this.at - 1].quality === this.step.quality ? 1 : 2)) {
      this.good = 0;
      this.at--;
      this.why = "up a step again";
      return true;
    }
    return false;
  }

  /** Slow even on the last step, for a long time. */
  get spent() {
    return this.at === this.list.length - 1 && this.tired > TIRED * 10 && this.last > 200;
  }
}
