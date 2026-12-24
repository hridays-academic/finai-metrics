import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "./useOnceVisible";

/** The same soft landing as --glide in step.css: quick to set off, slow to arrive. */
export const glide = (t: number) => 1 - (1 - t) ** 3.2;

/** A number that runs to its new value instead of jumping (phase 35). Reduced motion: it is simply there. */
export function useGlide(to: number, ms = 480): number {
  const [now, setNow] = useState(to);
  const at = useRef(to);
  useEffect(() => {
    const from = at.current;
    if (from === to) return;
    if (prefersReducedMotion()) {
      at.current = to;
      setNow(to);
      return;
    }
    let raf = 0;
    let start = 0;
    const step = (t: number) => {
      start ||= t;
      const k = Math.min(1, (t - start) / ms);
      at.current = from + (to - from) * glide(k);
      setNow(Math.round(at.current));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return now;
}
