import { useEffect, useRef } from "react";
import { BALL, type BallSkin, drawSprite } from "./pixels";

// The ball in its worn skin, drawn once (no idle animation).
export default function PixelBall({ size = 3, skin }: { size?: number; skin?: BallSkin }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, 9, 9);
    drawSprite(g, BALL.idle, 4.5, 9, undefined, skin);
  }, [skin]);
  return <canvas ref={ref} className="pixel-ball" width={9} height={9} style={{ width: 9 * size, height: 9 * size }} aria-hidden="true" />;
}
