// Skyline's share picture (phase 22): your finished building is the picture,
// on black, with the score and one square per turn. No names and nothing
// about the player beyond what they chose to share. Drawn in code.
import { shareCanvas } from "../../lib/shareCard";
import { MAX_DAY } from "../../lib/skyline";

const W = 1080;
const H = 1920;
const TIER_COLOURS = ["#f2c14e", "#ffa94d", "#8fb8ff", "#b9a6e0", "#55555a"];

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
    await Promise.all([document.fonts?.load(`96px "Pixelify Sans"`), document.fonts?.load(`96px "Pixel Digits"`, "0123456789+")]);
  } catch {
    /* falls back */
  }
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  const img = await load(opts.picture);
  if (img) {
    // Cover a 1080 x 1080 square, pixels kept hard.
    const s = Math.max(W / img.width, 1080 / img.height);
    const w = img.width * s;
    const h = img.height * s;
    g.drawImage(img, (W - w) / 2, 420 + (1080 - h) / 2, w, h);
    const fade = g.createLinearGradient(0, 1300, 0, 1500);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, "rgba(0,0,0,1)");
    g.fillStyle = fade;
    g.fillRect(0, 1300, W, 220);
  }
  const font = (px: number) => `${px}px "Pixel Digits", "Pixelify Sans", ui-monospace, monospace`;
  g.textAlign = "center";
  g.fillStyle = "#a8a8ad";
  g.font = font(52);
  g.fillText("Stackly Skyline", W / 2, 170);
  g.fillStyle = "#f4f1e8";
  g.font = font(96);
  g.fillText(`#${opts.number}`, W / 2, 290);
  g.fillStyle = "#f2c14e";
  g.font = font(200);
  g.fillText(String(opts.total), W / 2, 1640);
  g.fillStyle = "#cfc6ad";
  g.font = font(56);
  g.fillText(`of ${MAX_DAY}`, W / 2, 1715);
  const size = 70;
  const gap = 26;
  const total = opts.tiers.length * size + (opts.tiers.length - 1) * gap;
  opts.tiers.forEach((t, i) => {
    g.fillStyle = TIER_COLOURS[t] ?? TIER_COLOURS[4];
    g.fillRect(W / 2 - total / 2 + i * (size + gap), 1420, size, size);
  });
  g.fillStyle = "#7d7d84";
  g.font = font(44);
  g.fillText("stackslymetrics.com", W / 2, H - 90);
  return shareCanvas(c, `stackly-skyline-${opts.number}.png`, opts.text);
}
