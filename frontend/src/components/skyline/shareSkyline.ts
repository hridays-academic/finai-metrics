// Skyline's share picture (phases 27 and 28): your finished city fills the picture,
// with the score and one square per turn on a stepped panel. No names and
// nothing about the player beyond what they chose to share. Drawn in code.
import { shareCanvas } from "../../lib/shareCard";
import { MAX_DAY, TIER_COLOURS } from "../../lib/skyline";

const W = 1080;
const H = 1920;

function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

export async function shareSkyline(opts: { picture: string; number: number; total: number; tiers: number[]; text: string; place?: string }) {
  try {
    await Promise.all([document.fonts?.load(`96px "Jersey 15"`), document.fonts?.load(`500 36px "IBM Plex Sans"`)]);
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
  // Solid navy, a hard edge, and the skyline cut into two corners, like the panels on the site.
  const panel = (x: number, y: number, w: number, h: number, u: number) => {
    const at: [number, number][] = [
      [0, 3 * u], [u, 3 * u], [u, u], [2 * u, u], [2 * u, 2 * u], [3 * u, 2 * u], [3 * u, 0], [w, 0],
      [w, h - 2 * u], [w - u, h - 2 * u], [w - u, h - u], [w - 2 * u, h - u], [w - 2 * u, h], [0, h],
    ];
    g.beginPath();
    at.forEach(([a, b], i) => (i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b)));
    g.closePath();
    g.fillStyle = "#101a33";
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = "#8fa3d6";
    g.stroke();
  };
  const head = (px: number) => `${px}px "Jersey 15", ui-monospace, monospace`;
  const body = (px: number) => `500 ${px}px "IBM Plex Sans", system-ui, sans-serif`;
  const say = (t: string, x: number, y: number, f: string, colour: string) => {
    g.font = f;
    g.fillStyle = colour;
    g.fillText(t, x, y);
  };
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  // The name of the game, in the logo's letters.
  g.font = head(84);
  const name = `Stackly Skyline #${opts.number}`;
  const nameWide = g.measureText(name).width + 96;
  panel(W / 2 - nameWide / 2, 92, nameWide, 124, 14);
  g.textAlign = "center";
  say(name, W / 2, 180, head(84), "#ffffff");
  // Where the day happened (phase 36).
  if (opts.place) {
    const where = `Today: ${opts.place}`;
    g.font = body(38);
    const w = g.measureText(where).width + 72;
    panel(W / 2 - w / 2, 234, w, 74, 8);
    g.textAlign = "center";
    say(where, W / 2, 284, body(38), "#e6e9ef");
  }
  // The score, and one square for each turn.
  const top = 1390;
  panel(90, top, W - 180, 410, 20);
  g.textAlign = "left";
  g.font = head(236);
  const big = g.measureText(String(opts.total)).width;
  g.font = head(88);
  const of = ` / ${MAX_DAY}`;
  const wide = big + g.measureText(of).width;
  say(String(opts.total), W / 2 - wide / 2, top + 190, head(236), "#ffd166");
  say(of, W / 2 - wide / 2 + big, top + 190, head(88), "#e6e9ef");
  const size = 76;
  const gap = 24;
  const row = opts.tiers.length * size + (opts.tiers.length - 1) * gap;
  opts.tiers.forEach((t, i) => {
    g.fillStyle = TIER_COLOURS[t] ?? TIER_COLOURS[4];
    g.fillRect(W / 2 - row / 2 + i * (size + gap), top + 236, size, size);
  });
  g.textAlign = "center";
  say("stackslymetrics.com", W / 2, top + 370, body(36), "#c9ced8");
  return shareCanvas(c, `stackly-skyline-${opts.number}.png`, opts.text);
}
