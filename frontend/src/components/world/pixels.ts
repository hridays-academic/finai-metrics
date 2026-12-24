// Phase 28: the pixel art on every surface. Each picture is 64 x 64, drawn
// here by hand-written rules from a small palette, 16 pixels to one unit (a
// toy brick is one or two units). The shader keeps every pixel's edge sharp
// at any distance (materials.ts, `pix`), so the look is retro and the screen
// is not.
//
// Most pictures are shades: 128 means "the surface's own colour", so one
// brick picture serves red, tan and pale brick. The last ones are in full
// colour (rooms, shelves, posters) and fill a pane from corner to corner.
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";

export const PIX = {
  toy: 0, // smooth toy brick with fine seams
  brick: 1,
  wood: 2,
  grass: 3, // studded
  asphalt: 4,
  water: 5,
  tiles: 6,
  leaf: 7,
  paving: 8,
  marble: 9,
  gravel: 10,
  tin: 11,
  blocks: 12, // cut stone
  field: 13,
  room: 14, // four rooms, by day and by night
  goods: 18, // three shelves of goods
  poster: 21, // four posters
} as const;
const COUNT = 25;
const N = 64;

type RGB = readonly [number, number, number];
type Put = (x: number, y: number, c: number | RGB) => void;

/** A repeatable chance for a pixel or a brick. */
const h = (x: number, y: number, s = 0) => {
  let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
const wrap = (v: number) => ((v % N) + N) % N;

/** A shade, a little cooler when dark and warmer when light, as a painter would. */
const shade = (k: number): RGB => {
  const d = k - 1;
  return [128 * (k + d * 0.06), 128 * k, 128 * (k - d * 0.1)];
};

function shades(draw: (x: number, y: number) => number) {
  return (put: Put) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) put(x, y, shade(draw(x, y)));
  };
}

const hex = (c: number): RGB => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

const draw: ((put: Put) => void)[] = [];

// (y grows upwards in every picture.)

draw[PIX.toy] = shades((x, y) => {
  // Bricks 2 long and 1 high, seams one pixel wide, a lit top edge.
  const row = y >> 4;
  const bx = wrap(x + (row % 2) * 16);
  const fy = y % 16;
  const fx = bx % 32;
  if (fy === 0) return 0.87;
  if (fx === 0) return 0.91;
  if (fy === 15) return 1.07;
  if (fx === 1 && fy < 15) return 1.03;
  const tone = 0.985 + 0.03 * h(bx >> 5, row, 3);
  return tone + (h(x, y, 1) > 0.965 ? -0.035 : 0);
});

draw[PIX.brick] = shades((x, y) => {
  const row = y >> 3;
  const bx = wrap(x + (row % 2) * 8);
  const fy = y % 8;
  const fx = bx % 16;
  if (fy === 0 || fx === 0) return h(x, y, 5) > 0.7 ? 1.32 : 1.24; // pale mortar
  const id = h(bx >> 4, row, 9);
  let k = [0.8, 0.92, 0.98, 1.04, 1.13][Math.floor(id * 4.99)];
  if (fy === 7) k *= 1.13;
  else if (fy === 1) k *= 0.8;
  else if (fx === 15) k *= 0.87;
  else if (fx === 1) k *= 1.08;
  const q = h(x, y, 2);
  if (q > 0.93) k *= 0.87;
  else if (q < 0.05) k *= 1.09;
  return k;
});

draw[PIX.wood] = shades((x, y) => {
  // Boards run up the picture, each with its own grain; a knot here and there.
  const b = x >> 4;
  const fx = x % 16;
  if (fx === 0) return 0.6;
  if (fx === 15) return 0.84;
  const wave = Math.round(Math.sin((y + b * 23) * 0.098) * 1.4);
  const line = h((fx + wave) >> 1, b, 11);
  let k = [0.86, 0.96, 1.02, 1.08][Math.floor(line * 3.99)] * (0.95 + 0.1 * h(b, 1, 4));
  if (h(fx + wave, y >> 2, b) > 0.93) k *= 0.85;
  const kx = 7 + (b % 3);
  const ky = 12 + b * 13;
  const d = Math.hypot(fx - kx, (y - ky) * 0.6);
  if (d < 1.2) return 0.58;
  if (d < 2.6) return 0.8;
  if (fx === 1) k *= 1.08;
  if ((y + b * 21) % 64 === 0) return 0.66; // where two boards meet
  return k;
});

draw[PIX.grass] = shades((x, y) => {
  // A stud in each square unit, lit from the top left, on mown turf.
  const cx = (x % 16) - 7.5;
  const cy = (y % 16) - 7.5;
  const d = Math.hypot(cx, cy);
  const q = h(x, y, 21);
  const turf = q > 0.88 ? 1.13 : q < 0.13 ? 0.87 : q > 0.72 ? 1.05 : 1;
  if (d < 4.7) return (d > 3.6 ? (cy - cx > 1 ? 1.24 : cy - cx < -2 ? 0.88 : 1.08) : 1.1) * (0.97 + 0.03 * turf);
  const e = Math.hypot(cx - 1.3, cy + 1.3);
  if (e < 4.9) return 0.74;
  return turf * (0.97 + 0.05 * h(x >> 4, y >> 4, 2));
});

draw[PIX.asphalt] = shades((x, y) => {
  const q = h(x, y, 31);
  let k = q > 0.95 ? 1.26 : q > 0.8 ? 1.07 : q < 0.1 ? 0.87 : 1;
  // A mended patch and a crack.
  if (x > 36 && x < 56 && y > 10 && y < 22) k *= x === 37 || x === 55 || y === 11 || y === 21 ? 0.84 : 0.93;
  const c = Math.round(20 + Math.sin(y * 0.31) * 3 + Math.sin(y * 0.83) * 1.6);
  if (x === c && y > 26 && y < 58) k = 0.68;
  return k;
});

draw[PIX.water] = shades((x, y) => {
  const a = Math.sin(((x + 6 * Math.sin((y / N) * Math.PI * 4)) / N) * Math.PI * 4) + Math.sin(((x * 2 + y * 3) / N) * Math.PI * 2) * 0.7;
  const k = Math.round((a + h(x >> 2, y >> 1, 3) * 0.7) * 2) / 2;
  return k > 1.4 ? 1.55 : k > 0.9 ? 1.2 : k > -0.4 ? 1 : k > -1 ? 0.9 : 0.8;
});

draw[PIX.tiles] = shades((x, y) => {
  // Round-ended tiles in overlapping rows, each a touch different.
  const row = y >> 3;
  const bx = wrap(x + (row % 2) * 4);
  const fx = (bx % 8) - 3.5;
  const fy = y % 8;
  const edge = Math.abs(fx) > 2.6 ? 2 : Math.abs(fx) > 1.6 ? 1 : 0;
  if (fy < edge) return 0.6;
  if (fy === edge) return 1.2;
  if (Math.abs(fx) > 3) return 0.74;
  const id = h(bx >> 3, row, 6);
  return [0.86, 0.95, 1, 1.06][Math.floor(id * 3.99)] * (fy > 6 ? 0.8 : fy > 4 ? 0.94 : 1);
});

draw[PIX.leaf] = (put) => {
  // Leaves laid over each other, back ones first and darkest.
  const k = new Array<number>(N * N).fill(0.7);
  const set = (x: number, y: number, v: number) => (k[wrap(y) * N + wrap(x)] = v);
  for (let i = 0; i < 620; i++) {
    const t = i / 620;
    const x = Math.floor(h(i, 1, 70) * N);
    const y = Math.floor(h(i, 2, 70) * N);
    const v = 0.76 + t * 0.32 + (h(i, 3, 70) - 0.5) * 0.12;
    const s = h(i, 4, 70) > 0.5 ? 1 : -1;
    // A small slanted leaf: lit tip, darker stalk end.
    set(x, y, v * 0.86);
    set(x + s, y, v);
    set(x + s, y + 1, v);
    set(x + 2 * s, y + 1, v * 1.05);
    if (t > 0.55) set(x + 2 * s, y + 2, v * 1.2);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) put(x, y, shade(k[y * N + x]));
};

draw[PIX.paving] = shades((x, y) => {
  const fx = x % 32;
  const fy = y % 32;
  if (fx === 0 || fy === 0) return 0.72;
  if (fx === 31 || fy === 31) return 1.07;
  if (fx === 1 || fy === 1) return 0.92;
  const id = h(x >> 5, y >> 5, 14);
  const q = h(x, y, 15);
  return (0.95 + 0.08 * id) * (q > 0.95 ? 0.88 : q < 0.05 ? 1.07 : 1);
});

draw[PIX.marble] = (put) => {
  const k = Array.from({ length: N * N }, (_, i) => 1 + (h(i % N, i >> 6, 2) > 0.94 ? -0.02 : 0));
  for (let v = 0; v < 5; v++) {
    let x = h(v, 1, 40) * N;
    let y = h(v, 2, 40) * N;
    let a = 0.7 + h(v, 3, 40) * 0.5;
    for (let s = 0; s < 90; s++) {
      a += (h(v, s, 41) - 0.5) * 0.7;
      x += Math.cos(a);
      y += Math.sin(a);
      const i = wrap(Math.round(y)) * N + wrap(Math.round(x));
      k[i] = v < 2 ? 0.76 : 0.87;
      if (v < 2) k[wrap(Math.round(y)) * N + wrap(Math.round(x) + 1)] = 0.9;
    }
  }
  // Fine joints: slabs two units high.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) put(x, y, shade(k[y * N + x] * (y % 32 === 0 ? 0.86 : y % 32 === 31 ? 1.04 : 1)));
};

draw[PIX.gravel] = shades((x, y) => {
  const gx = x >> 2;
  const gy = y >> 2;
  const d = Math.hypot((x % 4) - 1.4 - h(gx, gy, 1), (y % 4) - 1.4 - h(gx, gy, 2));
  const id = h(gx, gy, 3);
  return d > 1.7 ? 0.78 : (0.9 + 0.24 * id) * (y % 4 === 3 ? 1.08 : 1);
});

draw[PIX.tin] = shades((x, y) => {
  const k = [0.72, 0.88, 1.02, 1.18, 1.26, 1.1, 0.96, 0.82][x % 8];
  const q = h(x >> 1, y >> 1, 17);
  if (y % 32 === 0) return k * 0.78; // where two sheets overlap
  return k * (q > 0.96 ? 0.82 : 1);
});

draw[PIX.blocks] = shades((x, y) => {
  const row = y >> 4;
  const bx = wrap(x + (row % 2) * 16);
  const fx = bx % 32;
  const fy = y % 16;
  if (fy === 0 || fx === 0) return 0.74;
  if (fy === 15 || fx === 1) return 1.1;
  if (fy === 1 || fx === 31) return 0.9;
  const q = h(x, y, 19);
  return (0.95 + 0.09 * h(bx >> 5, row, 18)) * (q > 0.95 ? 0.92 : 1);
});

draw[PIX.field] = shades((x, y) => {
  const fx = x % 16;
  const k = [0.7, 0.72, 0.8, 0.92, 1.02, 1.1, 1.16, 1.16, 1.16, 1.12, 1.06, 1, 0.94, 0.86, 0.78, 0.72][fx];
  const q = h(x, y, 23);
  return k * (q > 0.86 ? 1.14 : q < 0.12 ? 0.86 : 1);
});

// ---------- In full colour ----------

const rect = (put: Put, x0: number, y0: number, x1: number, y1: number, c: number | RGB) => {
  const v = typeof c === "number" ? hex(c) : c;
  for (let y = Math.max(0, y0); y < Math.min(N, y1); y++) for (let x = Math.max(0, x0); x < Math.min(N, x1); x++) put(x, y, v);
};

// Rooms seen through a window: a back wall, something hanging, someone's things.
const ROOMS = [
  { wall: 0xe9c48c, low: 0xb98a56, curtain: 0xd8534a, thing: 0 },
  { wall: 0x9fc3b4, low: 0x5f8c7c, curtain: 0xf0e2c0, thing: 1 },
  { wall: 0xf0b8a0, low: 0xb87860, curtain: 0x4f7fd0, thing: 2 },
  { wall: 0xc9b8dc, low: 0x8a78a8, curtain: 0xf2c75c, thing: 3 },
];
ROOMS.forEach((r, i) => {
  draw[PIX.room + i] = (put) => {
    rect(put, 0, 0, N, N, r.wall);
    for (let x = 0; x < N; x += 8) rect(put, x, 20, x + 1, N, shadeOf(r.wall, 0.93));
    rect(put, 0, 0, N, 18, r.low);
    rect(put, 0, 18, N, 20, 0xf6ecd8);
    // The far corners are darker.
    for (let y = 0; y < N; y++) for (let x = 0; x < 5; x++) if ((x + y) % 2 === 0 || x < 3) put(x, y, hex(shadeOf(r.wall, 0.72)));
    if (r.thing === 0) {
      rect(put, 22, 30, 42, 46, 0x6a4a34);
      rect(put, 24, 32, 40, 44, 0x8ec6ea);
      rect(put, 24, 32, 40, 36, 0x5fa85a);
    } else if (r.thing === 1) {
      rect(put, 18, 12, 46, 40, 0x7a5638);
      for (const y of [14, 23, 32]) for (let b = 0; b < 8; b++) rect(put, 20 + b * 3, y, 22 + b * 3, y + 5 + (b % 3), [0xd8534a, 0x3f73c8, 0xe8b64a, 0x4f9a62][(b + y) % 4]);
    } else if (r.thing === 2) {
      rect(put, 30, 18, 33, 30, 0x5a4030);
      rect(put, 25, 30, 38, 38, 0xffe08a);
      rect(put, 14, 14, 26, 22, 0x4f8a5a);
      rect(put, 17, 22, 23, 32, 0x6cb06a);
    } else {
      rect(put, 20, 30, 44, 50, 0xf4efe2);
      rect(put, 31, 38, 33, 48, 0x33333f);
      rect(put, 31, 38, 39, 40, 0x33333f);
      rect(put, 20, 30, 44, 32, 0x8a6a4a);
    }
    // The curtains, tied back.
    for (let y = 0; y < N; y++) {
      const w = y > 40 ? 13 : y > 24 ? 9 : 7;
      for (let x = 0; x < w; x++) {
        const c = hex(shadeOf(r.curtain, x % 4 === 0 ? 0.74 : x % 4 === 2 ? 1.1 : 0.96));
        put(x, y, c);
        put(N - 1 - x, y, c);
      }
    }
    rect(put, 0, 58, N, N, shadeOf(r.curtain, 0.86));
    for (let x = 0; x < N; x += 6) rect(put, x, 55, x + 4, 58, shadeOf(r.curtain, 0.98));
  };
});
function shadeOf(c: number, k: number): number {
  const [r, g, b] = hex(c).map((v) => Math.min(255, Math.round(v * k)));
  return (r << 16) | (g << 8) | b;
}

/** The shelves and one poster follow the day's trade (world/trade.ts). */
export function drawShelves(makes: "packets" | "sweets" | "toys"): void {
  goods = makes;
}
let goods: "packets" | "sweets" | "toys" = "packets";

// Shelves: three boards with packets, tins, jars and boxes.
for (let i = 0; i < 3; i++)
  draw[PIX.goods + i] = (put) => {
    if (goods !== "packets") return goods === "sweets" ? sweetShelf(put, i) : toyShelf(put, i);
    const back = [0x6e4c32, 0x54708c, 0x7a4038][i];
    rect(put, 0, 0, N, N, back);
    const colours = [0xe8432e, 0x2f6fe0, 0xf4b83a, 0x3f9a5a, 0xf4f1e6, 0x9a5cc0, 0xf08a3c, 0x2ea8a0];
    for (let s = 0; s < 3; s++) {
      const y = 2 + s * 21;
      rect(put, 0, y - 2, N, y, 0xd9a866);
      rect(put, 0, y - 2, N, y - 1, 0x9a6c3e);
      let x = 2;
      let n = 0;
      while (x < N - 7) {
        const q = h(n + s * 9, i, 50);
        const c = colours[Math.floor(h(n, s, i + 51) * 7.99)];
        const w = q > 0.66 ? 9 : q > 0.33 ? 7 : 6;
        const t = q > 0.66 ? 14 : q > 0.33 ? 11 : 16;
        rect(put, x, y, x + w, y + t, c);
        rect(put, x, y, x + 1, y + t, shadeOf(c, 1.25));
        rect(put, x + w - 1, y, x + w, y + t, shadeOf(c, 0.7));
        if (q > 0.66) {
          rect(put, x + 2, y + 4, x + w - 2, y + 9, 0xfdf6e0); // a label
          rect(put, x + 3, y + 6, x + w - 3, y + 7, shadeOf(c, 0.8));
        } else if (q > 0.33) {
          rect(put, x, y + t - 2, x + w, y + t, 0xd8d8dc); // a tin's lid
          rect(put, x, y + 4, x + w, y + 7, 0xfdf6e0);
        } else {
          rect(put, x + 1, y + t, x + w - 1, y + t + 2, 0x4a3a30); // a bottle's cap
          rect(put, x + 1, y + 5, x + w - 1, y + 9, 0xfdf6e0);
        }
        x += w + 1;
        n++;
      }
    }
  };

/** A round thing on a shelf, lit from the top left. */
const round = (put: Put, cx: number, cy: number, r: number, c: number) => {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 1) put(cx + x, cy + y, hex(shadeOf(c, x - y < -r * 0.6 ? 1.3 : x - y > r * 0.8 ? 0.72 : 1)));
};
const boards = (put: Put, back: number, each: (y: number, s: number) => void) => {
  rect(put, 0, 0, N, N, back);
  for (let s = 0; s < 3; s++) {
    rect(put, 0, s * 21, N, 2 + s * 21, 0xd9a866);
    rect(put, 0, s * 21, N, 1 + s * 21, 0x9a6c3e);
    each(2 + s * 21, s);
  }
};

// Sweets: jars with chocolates in them, boxes with ribbons, and small heaps.
const sweetShelf = (put: Put, i: number) =>
  boards(put, [0x5a3a2c, 0x2c5a50, 0x7c4a50][i], (y, s) => {
    for (let x = 2, n = 0; x < N - 9; n++) {
      const q = h(n + s * 9, i, 70);
      const c = [0x2fa58a, 0xe8a0ae, 0xf4d08a, 0xc9583f, 0x8a5fae][Math.floor(h(n, s, i + 71) * 4.99)];
      if (q > 0.6) {
        rect(put, x, y, x + 9, y + 12, 0xd6e8ea); // a glass jar
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) round(put, x + 2 + a * 2 + (b % 2), y + 2 + b * 3, 1, [0x6a3d22, c, 0x8a5230][(a + b) % 3]);
        rect(put, x + 1, y + 12, x + 8, y + 15, c);
        x += 11;
      } else if (q > 0.25) {
        rect(put, x, y, x + 11, y + 8, 0x6a3d22); // a box with a ribbon
        rect(put, x, y + 6, x + 11, y + 10, 0xf6ead0);
        rect(put, x + 5, y, x + 7, y + 10, c);
        rect(put, x + 3, y + 10, x + 9, y + 12, c);
        x += 13;
      } else {
        for (const [a, b] of [[1, 1], [4, 1], [7, 1], [2, 4], [6, 4], [4, 7]]) round(put, x + a, y + b, 1, a % 2 ? 0x7c4a2a : 0xa06a3c); // a heap
        x += 11;
      }
    }
  });

// Toys: balls, dice, packs of cards and boxes with a picture.
const toyShelf = (put: Put, i: number) =>
  boards(put, [0x7a4a30, 0x35506e, 0x6e3a34][i], (y, s) => {
    for (let x = 2, n = 0; x < N - 9; n++) {
      const q = h(n + s * 9, i, 80);
      const c = [0xee7d22, 0x2f9a8a, 0xf4c23a, 0xd8e4ee, 0x8a5cc4][Math.floor(h(n, s, i + 81) * 4.99)];
      if (q > 0.72) {
        round(put, x + 5, y + 5, 5, c); // a ball with a band
        rect(put, x + 1, y + 4, x + 10, y + 6, 0xfdf6e0);
        x += 12;
      } else if (q > 0.46) {
        rect(put, x, y, x + 8, y + 8, 0xfdf6e0); // a dice
        for (const [a, b] of [[1, 1], [5, 5], [3, 3]]) rect(put, x + a, y + b, x + a + 2, y + b + 2, 0x8c3b22);
        x += 10;
      } else if (q > 0.22) {
        rect(put, x, y, x + 7, y + 12, 0xfdf6e0); // a pack of cards
        for (let k = -2; k <= 2; k++) rect(put, x + 3 - (2 - Math.abs(k)), y + 6 + k, x + 4 + (2 - Math.abs(k)), y + 7 + k, 0xee7d22);
        x += 9;
      } else {
        rect(put, x, y, x + 12, y + 14, c); // a box with a picture
        rect(put, x + 2, y + 3, x + 10, y + 10, 0xfdf6e0);
        round(put, x + 6, y + 6, 2, shadeOf(c, 0.7));
        x += 14;
      }
    }
  });

// Posters: pictures, never names.
const poster = (put: Put, paper: number, ink: number) => {
  rect(put, 0, 0, N, N, ink);
  rect(put, 3, 3, N - 3, N - 3, paper);
};
draw[PIX.poster] = (put) => {
  poster(put, 0xfbe6a8, 0x1f4fae);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x - 32, y - 40) < 15) put(x, y, hex(Math.hypot(x - 29, y - 43) < 9 ? 0xff8a3c : 0xe8542f));
  for (let a = 0; a < 12; a++) for (let r = 18; r < 23; r++) put(Math.round(32 + Math.cos(a * 0.5236) * r), Math.round(40 + Math.sin(a * 0.5236) * r), hex(0xe8542f));
  rect(put, 8, 8, 56, 16, 0x1f4fae);
  rect(put, 12, 11, 52, 13, 0xfbe6a8);
};
draw[PIX.poster + 1] = (put) => {
  if (goods === "sweets") {
    // A sweet in its wrapper.
    poster(put, 0xf8e6cc, 0x1f6a5c);
    for (const q of [-1, 1]) for (let x = 0; x < 11; x++) for (let y = -2 - x; y <= 2 + x; y++) put(32 + q * (12 + x), 32 + y, hex(x % 4 === 3 ? 0xd87a90 : 0xf2a6b4));
    round(put, 32, 32, 13, 0x2fa58a);
    for (let y = -11; y <= 11; y++) for (const o of [-7, 0, 7]) if (Math.hypot(o + y * 0.3, y) < 12) rect(put, 31 + o + Math.round(y * 0.3), 32 + y, 34 + o + Math.round(y * 0.3), 33 + y, 0xf8f2e2);
    return;
  }
  if (goods === "toys") {
    // A playing card and two dice.
    poster(put, 0xfdeec4, 0x8c3b22);
    rect(put, 18, 14, 40, 50, 0xffffff);
    for (let k = -9; k <= 9; k++) rect(put, 29 - Math.round((9 - Math.abs(k)) * 0.75), 32 + k, 30 + Math.round((9 - Math.abs(k)) * 0.75), 33 + k, 0xee7d22);
    for (const [x, y, c] of [[36, 9, 0x2f9a8a], [46, 19, 0xf4b83a]]) {
      rect(put, x, y, x + 12, y + 12, c);
      for (const [a, b] of [[2, 2], [8, 8], [5, 5]]) rect(put, x + a, y + b, x + a + 2, y + b + 2, 0xffffff);
    }
    return;
  }
  poster(put, 0xdff0f6, 0xc23a2c);
  rect(put, 20, 14, 44, 46, 0xffffff);
  rect(put, 20, 14, 22, 46, 0xc8d4e0);
  rect(put, 20, 24, 44, 36, 0x2f6fe0);
  rect(put, 24, 28, 40, 32, 0xffffff);
  rect(put, 18, 46, 46, 50, 0x2f6fe0);
  for (const [x, y] of [[10, 44], [52, 50], [12, 22], [51, 26]]) rect(put, x, y, x + 5, y + 5, 0x8ecbe6);
};
draw[PIX.poster + 2] = (put) => {
  poster(put, 0xf6d4c8, 0x2f7a5a);
  // A bicycle.
  for (const cx of [20, 44]) for (let a = 0; a < 40; a++) put(Math.round(cx + Math.cos(a * 0.157) * 8), Math.round(22 + Math.sin(a * 0.157) * 8), hex(0x2a2a34));
  for (let s = 0; s <= 12; s++) {
    put(20 + s, 22 + s, hex(0xc23a2c));
    put(32 + Math.round(s * 0.9), 34, hex(0xc23a2c));
    put(44 - Math.round(s * 0.2), 22 + s, hex(0xc23a2c));
    put(32 - Math.round(s * 0.1), 34 - s, hex(0xc23a2c));
  }
  rect(put, 26, 36, 34, 38, 0x2a2a34);
  rect(put, 10, 48, 54, 54, 0x2f7a5a);
};
draw[PIX.poster + 3] = (put) => {
  poster(put, 0x203a7a, 0xf4b83a);
  // A night town.
  for (let b = 0; b < 6; b++) {
    const t = 16 + Math.floor(h(b, 1, 60) * 22);
    rect(put, 5 + b * 9, 4, 13 + b * 9, t, 0x101f4a);
    for (let y = 8; y < t - 2; y += 5) for (const x of [7, 10]) if (h(b, y + x, 61) > 0.35) rect(put, x + b * 9 - 1, y, x + b * 9 + 1, y + 2, 0xffd36a);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x - 46, y - 50) < 6) put(x, y, hex(0xfff2c8));
};

/** Every picture in one texture. */
export function pixelSheet(anisotropy = 8): DataArrayTexture {
  const data = new Uint8Array(N * N * COUNT * 4);
  for (let l = 0; l < COUNT; l++)
    draw[l]?.((x, y, c) => {
      if (x < 0 || y < 0 || x >= N || y >= N) return;
      const v = typeof c === "number" ? hex(c) : c;
      const i = (l * N * N + y * N + x) * 4;
      for (let q = 0; q < 3; q++) data[i + q] = Math.max(0, Math.min(255, Math.round(v[q])));
      data[i + 3] = 255;
    });
  const t = new DataArrayTexture(data, N, N, COUNT);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
