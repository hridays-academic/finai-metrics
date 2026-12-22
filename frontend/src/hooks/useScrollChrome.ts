import { useEffect } from "react";

// Phase 20 (Apple's pattern): the top bar and the phone tab bar shrink out of
// the way when you scroll down and come back when you scroll up. Transforms
// only (no layout shift); the tab bar stays visible, its labels tuck away.
// Off under reduced motion, and never while a sheet is open.
export function useScrollChrome(): void {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".app-shell-content");
    if (!el) return;
    const root = document.documentElement;
    const reduced = () =>
      root.dataset.motion === "reduced" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let lastY = el.scrollTop;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = el.scrollTop;
      const dy = y - lastY;
      if (Math.abs(dy) < 6) return;
      lastY = y;
      const compact = !reduced() && y > 96 && dy > 0 && !el.classList.contains("is-behind-sheet");
      root.classList.toggle("chrome-compact", compact);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
      root.classList.remove("chrome-compact");
    };
  }, []);
}
