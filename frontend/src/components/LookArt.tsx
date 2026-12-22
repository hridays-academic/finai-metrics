import { useEffect, useRef } from "react";
import { useLook } from "../lib/look";
import { BALL, drawSprite, PALETTE } from "./ripple/pixels";

// Phase 18 (Part 2): the ball in each preview look, beside Home's headline.
// Drawn here (pixel data and SVG), no image files. Decorative.
export default function LookArt() {
  const LOOK = useLook();
  if (LOOK === "pixel") return <PixelBall />;
  if (LOOK === "paper") return <InkBall />;
  if (LOOK === "arcade") return <StickerBall />;
  return null;
}

function PixelBall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, 64, 40);
    // The slab and the gold range, in pixels.
    g.fillStyle = PALETTE.ink;
    g.fillRect(4, 28, 56, 6);
    g.fillStyle = PALETTE.landEdge;
    g.fillRect(5, 29, 54, 4);
    g.fillStyle = PALETTE.goldLo;
    g.fillRect(18, 27, 24, 8);
    g.fillStyle = PALETTE.gold;
    g.fillRect(19, 27, 22, 6);
    g.fillStyle = PALETTE.goldHi;
    g.fillRect(20, 28, 14, 1);
    drawSprite(g, BALL.idle, 32, 27);
  }, []);
  return <canvas ref={ref} className="look-art look-art-pixel" width={64} height={40} aria-hidden="true" />;
}

function InkBall() {
  // Pen-and-ink: the slab as a ruled bar, the range cross-hatched, the ball shaded with lines.
  const hatch = Array.from({ length: 9 }, (_, i) => <line key={i} x1={96 + i * 12} y1={132} x2={108 + i * 12} y2={112} />);
  const shade = Array.from({ length: 7 }, (_, i) => <line key={i} x1={150 + i * 5} y1={98} x2={150 + i * 5} y2={58 + Math.abs(3 - i) * 4} />);
  return (
    <svg className="look-art look-art-paper" viewBox="0 0 320 170" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <rect x="20" y="114" width="280" height="22" rx="11" strokeWidth="2" />
        <line x1="26" y1="140" x2="296" y2="140" strokeWidth="1" />
        <rect x="90" y="108" width="122" height="30" rx="15" strokeWidth="2.5" />
        <g strokeWidth="1">{hatch}</g>
        <circle cx="160" cy="78" r="32" strokeWidth="2.5" />
        <g strokeWidth="1">{shade}</g>
        <path d="M140 64 q6 -12 18 -14" strokeWidth="1.5" />
        <path d="M126 112 q34 10 68 0" strokeWidth="1" strokeDasharray="3 4" />
      </g>
    </svg>
  );
}

function StickerBall() {
  return (
    <svg className="look-art look-art-arcade" viewBox="0 0 320 220" aria-hidden="true">
      <g stroke="#111" strokeWidth="8" strokeLinejoin="round">
        <rect x="14" y="140" width="292" height="44" rx="22" fill="#3d5afe" transform="rotate(-6 160 162)" />
        <rect x="80" y="128" width="150" height="56" rx="28" fill="#ffd23f" transform="rotate(-6 160 156)" />
        <circle cx="172" cy="92" r="52" fill="#ff5e5b" />
      </g>
      <circle cx="152" cy="72" r="12" fill="#fff" />
    </svg>
  );
}
