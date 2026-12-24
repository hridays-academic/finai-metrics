import { ON_PREVIEW_HOST } from "../../lib/features";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { WorldEngine } from "../world/engine";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { buildingFor, forcedStills } from "../../lib/skyline";
import { useNight } from "../../lib/daylight";
import { tellQuality } from "../../lib/graphics";
import type { WorldState } from "./Stage";

// The one 3D world, behind the page (phase 25; shared by Home and the game
// since phase 27). A picture of the same scene shows at once; the live world
// fades in over it when its code has loaded. No WebGL, or too slow: the
// picture stays and everything else works the same.
export interface WorldBackHandle {
  engine: () => WorldEngine | null;
  /** It was too slow and the picture took over: try the live world again (the next question does). */
  retry: () => void;
}
interface Props {
  state: WorldState;
  /** The box the building is framed in; null: the whole window. */
  frame: () => DOMRect | null;
  /** The day's trade: the company's colours, goods and signs. */
  trade?: string;
  /** The sign says what the building is ("Store"), with nothing covered (phase 33: Home and days of ideas). */
  named?: boolean;
  /** Where the day happens (phase 36); none: the green village. */
  place?: string;
  /** Home: nothing to tap, and it rests while it is out of view. */
  quiet?: boolean;
  asleep?: boolean;
  /** Where the picture's middle sits, to match the framing on a wide screen. */
  aside?: "left" | "middle";
  onMode?: (mode: "3d" | "stills") => void;
}

/** The place with nothing of its own to fetch: the green village. */
const HOME = "village";

/** A picture of a building's scene, by day or night (scripts/skyline/world-stills.mjs). */
export function worldStill(type: number, night: boolean, tall: boolean, trade = "factory", named = false, place = HOME): string {
  return `/skyline/world/${place !== HOME ? `${place}-` : named ? "own-" : trade === "factory" ? "" : `${trade}-`}b${type}-${night ? "night" : "day"}-${tall ? "tall" : "wide"}.webp`;
}

/** Only the sky, while the day is still on its way: where it happens isn't known yet (phase 36), and one place turning into another would jump. */
export function FirstStill() {
  const night = useNight();
  const shell = document.querySelector<HTMLElement>(".app-shell");
  if (!shell) return null;
  return createPortal(
    <div className="world-back is-loading is-aside-left" aria-hidden="true">
      <div className={`world-still world-sky ${night ? "is-night" : ""}`} />
    </div>,
    shell
  );
}

const WorldBack = forwardRef<WorldBackHandle, Props>(function WorldBack({ state, frame, trade = "factory", named = false, place, quiet, asleep = false, aside = "middle", onMode }, ref) {
  const [shell, setShell] = useState<HTMLElement | null>(null);
  const [mode, setMode] = useState<"loading" | "3d" | "stills">(forcedStills() ? "stills" : "loading");
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<WorldEngine | null>(null);
  const latest = useRef(state);
  latest.current = state;
  const box = useRef(frame);
  box.current = frame;
  const night = useNight();
  const tall = useTall();

  useEffect(() => setShell(document.querySelector<HTMLElement>(".app-shell")), []);
  const slow = useRef(0); // how often it gave up for being too slow
  useImperativeHandle(ref, () => ({ engine: () => engine.current, retry: () => slow.current > 0 && slow.current < 3 && !forcedStills() && setMode((m) => (m === "stills" ? "loading" : m)) }));

  useEffect(() => {
    if (mode === "stills") {
      onMode?.("stills");
      return;
    }
    if (!shell) return;
    let cancelled = false;
    let made: WorldEngine | null = null;
    import("../world/engine")
      .then(async ({ WorldEngine, webglAvailable }) => {
        if (cancelled || !host.current) return;
        if (!webglAvailable()) {
          setMode("stills");
          return;
        }
        made = new WorldEngine(host.current, {
          reduced: prefersReducedMotion(),
          frame: () => box.current(),
          trade,
          named,
          place,
          quiet,
          level: latest.current.level,
          onSlow: () => {
            slow.current++;
            setMode("stills");
          },
        });
        if (ON_PREVIEW_HOST) (window as { sky?: WorldEngine }).sky = made; // (for scripts/skyline/real-browser.mjs)
        // The picture stays until the town's models are here.
        await made.ready;
        if (cancelled) return;
        made.world(latest.current);
        engine.current = made;
        setMode("3d");
        onMode?.("3d");
      })
      .catch(() => !cancelled && setMode("stills"));
    return () => {
      cancelled = true;
      made?.dispose();
      engine.current = null;
      tellQuality(null);
    };
  }, [mode === "stills", shell, trade, named, place]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => engine.current?.sleep(asleep), [asleep, mode]);

  if (!shell) return null;
  return createPortal(
    <div className={`world-back is-${mode} is-aside-${aside}`} aria-hidden="true">
      <img className="world-still" src={worldStill(buildingFor(state.level), night, tall, trade, named, place)} alt="" draggable={false} />
      <div ref={host} className="world-host" />
    </div>,
    shell
  );
});
export default WorldBack;

function useTall() {
  const [tall, setTall] = useState(() => window.innerHeight > window.innerWidth);
  useEffect(() => {
    const on = () => setTall(window.innerHeight > window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return tall;
}
