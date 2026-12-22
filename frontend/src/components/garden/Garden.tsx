import { useEffect, useRef } from "react";
import { calm, getDaylight, onDaylight, type Daylight } from "../../lib/daylight";
import { bake, drawFrame, layout, type Baked, type Layout } from "./paint";

// The moving garden behind every page (phase 24). "full" on Skyline and
// Home; "strip" elsewhere: the sky and a low strip of garden, calmer.
// - About 15 frames a second while it idles (30 during a day/night switch),
//   paused when the tab is hidden.
// - Weak devices: if frames take long, the fireflies, twinkle and sway go
//   first; if still slow, it becomes a still picture that redraws only when
//   the light changes.
// - Reduced motion or "Still background": a still garden, and a short fade
//   when the light changes.
// Decorative: hidden from assistive tech, and nothing on it is interactive.
interface Props {
  scene: "full" | "strip";
}

const IDLE_MS = 1000 / 15;
const SWITCH_MS = 1000 / 30;

export default function Garden({ scene }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d", { alpha: false });
    if (!c || !g) return;
    let L: Layout | null = null;
    let B: Baked | null = null;
    let timer = 0;
    let raf = 0;
    let detail = 2;
    let slow = 0;
    let frames = 0;
    let still = calm();
    const t0 = performance.now();

    const size = () => {
      const vw = window.innerWidth;
      const vh = Math.max(window.innerHeight, document.documentElement.clientHeight);
      const px = vw >= 1024 ? 4 : 3;
      const W = Math.ceil(vw / px);
      const H = Math.ceil(vh / px);
      if (L && L.W === W && L.H === H && L.full === (scene === "full")) return;
      c.width = W;
      c.height = H;
      L = layout(W, H, scene === "full");
      B = bake(L);
    };

    const draw = (d: Daylight = getDaylight()) => {
      if (!L || !B) return;
      const start = performance.now();
      drawFrame(g, L, B, d, still ? 0 : (start - t0) / 1000, still ? 1 : detail);
      const took = performance.now() - start;
      // Weak devices: step the detail down before the page feels slow.
      if (!still) {
        frames++;
        slow = slow * 0.9 + took * 0.1;
        if (frames > 30 && slow > 9 && detail === 2) detail = 1;
        else if (frames > 60 && slow > 18 && detail === 1) {
          detail = 0;
          still = true;
        }
      }
    };

    const loop = () => {
      timer = 0;
      if (document.hidden) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        draw();
        if (!still) timer = window.setTimeout(loop, getDaylight().moving ? SWITCH_MS : IDLE_MS);
      });
    };
    const restart = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      timer = 0;
      raf = 0;
      if (still) draw();
      else loop();
    };

    size();
    draw();
    c.classList.add("is-ready");
    if (!still) loop();

    let fadeTimer = 0;
    const offLight = onDaylight((d) => {
      if (still) {
        // A short fade instead of the sunset.
        c.classList.add("is-fading");
        window.clearTimeout(fadeTimer);
        fadeTimer = window.setTimeout(() => {
          draw(d);
          c.classList.remove("is-fading");
        }, 160);
      } else if (!timer && !raf) loop();
    });
    const onResize = () => {
      size();
      draw();
    };
    const onVisible = () => !document.hidden && restart();
    const onPrefs = () => {
      const now = calm();
      if (now !== still) {
        still = now;
        restart();
      }
    };
    const prefs = new MutationObserver(onPrefs);
    prefs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion", "data-still-bg"] });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      offLight();
      prefs.disconnect();
      window.clearTimeout(timer);
      window.clearTimeout(fadeTimer);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [scene]);

  return <canvas ref={ref} className={`garden is-${scene}`} aria-hidden="true" />;
}
