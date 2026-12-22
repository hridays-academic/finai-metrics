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

// Ball skins (phase 19 shop): the same sprite in other colours. Highlight,
// body and shade; every skin keeps the ink outline and a gold glint, so the
// ball is still yours. Original colour sets.
export type BallSkin = "ball-gold" | "ball-marble" | "ball-cricket" | "ball-chrome" | "ball-planet" | "ball-lazy";
const SKINS: Record<BallSkin, { L: string; G: string; D: string; W: string }> = {
  "ball-gold": { L: PALETTE.goldHi, G: PALETTE.gold, D: PALETTE.goldLo, W: PALETTE.white },
  "ball-marble": { L: "#ffffff", G: "#d9dde3", D: "#8f98a6", W: PALETTE.goldHi },
  "ball-cricket": { L: "#f08a7e", G: "#c0392b", D: "#7a1f17", W: PALETTE.white },
  "ball-chrome": { L: "#e8f3ff", G: "#9fb4c8", D: "#4c6177", W: PALETTE.goldHi },
  "ball-planet": { L: "#7fe0cf", G: "#2f7fd1", D: "#1f8a4c", W: PALETTE.goldHi },
  // Not for sale: the grey "lazy guess" ball on the forecast slab, the one to beat.
  "ball-lazy": { L: "#c9ced6", G: "#9aa1ab", D: "#636a74", W: "#e6e9ee" },
};
let worn: BallSkin = "ball-gold";
export function setBallSkin(skin: string | null): void {
  worn = skin && skin in SKINS && skin !== "ball-lazy" ? (skin as BallSkin) : "ball-gold";
}
export function ballSkinColours(skin: BallSkin = worn) {
  return SKINS[skin];
}

export function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, cx: number, bottom: number, clipBelow?: number, skin?: BallSkin): void {
  const colours = SKINS[skin ?? worn];
  const w = sprite[0].length;
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(bottom - sprite.length);
  sprite.forEach((row, r) => {
    const y = y0 + r;
    if (clipBelow !== undefined && y >= clipBelow) return;
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      const key = KEY[ch];
      if (!key) continue;
      ctx.fillStyle = ch === "k" ? PALETTE.ink : colours[ch as "L" | "G" | "D" | "W"];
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

// Splash styles (phase 19 shop): classic droplets, stars or gold rings.
export type SplashStyle = "splash-classic" | "splash-stars" | "splash-rings";
let splashStyle: SplashStyle = "splash-classic";
export function setSplashStyle(style: string | null): void {
  splashStyle = style === "splash-stars" || style === "splash-rings" ? style : "splash-classic";
}

// A splash: droplets thrown out and falling, by step (0..5).
export function splash(ctx: CanvasRenderingContext2D, cx: number, cy: number, step: number, big: boolean, style: SplashStyle = splashStyle): void {
  if (style === "splash-rings" && big) {
    ctx.fillStyle = PALETTE[step < 3 ? "gold" : "goldLo"];
    const r = 2 + step * 2;
    for (let a = 0; a < 16; a++) {
      const t = (a / 16) * Math.PI * 2;
      ctx.fillRect(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r * 0.6), 1, 1);
    }
    return;
  }
  if (style === "splash-stars" && big) {
    ctx.fillStyle = PALETTE[step < 3 ? "goldHi" : "gold"];
    const t = step + 1;
    for (const [dx, dy] of [[-6, -2], [6, -2], [0, -6], [-4, 3], [4, 3]]) {
      const x = Math.round(cx + dx * (t / 3));
      const y = Math.round(cy + dy * (t / 3));
      ctx.fillRect(x, y, 1, 1);
      if (step < 4) {
        ctx.fillRect(x - 1, y, 1, 1);
        ctx.fillRect(x + 1, y, 1, 1);
        ctx.fillRect(x, y - 1, 1, 1);
        ctx.fillRect(x, y + 1, 1, 1);
      }
    }
    return;
  }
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
