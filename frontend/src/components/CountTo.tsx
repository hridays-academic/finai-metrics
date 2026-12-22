import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../hooks/useOnceVisible";
import { n } from "../lib/scoring";

// Phase 20: a number that counts to its new value when it changes (points
// after a buy or a saved day). Under 700 ms; reduced motion jumps.
export default function CountTo({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || prefersReducedMotion()) return setShown(value);
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / 650);
      setShown(Math.round(start + (value - start) * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className={className}>{n(shown)}</span>;
}
