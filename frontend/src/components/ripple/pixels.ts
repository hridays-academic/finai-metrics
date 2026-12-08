// Ripple's pixel art (phase 18): a 16-colour palette and hand-drawn sprites,
// as pixel data. Original art, drawn for Stackly; no image files.

export const PALETTE = {
  ink: "#070b12",
  sea0: "#0d1a2b",
  sea1: "#12233a",
  sea2: "#1a3150",
  land: "#2c3b4c",
  landEdge: "#3d5065",
  landHi: "#4e6580",
  clue: "#2fa596",
  clueHi: "#7fe0cf",
  ring: "#9ad6ff",
  ringDim: "#4f86b0",
  gold: "#f2c14e", // Stackly gold: yours, and the ball
  goldHi: "#ffe39a",
  goldLo: "#b07f22",
  white: "#f4f1e8",
  miss: "#e0625a",
} as const;
export type Colour = keyof typeof PALETTE;

// Sprite rows: "." clear, k outline, L highlight, G gold, D shade, W white glint.
const KEY: Record<string, Colour> = { k: "ink", L: "goldHi", G: "gold", D: "goldLo", W: "white" };

export const BALL = {
  // At rest: sits still (there is no idle animation).
  idle: [
    "..kkkkk..",
    ".kLWLGGk.",
    "kLWLGGGGk",
    "kLLGGGGDk",
    "kGGGGGGDk",
    "kGGGGGDDk",
    "kGGGGDDDk",
    ".kDDDDDk.",
    "..kkkkk..",
  ],
  // Falling: stretched tall.
  drop: [
    "..kkk..",
    ".kLWGk.",
    "kLWLGGk",
    "kLLGGGk",
    "kGGGGGk",
    "kGGGGDk",
    "kGGGGDk",
    "kGGGDDk",
    "kGGDDDk",
    ".kDDDk.",
    "..kkk..",
  ],
  // Landing: squashed wide.
  squash: [
    "...kkkkkkk...",
    ".kkLWLGGGGkk.",
    "kLLGGGGGGGGDk",
    "kGGGGGGGGGDDk",
    ".kkDDDDDDDkk.",
    "...kkkkkkk...",
  ],
  // Bouncing back up: a little tall.
  bounce: [
    "..kkkkk..",
    ".kLWLGGk.",
    "kLWLGGGGk",
    "kLLGGGGDk",
    "kGGGGGGDk",
    "kGGGGGGDk",
    "kGGGGGDDk",
    "kGGGGDDDk",
    ".kDDDDDk.",
    "..kkkkk..",
  ],
};
export type Sprite = string[];

export function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, cx: number, bottom: number, clipBelow?: number): void {
  const w = sprite[0].length;
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(bottom - sprite.length);
  sprite.forEach((row, r) => {
    const y = y0 + r;
    if (clipBelow !== undefined && y >= clipBelow) return;
    for (let c = 0; c < row.length; c++) {
      const key = KEY[row[c]];
      if (!key) continue;
      ctx.fillStyle = PALETTE[key];
      ctx.fillRect(x0 + c, y, 1, 1);
    }
  });
}

// A stepped pixel circle (midpoint algorithm): the ring.
export function ring(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, colour: Colour, w: number, h: number): void {
  if (r <= 0) return;
  ctx.fillStyle = PALETTE[colour];
  let x = Math.round(r), y = 0, err = 1 - x;
  const plot = (px: number, py: number) => {
    // The map wraps east-west, like the world.
    const wx = ((px % w) + w) % w;
    if (py >= 0 && py < h) ctx.fillRect(wx, py, 1, 1);
  };
  while (x >= y) {
    for (const [a, b] of [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]]) plot(cx + a, cy + b);
    y++;
    if (err < 0) err += 2 * y + 1;
    else {
      x--;
      err += 2 * (y - x) + 1;
    }
  }
}

// A splash: droplets thrown out and falling, by step (0..5).
export function splash(ctx: CanvasRenderingContext2D, cx: number, cy: number, step: number, big: boolean): void {
  const drops = big ? [[-6, -1], [-4, -3], [-2, -4], [2, -4], [4, -3], [6, -1], [-8, 0], [8, 0]] : [[-3, -2], [-1, -3], [1, -3], [3, -2]];
  const t = step + 1;
  ctx.fillStyle = PALETTE[step < 3 ? "ring" : "ringDim"];
  for (const [dx, dy] of drops) {
    const x = Math.round(cx + dx * (t / 3));
    const y = Math.round(cy + dy * (t / 2) + (t * t) / 4);
    ctx.fillRect(x, y, 1, 1);
    if (big && step < 2) ctx.fillRect(x, y + 1, 1, 1);
  }
}
