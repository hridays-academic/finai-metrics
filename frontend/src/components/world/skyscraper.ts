// The skyscraper (phase 27, Part G): a tapered glass body that carries the
// sky in its panes, white ribs running to a lit crown, a detailed lobby on a
// plaza, and a helipad with a helicopter that comes and goes.
import { Group, Vector3 } from "three";
import { Kit, S, piece, type Tone } from "./kit";
import { PAT, type Surf } from "./mesher";
import { done, signBoard, type Built } from "./buildings";
import { bench, paint, tree, type P3 } from "./props";

/** The helicopter: a glass-nosed cabin, tail boom, skids, lights and two rotors. */
export function helicopter(): { group: Group; tick: (t: number) => void } {
  const red = paint(0xd8352a);
  const group = piece((k) => {
    // The cabin: rings from the nose back to the boom.
    const rings: P3[][] = [];
    for (const [x, r, y] of [[2.6, 0.05, 1.35], [2.35, 0.55, 1.4], [1.6, 0.98, 1.6], [0.5, 1.15, 1.75], [-0.8, 1.1, 1.8], [-1.7, 0.7, 1.95], [-2.3, 0.34, 2.1]] as const) {
      const ring: P3[] = [];
      for (let i = 0; i < 16; i++) {
        const a = -(i / 16) * Math.PI * 2;
        ring.push([x, y + Math.sin(a) * r, Math.cos(a) * r * 0.95]);
      }
      rings.push(ring);
    }
    k.m.use(red).loft(rings.slice(2), 0.4, true);
    k.m.use({ c: 0x16283a, r: 0.04, p: PAT.room }).loft(rings.slice(0, 3), 0.4, true);
    for (const s of [1, -1]) {
      k.m.use({ c: 0x16283a, r: 0.04, p: PAT.room }).box(-0.5, 1.7, s > 0 ? 1.02 : -1.1, 1.5, 0.75, 0.08, 0.02);
      k.box(-0.62, 0.95, s > 0 ? 1.06 : -1.1, 0.05, 1.6, 0.05, S.white, { bev: 0 });
      k.rod([-1.6, 0.12, s * 1.05], [1.9, 0.12, s * 1.05], 0.08, S.dark, 8);
      k.rod([1.9, 0.12, s * 1.05], [2.3, 0.35, s * 1.05], 0.08, S.dark, 8);
      for (const x of [-0.9, 1.0]) k.rod([x, 0.12, s * 1.05], [x, 0.95, s * 0.6], 0.06, S.dark, 6);
    }
    k.rod([-2.1, 2.1, 0], [-6.0, 2.45, 0], 0.28, red, 12);
    k.m.use(red).prism([[-6.2, 2.3], [-5.4, 2.4], [-6.1, 4.1], [-6.7, 4.1]], -0.07, 0.14);
    k.box(-5.6, 2.3, -1.0, 0.7, 0.1, 2.0, S.white, { bev: 0.03 });
    k.box(-1.2, 2.8, -0.5, 1.9, 0.45, 1.0, S.white, { bev: 0.14 });
    k.cyl(-0.2, 3.2, 0, 0.12, 0.6, S.dark, { seg: 10 });
    k.m.use({ c: 0xff3a28, r: 0.3, g: 0xff3a28, at: 0.1 }).ball(-6.4, 4.2, 0, 0.12);
    k.m.use({ c: 0xfff4d0, r: 0.3, g: 0xfff0c0, at: 0.2 }).ball(1.9, 0.75, 0, 0.18);
  });
  const rotor = piece((k) => {
    for (let i = 0; i < 4; i++) k.push(0, 0, 0, (i * Math.PI) / 2).box(0.1, 0, -0.17, 4.2, 0.06, 0.34, S.dark, { bev: 0.01 }).pop();
    k.cyl(0, -0.08, 0, 0.24, 0.2, S.steel, { seg: 12 });
  });
  rotor.position.set(-0.2, 3.8, 0);
  const tail = piece((k) => {
    for (let i = 0; i < 3; i++) k.m.use(S.dark).push(0, 0, 0).tilt(0, (i * Math.PI * 2) / 3).box(0, -0.06, -0.02, 0.75, 0.12, 0.04, 0).pop();
  });
  tail.position.set(-6.2, 3.1, 0.2);
  group.add(rotor, tail);
  return {
    group,
    tick: (t) => {
      rotor.rotation.y = t * 21;
      tail.rotation.z = t * 26;
    },
  };
}

export function skyscraper(withHeli = true): Built {
  const k = new Kit(83);
  const names = ["base", "s0", "s1", "s2", "s3", "crown", "out"];
  const g0 = 0.45;
  const lob = 8.4;
  const W = 21;
  const x0 = -W / 2;
  const x1 = W / 2;
  const z0 = -W / 2;
  const z1 = W / 2;
  k.layer("base");
  k.pad(x0, z0, x1, z1, { spread: 3.5, k: 0.6, y: g0 + 0.03 });
  k.box(-17, 0, -15, 34, g0, 34, S.paving, { bev: 0.06 });
  // The lobby: three storeys of clear glass, marble floor, a lit core with
  // lifts, a long desk, hanging lights.
  k.box(x0 + 0.4, g0, z0 + 0.4, W - 0.8, 0.08, W - 0.8, S.marble, { bev: 0 });
  k.box(-6, g0, z0 + 3, 12, lob, 9, { c: 0xecd9b2, r: 0.5, g: 0x8a5f26, at: 0.25, p: PAT.marble }, { bev: 0 });
  for (let i = 0; i < 4; i++) k.box(-4.9 + i * 2.6, g0, z0 + 12, 1.9, 3.6, 0.14, S.brass, { bev: 0.02 });
  k.box(-3.6, g0, z1 - 6, 7.2, 1.5, 1.0, S.blueDark, { bev: 0.06 });
  k.box(-3.8, g0 + 1.5, z1 - 6.2, 7.6, 0.16, 1.4, S.marble);
  for (let i = 0; i < 5; i++) {
    const lx = -6.4 + i * 3.2;
    k.rod([lx, g0 + lob, z1 - 3.4], [lx, g0 + lob - 2 - (i % 2), z1 - 3.4], 0.03, S.brass, 4);
    k.m.use({ c: 0xfff2d0, r: 0.3, g: 0xffc870, at: 0.12 }).ball(lx, g0 + lob - 2.3 - (i % 2), z1 - 3.4, 0.36);
  }
  const wallGlass = (a: P3, b: P3, y: number, h: number) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.round(len / 2.6);
    k.g.use({ c: 0xc4e2f0, r: 0.04, g: 0xffc87a, at: 0.25 }).quad([a[0], y, a[2]], [b[0], y, b[2]], [b[0], y + h, b[2]], [a[0], y + h, a[2]]);
    for (let i = 0; i <= n; i++) k.mid(a[0] + ((b[0] - a[0]) * i) / n, y, a[2] + ((b[2] - a[2]) * i) / n, 0.13, h, 0.13, S.steel, { bev: 0 });
    for (const q of [0.4, 0.75]) k.rod([a[0], y + h * q, a[2]], [b[0], y + h * q, b[2]], 0.06, S.steel, 4);
  };
  const e = 1.1;
  wallGlass([x0 + e, 0, z1 - e], [-2.6, 0, z1 - e], g0, lob);
  wallGlass([2.6, 0, z1 - e], [x1 - e, 0, z1 - e], g0, lob);
  wallGlass([-2.6, 0, z1 - e], [2.6, 0, z1 - e], g0 + 4.6, lob - 4.6);
  wallGlass([x1 - e, 0, z1 - e], [x1 - e, 0, z0 + e], g0, lob);
  wallGlass([x0 + e, 0, z0 + e], [x0 + e, 0, z1 - e], g0, lob);
  // A turning door between two glazed leaves, under a wide canopy.
  k.m.use(S.brass).lathe(0, g0, z1 - e, [[1.6, 4.2, 1, 0], [1.6, 4.5, 1, 0], [0, 4.6, 0, 1]], 26);
  k.g.use({ c: 0xc4e2f0, r: 0.04, g: 0xffc87a, at: 0.25 }).lathe(0, g0, z1 - e, [[1.55, 0.05, 1, 0], [1.55, 4.2, 1, 0]], 26);
  for (let i = 0; i < 4; i++) k.push(0, g0, z1 - e, 0.4 + (i * Math.PI) / 2).box(0.05, 0.05, -0.05, 1.4, 4.1, 0.1, S.brass, { bev: 0 }).pop();
  for (const s of [-1, 1]) k.box(s > 0 ? 1.7 : -2.6, g0, z1 - e - 0.08, 0.9, 4.6, 0.16, S.brass, { bev: 0.03 });
  k.box(-6.2, g0 + 4.9, z1 - e, 12.4, 0.34, 5.4, S.white, { bev: 0.09 });
  k.box(-6.0, g0 + 4.84, z1 - e + 0.2, 12.0, 0.08, 5.0, { c: 0xfff0cc, r: 0.4, g: 0xffc870, at: 0.14 }, { bev: 0 });
  for (const s of [-1, 1]) k.cyl(s * 5.4, g0, z1 + 3.6, 0.22, 4.9, S.white, { seg: 14 });
  // Slanted white legs carry the tower over its lobby.
  for (const s of [-1, 1]) for (const q of [-1, 1]) for (const d of [0, 1]) {
    const cx = s * (W / 2 - 0.4);
    const cz = q * (W / 2 - 0.4);
    k.rod([cx, g0, cz], [d ? cx - s * 5 : cx, g0 + lob, d ? cz : cz - q * 5], 0.42, S.white, 12);
  }
  k.box(x0 - 0.3, g0 + lob, z0 - 0.3, W + 0.6, 0.8, W + 0.6, S.white, { bev: 0.1 });

  // ---------- The glass body ----------
  const glassS: Surf = { c: 0x2f78b4, r: 0.04, p: PAT.curtain };
  const y0 = g0 + lob + 0.8;
  const H = 74;
  const half = (y: number) => {
    // Narrowing gently, then faster near the top.
    const t = y / H;
    return (W / 2) * (1 - 0.2 * t - 0.26 * t * t * t);
  };
  const cut = 0.2; // the corners are cut flat
  const ring = (y: number): P3[] => {
    const h = half(y);
    const c = h * (1 - cut * (0.55 + 0.9 * (y / H)));
    return [[-c, y0 + y, h], [c, y0 + y, h], [h, y0 + y, c], [h, y0 + y, -c], [c, y0 + y, -h], [-c, y0 + y, -h], [-h, y0 + y, -c], [-h, y0 + y, c]];
  };
  const lifts = [0, 20.8, 41.6, 60.8, H];
  for (let s = 0; s < 4; s++) {
    k.layer(`s${s}`);
    const n = 3;
    const rings = Array.from({ length: n + 1 }, (_, i) => ring(lifts[s] + ((lifts[s + 1] - lifts[s]) * i) / n));
    k.m.use(glassS);
    for (let i = 0; i < n; i++)
      for (let c = 0; c < 8; c++) {
        const d = (c + 1) % 8;
        k.m.quad(rings[i][c], rings[i][d], rings[i + 1][d], rings[i + 1][c]);
      }
    // White ribs up every corner edge and two up each face.
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 8; c++) k.rod(rings[i][c], rings[i + 1][c], 0.26, S.white, 8);
      for (let f = 0; f < 4; f++)
        for (const q of [0.333, 0.667]) {
          const at = (r: P3[]): P3 => {
            const a = r[f * 2];
            const b = r[f * 2 + 1];
            return [a[0] + (b[0] - a[0]) * q, a[1], a[2] + (b[2] - a[2]) * q];
          };
          k.rod(at(rings[i]), at(rings[i + 1]), 0.17, S.white, 6);
        }
    }
    // A band where each lift meets the next: a lit sky garden.
    if (s < 3) {
      const h = half(lifts[s + 1]);
      k.box(-h - 0.35, y0 + lifts[s + 1] - 0.35, -h * 0.86, h * 2 + 0.7, 0.7, h * 1.72, S.white, { bev: 0.09 });
      k.box(-h * 0.86, y0 + lifts[s + 1] - 0.35, -h - 0.35, h * 1.72, 0.7, h * 2 + 0.7, S.white, { bev: 0.09 });
      k.box(-h * 0.84, y0 + lifts[s + 1] - 0.12, h + 0.3, h * 1.68, 0.24, 0.12, { c: 0xfff0c8, r: 0.4, g: 0xffc060, at: 0.25 }, { bev: 0 });
      k.box(h + 0.3, y0 + lifts[s + 1] - 0.12, -h * 0.84, 0.12, 0.24, h * 1.68, { c: 0xfff0c8, r: 0.4, g: 0xffc060, at: 0.25 }, { bev: 0 });
    }
  }
  // ---------- The crown ----------
  k.layer("crown");
  const top = y0 + H;
  const th = half(H);
  k.box(-th - 0.3, top, -th - 0.3, th * 2 + 0.6, 0.7, th * 2 + 0.6, S.white, { bev: 0.1 });
  // Fins of different heights, lit from below, open in the middle for the pad.
  const fins = 9;
  for (let f = 0; f < 4; f++) {
    k.push(0, top + 0.7, 0, (f * Math.PI) / 2);
    for (let i = 0; i < fins; i++) {
      const u = (i / (fins - 1)) * 2 - 1;
      const h = 2.2 + 3.4 * Math.abs(u) ** 1.5;
      k.box(u * th - 0.13, 0, th - 0.2, 0.26, h, 0.55, S.white, { bev: 0.04 });
      if (i < fins - 1) k.m.use({ c: 0xfff2cc, r: 0.3, g: 0xffb84a, at: 0.22 }).box(u * th + 0.2, 0.05, th - 0.05, (th * 2) / (fins - 1) - 0.4, h * 0.62, 0.12, 0);
    }
    k.pop();
  }
  k.cyl(0, top + 0.7, 0, 1.6, 4.6, S.steel, { seg: 20 });
  const padY = top + 5.3;
  k.cyl(0, padY - 0.7, 0, 2.0, 0.7, S.white, { seg: 30, top: 5.0 });
  k.cyl(0, padY, 0, 5.2, 0.3, S.dark, { seg: 40 });
  k.m.use({ c: 0xf5c93a, r: 0.6 }).lathe(0, padY + 0.31, 0, [[4.2, 0, 0, 1], [3.8, 0, 0, 1]], 40);
  for (const [hx, w, d] of [[-1.3, 0.55, 3.4], [0.75, 0.55, 3.4]]) k.box(hx, padY + 0.29, -d / 2, w, 0.04, d, { c: 0xf5c93a, r: 0.6 }, { bev: 0 });
  k.box(-0.9, padY + 0.29, -0.28, 1.8, 0.04, 0.56, { c: 0xf5c93a, r: 0.6 }, { bev: 0 });
  for (let i = 0; i < 12; i++) k.m.use({ c: 0xffe9b0, r: 0.3, g: 0xffb040, at: 0.2 }).ball(Math.cos((i / 12) * 6.283) * 5.0, padY + 0.36, Math.sin((i / 12) * 6.283) * 5.0, 0.16, 0.16, 0.16, 8, 6);
  k.cyl(-th + 0.6, top + 0.7, -th + 0.6, 0.2, 13, S.white, { seg: 10, top: 0.05 });
  k.m.use({ c: 0xff4a38, r: 0.3, g: 0xff3a28, at: 0.1 }).ball(-th + 0.6, top + 13.9, -th + 0.6, 0.3);
  // ---------- The plaza ----------
  k.layer("out");
  const sign = { x: 0, y: g0 + 5.4, z: z1 + 4.6, w: 10.4, h: 1.7 };
  signBoard(k, sign, 0);
  k.push(0, g0, 0);
  for (const s of [-1, 1]) {
    k.box(s > 0 ? 8.6 : -14.6, 0, z1 + 3.2, 6, 0.8, 2.4, S.marble, { bev: 0.07 });
    k.m.use(S.water).ground(s > 0 ? 9.0 : -14.2, z1 + 3.6, s > 0 ? 14.2 : -9.0, z1 + 5.2, 0.82);
    for (let i = 0; i < 4; i++) k.cyl((s > 0 ? 9.8 : -13.4) + i * 1.2, 0.8, z1 + 4.4, 0.07, 1.2, { c: 0xdff3ff, r: 0.1, g: 0x2a4a62, at: 0 }, { seg: 6, top: 0.02 });
    tree(k, s * 14.8, z1 - 3, 0.95, "birch");
    tree(k, s * 14.8, z1 - 11, 0.95, "birch");
    bench(k, s * 13.0, z1 - 7, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  k.pop();
  k.streetLamp(-7.2, z1 + 7, 7);
  k.streetLamp(7.2, z1 + 7, 7);
  k.tap("door", [-1.6, g0, z1 - 2.6, 1.6, g0 + 4.6, z1 + 0.6]);
  const out = done(k, names, { door: new Vector3(0, 0, z1 + 7.6), foot: [-17.4, -15.4, 17.4, 19.4], radius: 36, pitch: 5, height: padY + 8, roof: new Vector3(0, padY + 0.3, 0), sign });
  const h = helicopter();
  out.group.add(h.group);
  h.group.visible = withHeli;
  // It lands, rests, lifts off and circles once (a 22 second loop).
  if (withHeli)
    out.tick = (t) => {
      const q = (t % 22) / 22;
      const lift = q < 0.34 ? 0 : q < 0.46 ? (q - 0.34) / 0.12 : q < 0.88 ? 1 : 1 - (q - 0.88) / 0.12;
      const s = lift * lift * (3 - 2 * lift);
      const a = q < 0.4 ? 0 : q > 0.94 ? Math.PI * 2 : ((q - 0.4) / 0.54) * Math.PI * 2;
      h.group.position.set(Math.sin(a) * 17 * s, padY + 0.3 + s * 5 + Math.sin(t * 1.7) * 0.2 * s, (Math.cos(a) - 1) * -12 * s);
      h.group.rotation.set(0, -a + 0.5, -0.12 * s);
      h.tick(s > 0.01 ? t : t * 0.25);
    };
  h.group.position.set(0, padY + 0.3, 0);
  h.group.rotation.y = 0.5;
  return out;
}

export const GLASS_TONE: Tone = { c: 0x2f78b4, r: 0.04, p: PAT.curtain };
