// The building site of the loading scene (phase 43): a block of land with a
// building going up on it. Each floor lands when the world has really come
// that much further. One builder works the crane, one hammers, one runs with a
// brick and nearly drops it; a cat watches. At the end they cheer, the plane
// drops off the roof, and the picture opens into the real place.
import { BRICK, GLOW, PANE, PLAIN, Pile, TURF, Toy, lin } from "./toy";

export const FLOORS = 8;
const TALL = 2.15;
const LAND = 0.5; // seconds for a floor to come down
const CHEER = 0.75; // seconds from the last floor to the opening
export const OPEN = 0.8; // and for the opening itself

const C = {
  red: lin(0xd9553d), cream: lin(0xefd49a), teal: lin(0x3fa9bd), band: lin(0xf7f1e4), dark: lin(0x2a3550), pane: lin(0xffc45a), frame: lin(0xffffff), door: lin(0x2f62c9),
  turf: lin(0x63bd4c), earth: lin(0x8f5f3b), earth2: lin(0x7b5033), rock: lin(0x8d8a88), path: lin(0xd8c8a6), crane: lin(0xf6b61c), craneD: lin(0xd89510), rope: lin(0x33384a), hook: lin(0xd0453a),
  wood: lin(0xc48a4e), woodD: lin(0x9c6836), leaf: lin(0x3f9a45), leaf2: lin(0x55b352), hat: lin(0xffc916), skin: [lin(0xf0bd8e), lin(0x8a5a3a), lin(0xc98d5e)], shirt: [lin(0xf07a2b), lin(0x2f7fd1), lin(0x35a06a)], leg: [lin(0x33426b), lin(0x4b3b33), lin(0x2c3a55)], hair: lin(0x2b211c),
  cat: lin(0xe9913a), catD: lin(0xc26f22), white: lin(0xffffff), plane: lin(0xd8362c), wing: lin(0xffd34a), steel: lin(0xaab3c0), brickC: lin(0xe2694f), glow: lin(0xffe2a0), black: lin(0x1b1f2b), pink: lin(0xf08ab0), cloud: lin(0xffffff),
};
type V = [number, number, number];
const smooth = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
const span = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const chance = (i: number) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

interface Pose {
  /** Arms: 0 hangs down, 1.57 points forward, 3.1 straight up. */
  left: number;
  right: number;
  /** How far the legs swing apart. */
  step: number;
  lean: number;
  hop?: number;
  hat?: number;
  look?: number;
  legs?: boolean;
}

export interface Look {
  W: number;
  H: number;
  rect: V | [number, number, number, number];
  dpr: number;
  night: boolean;
  /** Reduced motion: one picture. */
  still: boolean;
}

export class Site {
  private toy: Toy;
  private pile = new Pile();
  private t = 0;
  private want = 0;
  private landed = 0;
  /** The floor on the hook: how long it has been coming down (below 0: it waits). */
  private down = -1;
  private fetch = 1; // the next floor is hooked on
  private swing = 0;
  private dust: { at: V; v: V; t: number; c: V }[] = [];
  private end = -1; // seconds since the last floor
  private quick = false;
  private rush = 1;
  private wants: Look;
  /** Called once: the picture begins to open, and it has gone. */
  onOpen = () => {};
  onGone = () => {};
  private opened = false;
  private gone = false;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, look: Look) {
    this.toy = new Toy(canvas);
    this.wants = look;
    if (look.still) this.landed = FLOORS;
  }
  size(look: Look) {
    this.wants = look;
  }
  /** How far the world has come (0 to 1), and whether it is all here. */
  come(k: number, done: boolean) {
    this.want = done ? FLOORS : Math.min(FLOORS - 1, Math.floor(k * FLOORS + 0.02));
    // (the floors still missing are up in under a second: nobody waits for the show)
    if (done && !this.quick) this.rush = Math.max(1.4, (FLOORS - this.landed) * 1.15);
    this.quick = done;
  }

  frame(dt: number) {
    const { toy, wants: w } = this;
    const { canvas } = toy;
    const [cw, ch] = [Math.round(w.W * w.dpr), Math.round(w.H * w.dpr)];
    if (canvas.width !== cw || canvas.height !== ch) [canvas.width, canvas.height] = [cw, ch];
    this.t += dt;
    this.work(dt);
    this.lay();
    const k = this.end < CHEER ? 0 : span(this.end, CHEER, CHEER + OPEN);
    const sway = w.still ? 0 : Math.sin(this.t * 0.35) * 0.07;
    toy.draw(this.pile, { W: w.W, H: w.H, rect: w.rect as [number, number, number, number], yaw: 0.62 + sway, pitch: 0.4 - 0.1 * smooth(k), near: k * k * (1.6 - 0.6 * k), to: [0, 9 - 3 * smooth(k), 0], night: w.night ? 1 : 0 });
    if (this.end >= CHEER && !this.opened) {
      this.opened = true;
      this.onOpen();
    }
    if (k >= 1 && !this.gone) {
      this.gone = true;
      this.onGone();
    }
  }

  /** The crane: the next floor hangs ready, comes down when it is due, and another is fetched. */
  private work(dt: number) {
    if (this.wants.still) return;
    const hurry = this.quick ? this.rush : Math.max(1, this.want - this.landed);
    if (this.landed < FLOORS) {
      if (this.fetch < 1) this.fetch = Math.min(1, this.fetch + (dt * hurry) / 0.5);
      else if (this.down >= 0 || this.want > this.landed) {
        this.down = Math.max(0, this.down) + (dt * hurry) / LAND;
        if (this.down >= 1) {
          this.puff(this.landed);
          this.landed++;
          this.down = -1;
          this.fetch = 0;
        }
      }
    } else if (this.quick) this.end = this.end < 0 ? 0 : this.end + dt;
    this.swing += dt;
    for (const d of this.dust) {
      d.t += dt;
      d.v[1] -= 14 * dt;
      for (const i of [0, 1, 2]) d.at[i] += d.v[i] * dt;
    }
    this.dust = this.dust.filter((d) => d.t < 0.7 || (d.t < 2 && d.at[1] > 0));
  }
  private puff(i: number) {
    const [w, d] = this.room(i);
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      this.dust.push({ at: [Math.cos(a) * w * 0.52, i * TALL + 0.2, Math.sin(a) * d * 0.55], v: [Math.cos(a) * 4, 2 + chance(k + i * 9) * 2.4, Math.sin(a) * 4], t: 0, c: k % 3 ? C.band : [C.red, C.cream, C.teal][Math.min(2, Math.floor(i / 3))] });
    }
  }
  private room(i: number): [number, number] {
    return [[8.4, 6.4], [7.5, 5.7], [6.6, 5]][Math.min(2, Math.floor(i / 3))] as [number, number];
  }

  // ---------- What stands there ----------

  private lay() {
    const p = this.pile;
    p.clear();
    this.land();
    for (let i = 0; i < this.landed; i++) p.at(0, i * TALL, 0, 0, 0, 0, () => this.floor(i, i === this.landed - 1));
    this.crane();
    this.people();
    this.cat();
    this.plane();
    for (const d of this.dust) p.at(...d.at, d.t * 5, d.t * 7, 0, () => p.mid(0, 0, 0, 0.36, 0.22, 0.26, d.c));
    if (this.end > 0 && !this.wants.still) this.confetti();
  }

  private land() {
    const p = this.pile;
    p.box(-13, -1.1, -8, 26, 1.1, 17, C.turf, TURF);
    p.box(-12.8, -2, -7.8, 25.6, 0.9, 16.6, C.earth);
    // Under it, blocks of earth and rock, lower towards the middle.
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 5; j++) {
        const deep = Math.min(i, 7 - i, j, 4 - j);
        const low = 0.7 + deep * 0.75 + chance(i * 7 + j) * 0.7;
        p.box(-12.6 + i * 3.15, -2 - low, -7.6 + j * 3.25, 3.1, low, 3.2, deep ? C.rock : chance(i + j * 5) > 0.5 ? C.earth2 : C.earth);
      }
    for (let x = -12; x <= 12; x += 1.5) for (let z = -7.25; z <= 8.5; z += 1.5) if (Math.abs(x) > 5 || Math.abs(z) > 4) if (!(Math.abs(x) < 1.7 && z > 0)) p.stud(x, 0, z, 0.4, 0.13, C.turf);
    p.box(-1.6, 0, 3.2, 3.2, 0.12, 5.8, C.path);
    // Trees made of blocks.
    for (const [x, z, k] of [[10.6, -5.6, 1], [-10.9, 1.4, 0.8]] as const)
      p.at(x, 0, z, 0, 0, 0, () => {
        p.mid(0, 0.9, 0, 0.7, 1.8, 0.7, C.woodD);
        p.mid(0, 2.6, 0, 3, 1.7, 3, C.leaf);
        p.mid(0, 4, 0, 2.1, 1.2, 2.1, C.leaf2);
        for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) p.stud(a, 4.6, b, 0.34, 0.16, C.leaf2);
      }, k);
    // Bricks waiting, planks, a cone, and a lamp.
    for (let i = 0; i < 9; i++) this.brick(10.2 + (i % 3) * 0.95 - (i > 5 ? -0.45 : 0), Math.floor(i / 3) * 0.55, 6.4 + (Math.floor(i / 3) % 2) * 0.12);
    for (let i = 0; i < 4; i++) p.box(-11.6 + i * 0.1, i * 0.26, -2.6, 1.5, 0.24, 5.4 - i * 0.3, i % 2 ? C.wood : C.woodD);
    p.at(6.6, 0, 7.8, 0.3, 0, 0, () => {
      p.mid(0, 0.08, 0, 1, 0.16, 1, C.shirt[0]);
      p.stud(0, 0.16, 0, 0.34, 0.5, C.shirt[0]);
      p.stud(0, 0.66, 0, 0.24, 0.34, C.white);
      p.stud(0, 1, 0, 0.15, 0.34, C.shirt[0]);
    });
    p.box(-12.05, 0, 7.75, 0.3, 5, 0.3, C.dark);
    p.mid(-11.9, 5.35, 7.9, 0.95, 0.95, 0.95, C.glow, GLOW);
    p.mid(-11.9, 5.95, 7.9, 1.25, 0.24, 1.25, C.dark);
    // Clouds, a long way behind.
    const drift = this.wants.still ? 0 : this.t * 0.16;
    for (const [x, y, z, k] of [[-19, 13, -24, 1], [17, 21, -22, 0.8], [31, 8, -30, 1.3], [-38, 25, -34, 1.4]] as const)
      p.at(x + drift, y, z, 0.62, 0, 0, () => {
        p.box(-4, 0, -1.2, 8, 1.3, 2.4, C.cloud);
        p.box(-2.4, 1.3, -1.1, 4.2, 1.2, 2.2, C.cloud);
        p.box(-0.9, 2.5, -0.9, 1.9, 0.9, 1.8, C.cloud);
        for (const a of [-3.3, -2.9 + 5, 3.3]) p.stud(a, 1.3, 0, 0.42, 0.2, C.cloud);
      }, k);
  }
  private brick(x: number, y: number, z: number, c = C.brickC) {
    this.pile.box(x - 0.45, y, z - 0.28, 0.9, 0.42, 0.56, c);
    for (const a of [-0.22, 0.22]) this.pile.stud(x + a, y + 0.42, z, 0.15, 0.1, c);
  }

  private floor(i: number, top: boolean) {
    const p = this.pile;
    const [w, d] = this.room(i);
    const band = Math.min(2, Math.floor(i / 3));
    const wall = [C.red, C.cream, C.teal][band];
    p.box(-w / 2, 0, -d / 2, w, TALL - 0.36, d, wall, band < 2 ? BRICK : PLAIN);
    p.box(-w / 2 - 0.18, TALL - 0.36, -d / 2 - 0.18, w + 0.36, 0.36, d + 0.36, C.band);
    const glass = (x: number, z: number, side: boolean, k: number) => {
      const lit = this.wants.night && chance(i * 7 + k * 3) < 0.25 ? C.dark : C.pane;
      if (side) {
        p.mid(x, 0.95, z, 0.16, 1.28, 1.3, C.frame);
        p.mid(x + 0.05, 0.95, z, 0.16, 1.06, 1.08, lit, PANE);
        p.mid(x + 0.09, 0.95, z, 0.14, 1.06, 0.1, C.frame);
      } else {
        p.mid(x, 0.95, z, 1.3, 1.28, 0.16, C.frame);
        p.mid(x, 0.95, z + 0.05, 1.08, 1.06, 0.16, lit, PANE);
        p.mid(x, 0.95, z + 0.09, 0.1, 1.06, 0.14, C.frame);
      }
    };
    for (const k of [-1, 0, 1]) if (i || k) glass(k * w * 0.31, d / 2, false, k + 1);
    for (const k of [-1, 1]) glass(w / 2, k * d * 0.24, true, k + 5);
    if (!i) {
      p.mid(0, 0.9, d / 2, 1.5, 1.8, 0.2, C.frame);
      p.mid(0, 0.82, d / 2 + 0.06, 1.16, 1.62, 0.2, C.door);
      for (let s = 0; s < 6; s++) p.at(-1.25 + s * 0.5, 1.95, d / 2 + 0.62, 0, 0.45, 0, () => p.mid(0, 0, 0, 0.5, 0.12, 1.3, s % 2 ? C.white : C.red));
    }
    if (top) for (let a = -2; a <= 2; a++) for (const b of [-1.5, -0.5, 0.5, 1.5]) if (i < FLOORS - 1) p.stud((a * w) / 5.4, TALL, (b * d) / 4.3, 0.4, 0.17, C.band);
    if (i === FLOORS - 1) {
      for (const s of [-1, 1]) {
        p.mid(0, TALL + 0.2, (s * d) / 2, w + 0.36, 0.4, 0.3, C.band);
        if (s < 0) p.mid((s * w) / 2, TALL + 0.2, 0, 0.3, 0.4, d + 0.3, C.band);
      }
      p.box(-w / 2 + 0.4, TALL, -d / 2 + 0.5, 0.18, 4.2, 0.18, C.white);
      for (let k = 0; k < 4; k++) p.mid(-w / 2 + 0.85 + k * 0.5, TALL + 3.55 + (this.wants.still ? 0 : Math.sin(this.t * 6 - k * 0.9) * 0.05 * (k + 1)), -d / 2 + 0.59, 0.52, 1.1, 0.1, C.hook);
    }
  }

  private crane() {
    const p = this.pile;
    const [X, Z] = [-7.6, -4.2];
    const H = 23.5;
    p.box(X - 1.2, 0, Z - 1.2, 2.4, 0.6, 2.4, C.rock);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.box(X + a * 0.6 - 0.12, 0.6, Z + b * 0.6 - 0.12, 0.24, H - 0.6, 0.24, C.crane);
    for (let y = 1.6; y < H - 1; y += 1.9) {
      for (const b of [-1, 1]) {
        p.mid(X, y, Z + b * 0.6, 1.4, 0.18, 0.18, C.craneD);
        p.mid(X + b * 0.6, y, Z, 0.18, 0.18, 1.4, C.craneD);
      }
      p.at(X, y + 0.95, Z + 0.6, 0, 0, 0.94, () => p.mid(0, 0, 0, 0.14, 2.1, 0.12, C.craneD));
      p.at(X + 0.6, y + 0.95, Z, 0, 0.94, 0, () => p.mid(0, 0, 0, 0.12, 2.1, 0.14, C.craneD));
    }
    // The arm: a floor waits behind the building, is swung over it and let down; then the hook goes for the next one, below the edge of the land.
    const over = -Math.atan2(4.2, 7.6); // from the mast to the building's middle
    const [WAIT, BELOW] = [0.42, 1.95];
    const mix = (a: number, b: number, k: number) => a + (b - a) * smooth(k);
    const f = this.fetch;
    const left = this.landed >= FLOORS;
    const yaw = left ? mix(over, WAIT, this.end * 1.6) : f < 0.42 ? mix(over, BELOW, f / 0.42) : f < 1 ? mix(BELOW, WAIT, (f - 0.42) / 0.58) : mix(WAIT, over, this.down / 0.42);
    const reach = Math.hypot(7.6, 4.2);
    const cart = reach;
    const bob = this.wants.still ? 0 : Math.sin(this.swing * 1.7) * 0.05;
    p.at(X, H, Z, yaw, 0, 0, () => {
      p.mid(0, 0.3, 0, 1.9, 0.6, 1.9, C.dark);
      for (const b of [-0.45, 0.45]) p.box(-5.4, 1.1, b - 0.1, 18, 0.2, 0.2, C.crane);
      p.box(-1, 2.1, -0.1, 13.4, 0.2, 0.2, C.crane);
      for (let x = -0.4; x < 12; x += 1.5) for (const s of [-1, 1]) p.at(x + 0.75, 1.65, s * 0.22, 0, s * 0.42, x % 3 > 1 ? 0.7 : -0.7, () => p.mid(0, 0, 0, 0.12, 1.5, 0.12, C.craneD));
      p.box(-0.6, 1, -0.6, 1.2, 2.6, 1.2, C.crane);
      p.mid(-4.6, 0.7, 0, 1.6, 1.7, 1.5, C.rock);
      // The cab hangs on the near side, with the driver in it.
      p.box(0.7, -1.7, 0.75, 2, 0.25, 1.9, C.craneD);
      p.box(0.7, 0.7, 0.75, 2, 0.25, 1.9, C.craneD);
      for (const [a, b] of [[0.7, 0.75], [2.5, 0.75], [0.7, 2.45], [2.5, 2.45]]) p.box(a, -1.5, b, 0.2, 2.3, 0.2, C.craneD);
      p.at(1.65, -1.5, 1.6, 0.5, 0, 0, () => this.person(2, { left: 1.3 + Math.sin(this.t * 5) * 0.3, right: this.end > 0 ? 2.9 : 1.2 - Math.sin(this.t * 4) * 0.35, step: 0, lean: 0.05, legs: false, look: 0.4 }), 0.72);
      p.mid(cart, 1, 0, 1.2, 0.3, 1.3, C.dark);
    });
    // The rope, the hook and the floor on it.
    const [cx, cz] = [X + Math.cos(yaw) * cart, Z - Math.sin(yaw) * cart];
    const wait = H - 5.4;
    const i = Math.min(this.landed, FLOORS - 1);
    const rest = this.landed * TALL;
    const on = !left && f >= 0.42; // (there is a floor on the hook)
    const drop = this.down < 0.3 ? 0 : ((this.down - 0.3) / 0.7) ** 1.7;
    const low = -11; // hidden behind the land
    const y = on ? Math.max(rest, (f < 1 ? mix(low, wait, (f - 0.42) / 0.58) : wait + (rest - wait) * drop) + bob) - (f < 1 ? Math.max(0, rest - mix(low, wait, (f - 0.42) / 0.58)) : 0) : left ? mix(rest, wait + 2, this.end * 2) : mix(rest, low, f / 0.42);
    const sway = (this.wants.still ? 0 : Math.sin(this.swing * 1.7) * 0.03) * (1 - drop);
    const eye = y + TALL + 2.4;
    p.box(cx - 0.07, eye, cz - 0.07, 0.14, Math.max(0.1, H + 0.9 - eye), 0.14, C.rope);
    p.mid(cx, eye, cz, 0.55, 0.5, 0.55, C.hook);
    this.roofAt = null;
    if (!on) return;
    p.at(cx, y, cz, 0, 0, sway, () => {
      const [w, d] = this.room(i);
      this.floor(i, true);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const l = Math.hypot(w * 0.42, d * 0.42, 2.4);
        p.at((a * w) * 0.21, TALL + 1.2, (b * d) * 0.21, Math.atan2(a * w, b * d), Math.atan2(Math.hypot(w, d) * 0.42, -2.4) + Math.PI, 0, () => p.mid(0, 0, 0, 0.07, l, 0.07, C.rope));
      }
    });
    this.roofAt = i === FLOORS - 1 ? [cx, y, cz] : null;
  }
  private roofAt: V | null = null;

  /** One of the blocky people of the game, with a yellow hat. They face the front. */
  private person(who: number, q: Pose) {
    const p = this.pile;
    const [skin, shirt, leg] = [C.skin[who], C.shirt[who], C.leg[who]];
    p.at(0, q.hop ?? 0, 0, 0, 0, 0, () => {
      if (q.legs !== false) for (const s of [-1, 1]) p.at(s * 0.28, 1.05, 0, 0, q.step * s, 0, () => (p.box(-0.24, -1.05, -0.24, 0.48, 1.05, 0.48, leg), p.box(-0.25, -1.05, -0.24, 0.5, 0.24, 0.62, C.black)));
      p.at(0, 1.05, 0, 0, q.lean, 0, () => {
        p.box(-0.56, 0, -0.3, 1.12, 1.15, 0.6, shirt);
        for (const s of [-0.34, 0.22]) p.box(s, 0, -0.33, 0.12, 1.15, 0.66, C.hat);
        for (const [s, a] of [[-1, q.left], [1, q.right]]) p.at(s * 0.74, 1.02, 0, 0, -a, 0, () => (p.box(-0.18, -0.8, -0.2, 0.36, 0.95, 0.4, shirt), p.box(-0.17, -1.1, -0.19, 0.34, 0.34, 0.38, skin)));
        p.at(0, 1.18, 0, q.look ?? 0, 0, 0, () => {
          p.box(-0.42, 0, -0.4, 0.84, 0.8, 0.8, skin);
          for (const s of [-0.24, 0.12]) p.box(s, 0.34, 0.38, 0.13, 0.17, 0.05, C.black);
          p.box(-0.14, 0.13, 0.38, 0.28, 0.07, 0.05, C.hair);
          p.box(-0.44, 0.3, -0.43, 0.88, 0.46, 0.4, C.hair);
          p.at(0, 0.72 + (q.hat ?? 0), 0, (q.hat ?? 0) * 2, 0, 0, () => {
            p.box(-0.56, 0, -0.52, 1.12, 0.12, 1.24, C.hat);
            p.box(-0.47, 0.1, -0.45, 0.94, 0.34, 0.9, C.hat);
            p.box(-0.12, 0.4, -0.45, 0.24, 0.12, 0.9, C.hat);
          });
        });
      });
    });
  }

  private people() {
    const p = this.pile;
    const { t, end } = this;
    const still = this.wants.still;
    const joy = end > 0 ? smooth(end / 0.15) : 0;
    const jump = (k: number) => (end > 0 ? Math.abs(Math.sin((end + k) * 9)) * 0.95 * Math.min(1, end * 5) : 0);
    const cheer = (k: number): Pose => ({ left: 2.9 + Math.sin(end * 18 + k) * 0.25, right: 2.9 - Math.sin(end * 18 + k) * 0.25, step: 0, lean: -0.08, hop: jump(k), hat: Math.max(0, Math.sin(Math.min(1, end / 0.7) * Math.PI)) * 1.3 });

    // The one with the hammer, at a plank on two blocks.
    const beat = still ? 0.3 : (t * 1.5) % 1;
    const hit = beat < 0.62 ? smooth(beat / 0.62) : 1 - ((beat - 0.62) / 0.12 < 1 ? ((beat - 0.62) / 0.12) ** 2 : 1);
    const shake = beat > 0.74 && beat < 0.86 ? 0.05 : 0;
    p.at(-8.6, 0, 4.4, 0.12, 0, 0, () => {
      for (const x of [-1.5, 1.5]) p.mid(x, 0.55, 1.1, 0.5, 1.1, 0.7, C.woodD);
      p.mid(0, 1.24 - shake, 1.1, 4.4, 0.28, 0.9, C.wood);
      p.mid(0.72, 1.44 + 0.2 * (1 - ((t * 0.25) % 1)), 1.1, 0.1, 0.3, 0.1, C.steel);
      if (shake && !still) for (const k of [0, 1, 2, 3]) p.mid(0.72 + Math.cos(k * 1.7) * (beat - 0.74) * 5, 1.5 + (beat - 0.74) * 6, 1.1 + Math.sin(k * 1.7) * (beat - 0.74) * 5, 0.13, 0.13, 0.13, C.glow, GLOW);
      p.at(0, 0, -0.35, 0.05, 0, 0, () => {
        this.person(0, joy ? cheer(0) : { left: 0.9, right: 0.75 + hit * 1.75, step: 0, lean: 0.16, look: -0.15 });
        if (!joy) p.at(0.74, 2.05, 0.1, 0, -(0.75 + hit * 1.75), 0, () => (p.box(-0.07, -1.15, -0.1, 0.14, 0.16, 1.25, C.wood), p.box(-0.2, -1.35, 0.95, 0.4, 0.55, 0.4, C.steel)));
      });
    }, 1.2);

    // The one who runs with a brick. Half way it slips; it is caught again, just.
    const ROUND = 6.4;
    const s = still ? 1.1 : t % ROUND;
    const there = s < 3.3;
    const x = there ? 9 - 5.6 * smooth(s / 3) : s < 3.8 ? 3.4 : 3.4 + 5.6 * smooth((s - 3.8) / 2.2);
    const pace = there ? span(s, 0, 0.3) * (1 - span(s, 2.7, 3)) : span(s, 3.8, 4.1) * (1 - span(s, 5.7, 6));
    const slip = span(s, 1.15, 1.35) * (1 - span(s, 2, 2.25));
    const legs = Math.sin(t * 13) * 0.75 * pace;
    const facing = there ? -Math.PI / 2 + 0.25 : s < 3.8 ? -Math.PI / 2 - 0.9 * smooth((s - 3.3) / 0.3) : Math.PI / 2 - 0.25;
    const has = there && !joy;
    p.at(x, 0, 6.4, joy ? 0.3 : facing, 0, 0, () => {
      this.person(1, joy ? cheer(1.4) : { left: has ? 2.75 - slip * 0.9 + Math.sin(t * 23) * 0.4 * slip : Math.sin(t * 13) * 0.9 * pace, right: has ? 2.75 - slip * 0.7 - Math.sin(t * 23 + 1) * 0.4 * slip : -Math.sin(t * 13) * 0.9 * pace, step: legs, lean: 0.12 + slip * 0.42, hop: Math.abs(Math.sin(t * 13)) * 0.14 * pace, look: 0 });
      if (has) p.at(0, 3.45 + Math.sin(span(s, 1.15, 2.2) * Math.PI) * 1.3, 0.2 + slip * 0.75, slip * 0.7, slip * 1.5, Math.sin(span(s, 1.15, 2.2) * Math.PI * 2) * 0.5, () => this.brick(0, 0, 0), 1.5);
    }, 1.2);
    // What has been carried so far.
    const pile = Math.min(5, Math.floor((t + ROUND - 3.3) / ROUND) + 1);
    for (let i = 0; i < pile; i++) p.at(2.4 + (i % 3) * 1.0 + (i > 2 ? 0.5 : 0), i > 2 ? 0.55 : 0, 5.1, 0, 0, 0, () => this.brick(0, 0, 0));
  }

  private cat() {
    const p = this.pile;
    const { t } = this;
    const still = this.wants.still;
    const s = t % 6.4;
    const eye = still ? 0.2 : 0.55 * Math.sin(Math.min(1, s / 3) * Math.PI - 0.8);
    const tail = still ? 0.4 : Math.sin(t * 2.2) * 0.5;
    const jump = this.end > 0 ? Math.abs(Math.sin(this.end * 8)) * 0.5 : 0;
    p.box(9.5, 0, 0.6, 2.2, 1.6, 2.2, C.wood);
    for (const y of [0.1, 0.9]) p.box(9.42, y, 0.52, 2.36, 0.24, 2.36, C.woodD);
    p.at(10.6, 1.6 + jump, 1.7, -0.45, 0, 0, () => {
      p.box(-0.42, 0, -0.75, 0.84, 0.72, 1.05, C.cat);
      p.box(-0.36, 0, 0.05, 0.72, 1.12, 0.5, C.cat);
      for (const x of [-0.32, 0.1]) p.box(x, 0, 0.42, 0.22, 0.6, 0.24, C.white);
      p.box(-0.2, 0.5, 0.52, 0.4, 0.45, 0.06, C.white);
      for (const z of [-0.55, -0.2]) p.box(-0.43, 0.56, z, 0.86, 0.18, 0.14, C.catD);
      p.at(0, 1.05, 0.32, eye, 0.05, 0, () => {
        p.box(-0.46, 0, -0.36, 0.92, 0.72, 0.74, C.cat);
        for (const x of [-0.44, 0.18]) p.box(x, 0.7, -0.14, 0.26, 0.28, 0.2, C.cat);
        for (const x of [-0.28, 0.13]) p.box(x, 0.32, 0.36, 0.15, still || t % 3.7 > 0.14 ? 0.2 : 0.04, 0.05, C.black);
        p.box(-0.18, 0.06, 0.36, 0.36, 0.2, 0.07, C.white);
        p.box(-0.06, 0.2, 0.41, 0.12, 0.09, 0.05, C.pink);
      });
      p.at(0.3, 0.2, -0.75, 0, 0, tail, () => (p.box(-0.1, 0, -0.16, 0.2, 1.15, 0.2, C.cat), p.box(-0.1, 1.1, -0.16, 0.2, 0.3, 0.2, C.white)));
    }, 1.2);
  }

  /** It comes up with the last floor, parked on the roof. At the end it rolls off the edge, falls, and flies past you. */
  private plane() {
    const p = this.pile;
    const on = this.landed < FLOORS ? this.roofAt : ([0, (FLOORS - 1) * TALL, 0] as V);
    if (!on) return;
    const t = this.end - 0.12;
    let [x, y, z, ry, rx, rz] = [on[0], on[1] + TALL + 0.75, on[2] + 0.1, 0.35, 0, 0];
    if (t > 0) {
      const roll = Math.min(t, 0.34) / 0.34;
      z += 3.4 * roll * roll;
      const u = Math.max(0, t - 0.34);
      if (u > 0) {
        z += 11 * u + 9 * u * u;
        x += 3 * u * u * 3;
        y += -9.5 * u + 12.5 * u * u;
        rx = u < 0.35 ? 0.75 * Math.sin((u / 0.35) * Math.PI * 0.5) : 0.75 - 1.15 * smooth((u - 0.35) / 0.35);
        rz = -0.5 * smooth((u - 0.3) / 0.4);
        ry = 0.35 + 0.35 * smooth(u / 0.8);
      }
    }
    p.at(x, y, z, ry, rx, rz, () => {
      p.box(-0.42, -0.4, -1.9, 0.84, 0.8, 3.4, C.plane);
      p.box(-0.3, -0.25, -2.7, 0.6, 0.5, 0.9, C.plane);
      p.box(-0.46, -0.44, 1.5, 0.92, 0.88, 0.4, C.wing);
      p.box(-2.6, -0.4, 0.05, 5.2, 0.16, 1.2, C.wing);
      p.box(-2.6, 0.85, 0.15, 5.2, 0.16, 1.2, C.wing);
      for (const a of [-1.9, 1.9]) p.box(a - 0.05, -0.3, 0.6, 0.1, 1.2, 0.12, C.white);
      p.box(-1, 0.1, -2.7, 2, 0.12, 0.7, C.wing);
      p.box(-0.06, 0.2, -2.7, 0.12, 0.85, 0.7, C.wing);
      p.box(-0.28, 0.4, -0.75, 0.56, 0.5, 0.5, C.skin[0]);
      p.box(-0.3, 0.68, -0.8, 0.6, 0.3, 0.6, C.hat);
      p.at(0, 0, 1.98, 0, 0, (t > 0 ? 30 : 4) * this.t, () => p.mid(0, 0, 0, 0.2, 2.1, 0.08, C.white));
      for (const a of [-0.6, 0.6]) p.at(a, -0.62, 0.7, 0, 0, Math.PI / 2, () => p.stud(0, -0.1, 0, 0.32, 0.2, C.black));
    }, 1.05);
  }

  private confetti() {
    const p = this.pile;
    const all = [C.hat, C.red, C.teal, C.door, C.leaf2, C.pink];
    for (let i = 0; i < 46; i++) {
      const u = this.end - chance(i) * 0.12;
      if (u <= 0) continue;
      const a = chance(i + 50) * Math.PI * 2;
      const v = 5 + chance(i + 99) * 9;
      p.at(Math.cos(a) * v * u, FLOORS * TALL * 0.55 + (13 + chance(i + 7) * 12) * u - 15 * u * u, 4 + Math.sin(a) * v * u, u * 6 + i, u * 8, 0, () => p.mid(0, 0, 0, 0.46, 0.26, 0.32, all[i % all.length]));
    }
  }
  dispose() {
    this.toy.dispose();
  }
}
