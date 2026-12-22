import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";

// Phase 26: the counter shows made-up coins, 1,000 for every point, always on
// screen during play. It rolls up digit by digit while the coins land on the
// pile (the pile and the counter share one timing per result). Coins are
// pretend: no currency sign, never bought, spent, won or lost. A tap skips;
// reduced motion shows the new total at once.
export const COINS_PER_POINT = 1000;

/** When the coins land, per tier (ms after the result, then how long): matches the world engine's pour. */
export const ROLL_TIMING: Record<number, [number, number]> = { 0: [1350, 1500], 1: [250, 1100], 2: [150, 800], 3: [120, 600], 4: [0, 0] };

export interface PointsHandle {
  roll: (points: number, tier: number) => Promise<void>;
  skip: () => void;
}

export const coinText = (points: number) => (points * COINS_PER_POINT).toLocaleString("en-IN");

const Points = forwardRef<PointsHandle, { total: number }>(function Points({ total }, ref) {
  const [shown, setShown] = useState(total);
  const [bump, setBump] = useState(0);
  const [shrug, setShrug] = useState(false);
  const rolling = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (!rolling.current) setShown(total);
  }, [total]);

  useImperativeHandle(ref, () => ({
    roll(points, tier) {
      const from = shown;
      const target = from + points;
      const [delay, ms] = ROLL_TIMING[tier] ?? [0, 600];
      setShrug(false);
      if (!points || prefersReducedMotion()) {
        setShown(target);
        // A 0: the counter gives a tiny shrug.
        if (!points && tier === 4) {
          setShrug(true);
          setBump((b) => b + 1);
        }
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        let raf = 0;
        let done = false;
        const start = performance.now() + delay;
        const finish = () => {
          if (done) return;
          done = true;
          cancelAnimationFrame(raf);
          rolling.current = null;
          setShown(target);
          setBump((b) => b + 1);
          resolve();
        };
        rolling.current = { stop: finish };
        let last = 0;
        const step = (now: number) => {
          const k = Math.min(1, Math.max(0, (now - start) / ms));
          // About 20 updates a second: enough for the digits to roll, light on slow machines.
          if (now - last >= 50 || k >= 1) {
            last = now;
            setShown(Math.round(from + points * (1 - (1 - k) ** 2)));
          }
          if (k >= 1) finish();
          else raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      });
    },
    skip() {
      rolling.current?.stop();
    },
  }));

  const digits = coinText(shown);
  return (
    <span className="sky-points" aria-label={`${coinText(total)} coins`}>
      <span className={`sky-points-n ${shrug ? "is-shrug" : ""}`} key={bump} aria-hidden="true">
        {digits.split("").map((d, i) => (
          <span className={d === "," ? "sky-digit is-comma" : "sky-digit"} key={`${digits.length - i}-${d}`}>
            {d}
          </span>
        ))}
      </span>
      <span className="sky-points-label" aria-hidden="true">
        coins
      </span>
    </span>
  );
});

export default Points;
