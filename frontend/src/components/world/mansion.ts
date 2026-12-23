// The mansion (phase 27, Part G): a white marble estate. A columned front
// under a dome, two wings, wide steps, tall warm windows, and grounds with a
// gravel drive round a fountain, clipped hedges, statues, a pool and iron
// gates tipped with gold.
import { Vector3 } from "three";
import { Kit, S, type Tone } from "./kit";
import { done, type Built } from "./buildings";
import { bench, fountain, statue, tree } from "./props";
import { supercars } from "./cars";

const M = S.marble;
const LEAD: Tone = { c: 0x5f7488, r: 0.42, p: 7 };

/** A column: square foot, ringed base, a shaft that narrows gently, a carved head. */
export function column(k: Kit, x: number, y: number, z: number, h: number, r: number, tone: Tone = M) {
  k.mid(x, y, z, r * 2.9, r * 0.6, r * 2.9, tone);
  k.cyl(x, y + r * 0.6, z, r * 1.3, r * 0.42, tone, { seg: 20 });
  k.m.lathe(x, y + r, z, [[r, 0, 1, 0], [r * 1.0, h * 0.3, 1, 0.01], [r * 0.82, h - r * 3, 1, 0.03]], 20);
  k.cyl(x, y + h - r * 2.05, z, r * 0.95, r * 0.25, tone, { seg: 20 });
  k.cyl(x, y + h - r * 1.8, z, r * 0.84, r * 1.1, tone, { seg: 20, top: r * 1.3 });
  for (const s of [-1, 1]) k.ball(x + s * r * 1.05, y + h - r * 1.0, z + r * 0.9, r * 0.36, tone);
  k.mid(x, y + h - r * 0.72, z, r * 2.8, r * 0.72, r * 2.8, tone);
}

/** Turned posts under a rail, along x from 0 to len. */
export function balustrade(k: Kit, x: number, y: number, z: number, len: number, tone: Tone = M, ry = 0) {
  k.push(x, y, z, ry);
  const piers = Math.max(1, Math.round(len / 6));
  k.box(0, 0, -0.26, len, 0.22, 0.52, tone, { bev: 0.04 });
  k.box(0, 1.12, -0.3, len, 0.22, 0.6, tone, { bev: 0.05 });
  for (let i = 0; i <= piers; i++) k.mid((i * len) / piers, 0, 0, 0.62, 1.5, 0.62, tone);
  const n = Math.round(len / 0.62);
  for (let i = 1; i < n; i++) k.m.lathe((i * len) / n, 0.22, 0, [[0.1, 0, 1, 0], [0.19, 0.3, 1, 0.2], [0.09, 0.68, 1, 0.1], [0.13, 0.9, 1, 0]], 7);
  k.pop();
}

/** A tall classical window: moulded frame, keystone or little pediment, balcony shelf. */
function tall(k: Kit, cx: number, y: number, z: number, w: number, h: number, head: "ped" | "flat" | "arch" = "flat", at = 0.22) {
  k.window(cx - w / 2, y, z, w, h, M, { bars: w > 2 ? 1 : 1, rows: h > 4 ? 2 : 1, at, glow: 0xffb860 });
  k.box(cx - w / 2 - 0.34, y - 0.1, z - 0.05, 0.3, h + 0.4, 0.3, M, { bev: 0.04 });
  k.box(cx + w / 2 + 0.04, y - 0.1, z - 0.05, 0.3, h + 0.4, 0.3, M, { bev: 0.04 });
  k.box(cx - w / 2 - 0.55, y + h + 0.3, z - 0.05, w + 1.1, 0.3, 0.62, M, { bev: 0.05 });
  if (head === "ped") k.gable(cx - w / 2 - 0.6, y + h + 0.6, z - 0.05, w + 1.2, 0.8, 0.6, M);
  else k.box(cx - 0.22, y + h - 0.1, z + 0.12, 0.44, 0.6, 0.35, M, { bev: 0.05 });
}

export function mansion(): Built {
  const k = new Kit(97);
  const names = ["base", "wings", "main", "front", "dome", "grounds", "gates"];
  const F = 6.4; // a floor
  const P = 1.6; // the plinth
  const mz = 0; // the main block's front
  const D = 15;
  const mw = 24; // main block
  const lw = 8; // links
  const ww = 14; // wings
  const X = mw / 2 + lw + ww; // 34: half the width
  const wz = 6; // the wings' front
  const topY = P + F * 2;

  // ---------- The plinth and terrace ----------
  k.layer("base");
  k.pad(-X, mz - D, X, wz, { spread: 3.2, k: 0.6 });
  k.box(-X - 0.4, 0, mz - D - 0.4, X * 2 + 0.8, P, D + 0.8, M, { bev: 0.1 });
  for (const s of [-1, 1]) k.box(s > 0 ? mw / 2 + lw - 0.4 : -X - 0.4, 0, mz, ww + 0.8, P, wz + 0.4, M, { bev: 0.1 });
  k.box(-13.2, 0, mz, 26.4, P, 6.6, M, { bev: 0.1 });
  // Wide steps between two low walls with lamps.
  for (let i = 0; i < 6; i++) k.box(-9.4 - i * 0.0, 0, mz + 6.6, 18.8, P - (i * P) / 6 - P / 6 + 0.02, 0.8 + i * 0.8, M, { bev: 0.05 });
  for (const s of [-1, 1]) {
    k.box(s * 10.4 - 0.9, 0, mz + 6.4, 1.8, P + 0.35, 5.6, M, { bev: 0.1 });
    k.push(s * 10.4, P + 0.35, mz + 10.9);
    k.mid(0, 0, 0, 1.3, 0.9, 1.3, M);
    k.cyl(0, 0.9, 0, 0.3, 0.3, M, { seg: 14, top: 0.7 });
    k.ball(0, 1.75, 0, 0.82, S.hedge);
    k.pop();
  }

  // ---------- Wings and links ----------
  k.layer("wings");
  for (const s of [-1, 1]) {
    // The link: set back, one tall floor of arches behind a colonnade.
    const l0 = s > 0 ? mw / 2 : -mw / 2 - lw;
    k.box(l0, P, mz - D + 1.5, lw, F * 1.45, D - 3.5, M, { bev: 0 });
    for (let i = 0; i < 2; i++) tall(k, l0 + 2.1 + i * 3.8, P + 1.0, mz - 2, 2.1, 5.2, "flat");
    for (let i = 0; i < 3; i++) column(k, l0 + 0.8 + i * 3.2, P, mz + 0.3, F * 1.2, 0.36);
    k.box(l0 - 0.1, P + F * 1.2, mz - 2.1, lw + 0.2, 0.9, 3.0, M, { bev: 0.08 });
    balustrade(k, l0 + 0.2, P + F * 1.45 + 0.0, mz + 0.4, lw - 0.4);
    k.box(l0, P + F * 1.2 + 0.9, mz - 2.0, lw, F * 0.25 - 0.9 + 0.01, 2.8, M, { bev: 0 });
    // The wing: two floors, corner pilasters, a pediment and a slate roof.
    const w0 = s > 0 ? mw / 2 + lw : -X;
    k.box(w0, P, mz - D + 0.5, ww, F * 2, D - 0.5 + wz, M, { bev: 0.06 });
    k.box(w0 - 0.3, P + F - 0.25, mz - D + 0.2, ww + 0.6, 0.5, D + wz + 0.1, M, { bev: 0.09 });
    k.box(w0 - 0.7, topY - 0.7, mz - D - 0.2, ww + 1.4, 0.75, D + wz + 0.9, M, { bev: 0.12 });
    k.box(w0 - 0.72, topY - 0.86, mz - D - 0.22, ww + 1.44, 0.18, D + wz + 0.94, S.gold, { bev: 0.03 });
    for (const px of [0.1, ww * 0.335, ww * 0.665 - 0.0, ww - 0.1]) {
      k.box(w0 + px - 0.5, P, wz - 0.02, 1.0, F * 2 - 0.9, 0.42, M, { bev: 0.06 });
      k.box(w0 + px - 0.66, topY - 1.6, wz, 1.32, 0.5, 0.6, M, { bev: 0.06 });
      k.box(w0 + px - 0.62, P, wz, 1.24, 0.6, 0.56, M, { bev: 0.06 });
    }
    for (let i = 0; i < 3; i++) {
      const cx = w0 + ww * (0.167 + i * 0.333);
      tall(k, cx, P + 1.1, wz, 2.1, 3.9, i === 1 ? "ped" : "flat");
      tall(k, cx, P + F + 1.1, wz, 2.1, 3.3, "flat");
    }
    k.onWall(1, w0, w0 + ww, mz - D + 0.5, wz, (len) => {
      for (let i = 0; i < 5; i++) {
        tall(k, 2.2 + i * ((len - 4.4) / 4), P + 1.1, 0, 2.0, 3.9, "flat");
        tall(k, 2.2 + i * ((len - 4.4) / 4), P + F + 1.1, 0, 2.0, 3.3, "flat");
      }
    });
    k.gable(w0 + 0.6, topY + 0.05, wz - 1.6, ww - 1.2, 2.6, 2.0, M);
    k.m.use(S.gold).push(w0 + ww / 2, topY + 1.0, wz + 0.42).tilt(Math.PI / 2).cyl(0, 0, 0, 0.72, 0.1, 24).pop();
    k.hipped(w0 + 0.4, topY + 0.05, mz - D + 0.9, ww - 0.8, 3.6, D + wz - 2.4, LEAD, 0.2);
    for (const cz of [mz - 9, mz - 1]) {
      k.box(w0 + ww / 2 + (s > 0 ? 3.2 : -4.6), topY + 1.2, cz, 1.4, 3.4, 1.4, M, { bev: 0.07 });
      k.box(w0 + ww / 2 + (s > 0 ? 3.0 : -4.8), topY + 4.5, cz - 0.2, 1.8, 0.3, 1.8, M, { bev: 0.06 });
    }
  }

  // ---------- The main block ----------
  k.layer("main");
  k.box(-mw / 2, P, mz - D, mw, F * 2 + 0.6, D, M, { bev: 0.05 });
  k.box(-mw / 2 - 0.3, P + F - 0.25, mz - D - 0.3, mw + 0.6, 0.5, D + 0.6, M, { bev: 0.09 });
  for (const cx of [-9.4, -5.6, 5.6, 9.4]) {
    tall(k, cx, P + 0.9, mz, 2.2, 4.2, "ped");
    tall(k, cx, P + F + 1.0, mz, 2.2, 3.6, "flat");
  }
  for (const cx of [-2.6, 2.6]) tall(k, cx, P + F + 1.0, mz, 1.8, 3.8, "flat");
  tall(k, 0, P + F + 0.9, mz, 2.0, 4.1, "ped");
  // The great door: double, blue, gold fittings, a fanlight over it.
  k.box(-2.5, P, mz - 0.05, 5.0, 5.6, 0.35, M, { bev: 0.06 });
  k.door(-1.7, P, mz + 0.25, 3.4, 4.2, S.blueDark, { frame: S.gold, double: true, step: false });
  k.window(-1.7, P + 4.5, mz + 0.32, 3.4, 0.8, S.gold, { bars: 3, rows: 0, sill: false, head: false, at: 0.15 });
  k.box(-mw / 2 - 0.7, topY + 0.6 - 0.7, mz - D - 0.7, mw + 1.4, 0.8, D + 1.4, M, { bev: 0.12 });
  k.box(-mw / 2 - 0.72, topY - 0.24, mz - D - 0.72, mw + 1.44, 0.16, D + 1.44, S.gold, { bev: 0.03 });
  balustrade(k, -mw / 2, topY + 0.7, mz + 0.2, mw / 2 - 8.2);
  balustrade(k, 8.2, topY + 0.7, mz + 0.2, mw / 2 - 8.2);
  balustrade(k, mw / 2 + 0.2, topY + 0.7, mz + 0.2, D, M, Math.PI / 2);
  balustrade(k, -mw / 2 - 0.2, topY + 0.7, mz + 0.2, D, M, Math.PI / 2);
  for (const ux of [-mw / 2, mw / 2]) statue(k.push(ux, topY + 0.7, mz + 0.2, 0, 0.8), 0, 0, 1), k.pop();
  k.box(-mw / 2 + 0.6, topY + 0.65, mz - D + 0.6, mw - 1.2, 0.1, D - 1.2, S.stone, { bev: 0 });

  // ---------- The columned front ----------
  k.layer("front");
  const pz = mz + 4.6;
  const ch = F * 2 - 0.9;
  for (let i = 0; i < 6; i++) column(k, -7.5 + i * 3.0, P, pz, ch, 0.62);
  for (const x of [-7.5, 7.5]) column(k, x, P, mz + 1.4, ch, 0.62);
  k.box(-8.7, P + ch, mz - 0.1, 17.4, 1.0, pz - mz + 1.2, M, { bev: 0.08 });
  k.box(-8.9, P + ch + 1.0, mz - 0.1, 17.8, 0.3, pz - mz + 1.5, S.gold, { bev: 0.05 });
  k.box(-9.1, P + ch + 1.3, mz - 0.1, 18.2, 0.42, pz - mz + 1.8, M, { bev: 0.09 });
  const gy = P + ch + 1.72;
  k.gable(-9.1, gy, mz - 0.1, 18.2, 3.7, pz - mz + 1.2, M);
  // The pediment's raked edge and a round gold crest with leaves.
  const rake = Math.atan2(3.7, 9.1);
  for (const s of [-1, 1]) k.m.use(M).push(s * -9.35, gy, pz + 1.15).tilt(0, s * rake).box(s > 0 ? 0 : -9.95, 0.0, 0, 9.95, 0.5, 0.75, 0.06).pop();
  k.m.use(S.gold).push(0, gy + 1.4, pz + 1.12).tilt(Math.PI / 2).cyl(0, 0, 0, 0.95, 0.16, 28).pop();
  k.m.use(S.blueDark).push(0, gy + 1.4, pz + 1.22).tilt(Math.PI / 2).cyl(0, 0, 0, 0.72, 0.12, 28).pop();
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.m.use(S.gold).push(s * (1.5 + i * 0.72), gy + 0.75 - i * 0.02, pz + 1.18).tilt(0, s * 0.5).ball(0, 0, 0, 0.42 - i * 0.035, 0.15, 0.1, 8, 5).pop();
  k.box(-8.2, P + ch - 0.2, mz + 0.2, 16.4, 0.2, pz - mz, M, { bev: 0 });
  k.rod([0, P + ch - 0.2, mz + 2.8], [0, P + ch - 2.4, mz + 2.8], 0.05, S.gold, 6);
  k.cyl(0, P + ch - 2.6, mz + 2.8, 0.5, 0.2, S.gold, { seg: 12, top: 0.2 });
  k.lampBulb(0, P + ch - 3.2, mz + 2.8, 0.52);

  // ---------- The dome ----------
  k.layer("dome");
  const dz = mz - D / 2;
  const dy = topY + 0.7;
  k.box(-6.4, dy, dz - 6.4, 12.8, 1.5, 12.8, M, { bev: 0.1 });
  k.cyl(0, dy + 1.5, dz, 5.5, 0.6, M, { seg: 40 });
  k.cyl(0, dy + 2.1, dz, 4.5, 4.4, M, { seg: 40 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    column(k, Math.cos(a) * 5.0, dy + 2.1, dz + Math.sin(a) * 5.0, 4.2, 0.27);
    const b = a + Math.PI / 16;
    k.push(Math.cos(b) * 4.42, 0, dz + Math.sin(b) * 4.42, Math.PI / 2 - b);
    k.window(-0.55, dy + 2.9, 0.1, 1.1, 2.6, M, { bars: 1, rows: 1, at: 0.24, tap: false, sill: false, head: false });
    k.pop();
  }
  k.cyl(0, dy + 6.3, dz, 5.6, 0.55, M, { seg: 40 });
  k.cyl(0, dy + 6.85, dz, 5.35, 0.22, S.gold, { seg: 40 });
  const dome: [number, number, number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2) * 0.93;
    dome.push([Math.cos(a) * 4.9, Math.sin(a) * 5.4, Math.cos(a), Math.sin(a)]);
  }
  k.m.use({ c: 0x6f8ea6, r: 0.35, m: 0.35 }).lathe(0, dy + 7.05, dz, dome, 44);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (let j = 0; j < 9; j++) {
      const u = (j / 9) * (Math.PI / 2) * 0.93;
      const v = ((j + 1) / 9) * (Math.PI / 2) * 0.93;
      const at = (q: number): [number, number, number] => [Math.cos(a) * Math.cos(q) * 4.93, dy + 7.05 + Math.sin(q) * 5.43, dz + Math.sin(a) * Math.cos(q) * 4.93];
      k.rod(at(u), at(v), 0.11, S.gold, 5);
    }
  }
  const ly = dy + 12.3;
  k.cyl(0, ly, dz, 1.0, 0.35, M, { seg: 20 });
  for (let i = 0; i < 8; i++) k.cyl(Math.cos((i / 8) * 6.283) * 0.72, ly + 0.35, dz + Math.sin((i / 8) * 6.283) * 0.72, 0.11, 1.5, M, { seg: 8 });
  k.m.use({ c: 0xfff0c8, r: 0.3, g: 0xffc870, at: 0.15 }).cyl(0, ly + 0.4, dz, 0.4, 1.35, 12);
  k.cyl(0, ly + 1.85, dz, 0.95, 0.25, S.gold, { seg: 20 });
  k.cyl(0, ly + 2.1, dz, 0.8, 1.0, S.gold, { seg: 20, top: 0.08 });
  k.cyl(0, ly + 3.0, dz, 0.07, 1.7, S.gold, { seg: 8 });
  k.ball(0, ly + 3.4, dz, 0.24, S.gold);

  // ---------- The grounds ----------
  k.layer("grounds");
  const fz = 27; // the fountain
  const R = 12.5; // the drive's outer edge
  const r0 = 6.6;
  const ring = (a: number, b: number, y: number, t: Tone, seg = 56) => {
    k.m.use(t as typeof S.gravel);
    for (let i = 0; i < seg; i++) {
      const p = (i / seg) * Math.PI * 2;
      const q = ((i + 1) / seg) * Math.PI * 2;
      k.m.quad([Math.cos(q) * a, y, fz + Math.sin(q) * a], [Math.cos(q) * b, y, fz + Math.sin(q) * b], [Math.cos(p) * b, y, fz + Math.sin(p) * b], [Math.cos(p) * a, y, fz + Math.sin(p) * a]);
    }
  };
  ring(r0, R, 0.07, S.gravel);
  k.m.use(S.gravel).ground(-10.2, mz + 11.4, 10.2, fz - 9, 0.065);
  k.m.ground(-3.4, fz + R - 0.8, 3.4, 47, 0.065);
  // The motor court on the left, joined to the drive.
  k.m.ground(-34, 9.4, -13.4, 28.2, 0.062);
  k.m.ground(-13.6, 13.5, -9, 25, 0.058);
  for (const [x, z, w, d] of [[-34.2, 9.2, 20.8, 0.32], [-34.2, 9.2, 0.32, 19], [-34.2, 28.1, 20.4, 0.32]]) k.box(x, 0, z, w, 0.26, d, M, { bev: 0.04 });
  // Its stone edge, in short curved pieces.
  for (const rr of [r0, R]) for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    if (rr === R && ((x < -9.4 && z < 1 && z > -10) || (z < -9 && Math.abs(x) < 10.4) || (z > 0 && Math.abs(x) < 3.6))) continue;
    k.push(x, 0, fz + z, -a);
    k.box(-0.16, 0, -(rr * Math.PI) / 72 + 0.03, 0.32, 0.26, (rr * 2 * Math.PI) / 72 - 0.06, M, { bev: 0.04 });
    k.pop();
  }
  // Round the fountain: a ring of flowers and low hedge.
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    k.ball(Math.cos(a) * 5.9, 0.35, fz + Math.sin(a) * 5.9, 0.5, i % 5 === 0 ? { c: 0xf2587a, r: 0.8 } : i % 5 === 2 ? { c: 0xffffff, r: 0.8 } : S.hedge, 0.85);
  }
  // Clipped hedges in a pattern each side, with cones and statues.
  for (const s of [-1, 1]) {
    const bx = s > 0 ? 15.5 : -30.5;
    if (s < 0) {
      // (The cars stand between this garden and the wing.)
      const gz0 = 15.4;
      for (const [hx, hz, w, d] of [[0, 14, 15, 1.1], [0, 29, 15, 1.1], [0, 15.1, 1.1, 13.9], [13.9, 15.1, 1.1, 13.9], [3, 17, 4, 1], [3, 18, 1, 3], [8, 17, 4, 1], [11, 18, 1, 3], [3, 26, 4, 1], [3, 23, 1, 3], [8, 26, 4, 1], [11, 23, 1, 3]]) k.box(bx + hx, 0, hz + gz0, w, 0.95, d * 0.94, S.hedge, { bev: 0.14 });
      statue(k, bx + 7.5, 22 + gz0 - 0.6, 1.05);
      for (const [fx, fz2] of [[4.3, 18.3], [8.2, 18.3], [4.3, 23.2], [8.2, 23.2]]) {
        k.box(bx + fx, 0, fz2 + gz0 - 0.6, 2.4, 0.3, 2.4, S.soil, { bev: 0.04 });
        k.flowers(bx + fx + 0.2, 0.3, fz2 + gz0 - 0.4, 2.0, 2.0, 14, s < 0 ? [0xff5c7a, 0xffffff, 0xffc93c] : [0x8f63cc, 0xffffff]);
      }
    } else {
      // The pool: blue tiles, a stone edge, steps, loungers under parasols.
      const px = bx + 0.6;
      k.box(px, 0, 14, 16, 0.3, 14.6, S.stoneHi, { bev: 0.06 });
      k.box(px + 2.4, 0.02, 17.2, 11.2, 0.34, 8.2, { c: 0x49b7d8, r: 0.3 }, { bev: 0 });
      k.m.use({ c: 0x2fb2da, r: 0.05, p: 6 }).ground(px + 2.7, 17.5, px + 13.3, 25.1, 0.37);
      for (const [ex, ez, w, d] of [[2.2, 17, 11.6, 0.5], [2.2, 25.1, 11.6, 0.5], [2.2, 17, 0.5, 8.6], [13.3, 17, 0.5, 8.6]]) k.box(px + ex, 0.2, ez, w, 0.32, d, S.white, { bev: 0.06 });
      for (const q of [0, 0.7]) k.m.use(S.metal).torus(px + 11.2 + q, 0.5, 25.4, 0.55, 0.06, 18, 6);
      for (let i = 0; i < 3; i++) {
        const lx = px + 3 + i * 4;
        k.box(lx, 0.62, 14.6, 1.1, 0.16, 2.0, S.white, { bev: 0.05 });
        k.m.use(S.white).push(lx + 0.55, 0.7, 14.75).tilt(0.75).box(-0.55, 0, -1.1, 1.1, 0.16, 1.1, 0.05).pop();
        for (const q of [0.1, 0.9]) for (const w of [14.8, 16.3]) k.mid(lx + q, 0.3, w, 0.1, 0.36, 0.1, S.woodHi, { bev: 0 });
        if (i < 2) {
          k.cyl(lx + 2.4, 0.3, 15.4, 0.08, 3.4, S.woodHi, { seg: 8 });
          k.m.use(i ? S.white : S.blue).cyl(lx + 2.4, 3.3, 15.4, 1.7, 0.8, 12, 0.06);
        }
      }
      k.tap("water", [px + 2.7, 0, 17.5, px + 13.3, 0.6, 25.1]);
    }
  }
  for (const s of [-1, 1]) {
    for (let i = s < 0 ? 2 : 0; i < 4; i++) tree(k, s * (33.4 + (i % 2) * 0.6), 12.5 + i * 8.2, 0.92, "tall");
    if (s > 0) statue(k, s * 13.6, 14.2, 1.15);
    for (let i = 0; i < 3; i++) {
      const hx = s * (5.2 + i * 0) + 0;
      k.cyl(hx, 0, fz + R + 1.8 + i * 2.6, 0.9, 2.4, S.hedge, { seg: 14, top: 0.1 });
    }
    k.streetLamp(s * 13.4, fz + 9.5, 6);
    if (s > 0) k.streetLamp(s * 13.4, fz - 9.6, 6);
  }
  bench(k, 14.4, fz, -Math.PI / 2);
  // The wall and gates.
  k.layer("gates");
  const gz = 46;
  for (const s of [-1, 1]) {
    k.mid(s * 5.0, 0, gz, 2.2, 0.5, 2.2, M);
    k.mid(s * 5.0, 0.5, gz, 1.8, 5.4, 1.8, M, { bev: 0.08 });
    k.mid(s * 5.0, 5.9, gz, 2.3, 0.4, 2.3, M, { bev: 0.09 });
    k.mid(s * 5.0, 5.7, gz, 2.0, 0.2, 2.0, S.gold);
    k.ball(s * 5.0, 6.95, gz, 0.7, S.gold);
    // The leaves stand open.
    k.push(s * 4.1, 0, gz, s > 0 ? Math.PI / 2 + 0.5 : Math.PI / 2 - 0.5);
    for (let i = 0; i <= 8; i++) {
      const h = 3.6 + Math.sin((i / 8) * Math.PI * 0.5) * 1.2;
      k.mid(i * 0.46, 0.2, 0, 0.1, h, 0.1, S.iron, { bev: 0 });
      k.cyl(i * 0.46, 0.2 + h, 0, 0.13, 0.45, S.gold, { seg: 6, top: 0.01 });
    }
    for (const y of [0.4, 2.0, 3.4]) k.box(0, y, -0.06, 3.75, 0.14, 0.12, S.iron, { bev: 0 });
    k.m.use(S.gold).torus(1.85, 2.7, 0, 0.5, 0.07, 20, 6);
    k.pop();
    // Railings on a low wall out to the corners.
    const a = s > 0 ? 6.0 : -34.5;
    k.box(a, 0, gz - 0.35, 28.5, 1.1, 0.7, M, { bev: 0.07 });
    for (let i = 0; i <= 38; i++) {
      const px = a + 0.3 + i * 0.735;
      k.mid(px, 1.1, gz, 0.09, 2.2, 0.09, S.iron, { bev: 0 });
      k.cyl(px, 3.3, gz, 0.11, 0.34, S.gold, { seg: 5, top: 0.01 });
    }
    for (const y of [1.45, 3.0]) k.box(a, y, gz - 0.05, 28.5, 0.1, 0.1, S.iron, { bev: 0 });
    for (let i = 1; i <= 3; i++) {
      k.mid(s * (5.0 + i * 9.7), 0, gz, 1.2, 3.9, 1.2, M, { bev: 0.07 });
      k.ball(s * (5.0 + i * 9.7), 4.3, gz, 0.45, S.gold);
    }
    if (s > 0) for (let i = 0; i < 9; i++) k.ball(s * (8 + i * 3.1), 0.9, gz - 1.6, 1.0, S.hedge, 0.95);
  }
  const sign = { x: 0, y: P + ch + 0.06, z: pz + 1.36, w: 11.5, h: 0.92 };
  k.layer("front");
  k.box(sign.x - sign.w / 2 - 0.12, sign.y - 0.08, sign.z - 0.24, sign.w + 0.24, sign.h + 0.16, 0.18, S.gold, { bev: 0.04 });
  k.box(sign.x - sign.w / 2, sign.y, sign.z - 0.12, sign.w, sign.h, 0.12, S.white, { bev: 0.02 });
  k.tap("door", [-1.8, P, mz, 1.8, P + 4.4, mz + 0.8]);
  const out = done(k, names, {
    door: new Vector3(0, 0, mz + 12.4),
    foot: [-36, mz - D - 1, 36, gz + 1],
    radius: 38,
    pitch: 12,
    height: ly + 4.6,
    roof: new Vector3(-9.6, topY + 0.8, mz - 4),
    sign,
  });
  // Four cars in a line, noses out, turned a little towards you.
  supercars().forEach((c, i) => {
    const x = -31.2 + i * 4.95;
    c.group.position.set(x, 0.07, 18.2);
    c.group.userData.y = 0.07;
    c.group.rotation.order = "YXZ";
    c.group.rotation.y = -Math.PI / 2 + 0.3;
    c.group.updateMatrixWorld(true);
    out.group.add(c.group);
    out.sections[5]?.add(c.group);
    out.taps.push({ kind: "car", box: c.box.clone().applyMatrix4(c.group.matrixWorld), obj: c.group, act: c.act, actMs: c.ms });
  });
  const f = fountain(4.6, M, 2);
  f.group.position.set(0, 0, fz);
  out.group.add(f.group);
  out.sections[5]?.add(f.group);
  out.taps.push({ kind: "water", box: new (k.taps[0].box.constructor as typeof import("three").Box3)(new Vector3(-4, 0, fz - 4), new Vector3(4, 8, fz + 4)) });
  out.tick = (t) => f.tick(t);
  return out;
}
