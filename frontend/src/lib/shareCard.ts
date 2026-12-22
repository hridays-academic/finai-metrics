// Phase 19: a pixel share card as an image (1080 x 1920, story-sized) for
// WhatsApp and Instagram stories. No names and nothing about the player
// beyond the score they chose to share. Drawn in code; original art.
import { BALL, drawSprite, PALETTE } from "../components/ripple/pixels";

export interface ShareCard {
  kicker: string; // "Stackly Ripple"
  title: string; // "#12" or the company's name
  big: string; // the score
  bigOf?: string; // " / 500"
  lines: string[]; // up to four short lines
  marks?: ("hit" | "near" | "miss")[]; // coloured squares, like the share text
}

const W = 1080;
const H = 1920;
const PX = 12; // one art pixel

export async function drawShareCard(card: ShareCard): Promise<HTMLCanvasElement> {
  try {
    await Promise.all([document.fonts?.load(`96px "Pixelify Sans"`), document.fonts?.load(`96px "Pixel Digits"`, "0123456789+")]);
  } catch {
    /* falls back to monospace */
  }
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  // Sea in three bands, then pixel ripple rings.
  g.fillStyle = PALETTE.sea0;
  g.fillRect(0, 0, W, H);
  g.fillStyle = PALETTE.sea1;
  g.fillRect(0, H * 0.38, W, H * 0.3);
  g.fillStyle = PALETTE.sea2;
  g.fillRect(0, H * 0.68, W, H * 0.32);
  for (const [r, col] of [
    [150, PALETTE.ring],
    [270, PALETTE.ringDim],
    [390, PALETTE.landEdge],
  ] as const) {
    g.fillStyle = col;
    for (let a = 0; a < 360; a += 4) {
      const x = Math.round((W / 2 + Math.cos((a * Math.PI) / 180) * r) / PX) * PX;
      const y = Math.round((1380 + Math.sin((a * Math.PI) / 180) * r * 0.35) / PX) * PX;
      g.fillRect(x, y, PX, PX);
    }
  }
  // The ball, big, with its pixels scaled up.
  const art = document.createElement("canvas");
  art.width = 16;
  art.height = 14;
  const ag = art.getContext("2d")!;
  drawSprite(ag, BALL.idle, 8, 12);
  g.drawImage(art, W / 2 - 8 * PX * 2, 1380 - 12 * PX * 2, 16 * PX * 2, 14 * PX * 2);

  const font = (px: number) => `${px}px "Pixel Digits", "Pixelify Sans", ui-monospace, monospace`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = PALETTE.clueHi;
  g.font = font(56);
  g.fillText(card.kicker, W / 2, 220);
  g.fillStyle = PALETTE.white;
  g.font = font(fitSize(g, card.title, 120, W - 160));
  g.fillText(card.title, W / 2, 360);
  // The score: gold, it's yours.
  g.fillStyle = PALETTE.gold;
  g.font = font(260);
  const bigW = g.measureText(card.big).width;
  g.font = font(80);
  const ofW = card.bigOf ? g.measureText(card.bigOf).width : 0;
  const left = W / 2 - (bigW + ofW) / 2;
  g.textAlign = "left";
  g.font = font(260);
  g.fillText(card.big, left, 660);
  if (card.bigOf) {
    g.fillStyle = PALETTE.goldHi;
    g.font = font(80);
    g.fillText(card.bigOf, left + bigW, 660);
  }
  g.textAlign = "center";
  if (card.marks?.length) {
    const size = 96;
    const gap = 36;
    const total = card.marks.length * size + (card.marks.length - 1) * gap;
    card.marks.forEach((m, i) => {
      const x = W / 2 - total / 2 + i * (size + gap);
      g.fillStyle = PALETTE.ink;
      g.fillRect(x - 8, 740 - 8, size + 16, size + 16);
      g.fillStyle = m === "hit" ? PALETTE.gold : m === "near" ? PALETTE.clue : PALETTE.landHi;
      g.fillRect(x, 740, size, size);
    });
  }
  g.fillStyle = PALETTE.white;
  g.font = font(52);
  card.lines.slice(0, 4).forEach((l, i) => g.fillText(l, W / 2, 960 + i * 76));
  g.fillStyle = PALETTE.clueHi;
  g.font = font(52);
  g.fillText("stackslymetrics.com", W / 2, H - 140);
  return c;
}

function fitSize(g: CanvasRenderingContext2D, text: string, start: number, max: number): number {
  let px = start;
  for (; px > 48; px -= 6) {
    g.font = `${px}px "Pixel Digits", "Pixelify Sans", ui-monospace, monospace`;
    if (g.measureText(text).width <= max) break;
  }
  return px;
}

// Shares the image where the browser can (phones: WhatsApp, Instagram), or
// downloads it. Returns what happened, for the button's label.
export async function shareCardImage(card: ShareCard, fileName: string, text: string): Promise<"shared" | "saved" | "failed"> {
  try {
    return await shareCanvas(await drawShareCard(card), fileName, text);
  } catch {
    return "failed";
  }
}

// Phase 22: any drawn canvas (Skyline's building card) shares the same way.
export async function shareCanvas(canvas: HTMLCanvasElement, fileName: string, text: string): Promise<"shared" | "saved" | "failed"> {
  try {
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    if (!blob) return "failed";
    const file = new File([blob], fileName, { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], text });
        return "shared";
      } catch (e) {
        if ((e as Error).name === "AbortError") return "failed";
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return "saved";
  } catch {
    return "failed";
  }
}
