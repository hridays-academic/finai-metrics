import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { SOUND } from "../../lib/chip";
import { BALL, drawSprite, PALETTE, splash } from "./pixels";

// A wrong card (phase 18): the gold ball sinks on it with a small splash.
// 24 x 24 pixels, played once; a still frame (the ripple left behind) under
// reduced motion.
const W = 24;
const H = 24;
const WATER = 15;

export default function SinkBall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    const frame = (step: number) => {
      g.clearRect(0, 0, W, H);
      g.fillStyle = PALETTE.sea1;
      g.fillRect(0, WATER, W, H - WATER);
      g.fillStyle = PALETTE.ringDim;
      g.fillRect(2, WATER, W - 4, 1);
      if (step < 3) drawSprite(g, BALL.drop, 12, 4 + step * 4);
      else if (step < 9) {
        drawSprite(g, BALL.idle, 12, WATER + 1 + (step - 3) * 2, WATER);
        splash(g, 12, WATER, step - 3, false);
      } else {
        g.fillStyle = PALETTE.ring;
        g.fillRect(8, WATER, 8, 1);
      }
    };
    if (prefersReducedMotion()) return frame(9);
    SOUND.sink();
    let step = 0;
    frame(0);
    const timer = window.setInterval(() => {
      step++;
      frame(step);
      if (step >= 9) window.clearInterval(timer);
    }, 83);
    return () => window.clearInterval(timer);
  }, []);
  return <canvas ref={ref} className="ripple-sink" width={W} height={H} aria-hidden="true" />;
}
