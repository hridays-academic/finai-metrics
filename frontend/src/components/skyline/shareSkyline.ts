// Skyline's share picture (phase 27): your finished city fills the picture,
// with the score and one square per turn on a dark glass panel. No names and
// nothing about the player beyond what they chose to share. Drawn in code.
import { shareCanvas } from "../../lib/shareCard";
import { MAX_DAY } from "../../lib/skyline";

const W = 1080;
const H = 1920;
const TIER_COLOURS = ["#f2c14e", "#ffa94d", "#8fb8ff", "#b9a6e0", "#7b7f88"];

function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

export async function shareSkyline(opts: { picture: string; number: number; total: number; tiers: number[]; text: string }) {
  try {
    await document.fonts?.load(`96px "Pixelify Sans"`);
  } catch {
    /* falls back */
  }
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#0c1422";
  g.fillRect(0, 0, W, H);
  const img = await load(opts.picture);
  if (img) {
    const s = Math.max(W / img.width, H / img.height);
    g.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
  }
  const panel = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = "rgba(14, 19, 30, 0.82)";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = "rgba(255, 255, 255, 0.28)";
    g.stroke();
  };
  const font = (px: number, weight = 600) => `${weight} ${px}px -apple-system, "SF Pro Display", Inter, system-ui, sans-serif`;
  const say = (t: string, x: number, y: number, f: string, colour: string) => {
    g.font = f;
    g.fillStyle = colour;
    g.fillText(t, x, y);
  };
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  // The name of the game, in the logo's letters.
  panel(W / 2 - 330, 96, 660, 116, 58);
  g.font = `64px "Pixelify Sans", ui-monospace, monospace`;
  const logo = g.measureText("Stackly").width;
  g.font = font(48);
  const rest = ` Skyline #${opts.number}`;
  const all = logo + g.measureText(rest).width;
  g.textAlign = "left";
  say("Stackly", W / 2 - all / 2, 174, `64px "Pixelify Sans", ui-monospace, monospace`, "#ffffff");
  say(rest, W / 2 - all / 2 + logo, 172, font(48), "#ffffff");
  // The score, and one square for each turn.
  const top = 1390;
  panel(90, top, W - 180, 410, 56);
  g.font = font(190, 700);
  const big = g.measureText(String(opts.total)).width;
  g.font = font(60, 500);
  const of = ` of ${MAX_DAY}`;
  const wide = big + g.measureText(of).width;
  say(String(opts.total), W / 2 - wide / 2, top + 190, font(190, 700), "#f2c14e");
  say(of, W / 2 - wide / 2 + big, top + 190, font(60, 500), "#e6e9ef");
  const size = 76;
  const gap = 24;
  const row = opts.tiers.length * size + (opts.tiers.length - 1) * gap;
  opts.tiers.forEach((t, i) => {
    g.beginPath();
    g.roundRect(W / 2 - row / 2 + i * (size + gap), top + 238, size, size, 18);
    g.fillStyle = TIER_COLOURS[t] ?? TIER_COLOURS[4];
    g.fill();
  });
  g.textAlign = "center";
  say("stackslymetrics.com", W / 2, top + 374, font(36, 500), "#c9ced8");
  return shareCanvas(c, `stackly-skyline-${opts.number}.png`, opts.text);
}
