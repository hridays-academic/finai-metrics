import { ON_PREVIEW_HOST } from "../../lib/features";
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { WorldEngine } from "../world/engine";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { buildingFor, forcedStills } from "../../lib/skyline";
import { useNight } from "../../lib/daylight";
import { tellQuality } from "../../lib/graphics";
import { skyLoad } from "../../lib/skyLoad";
import { worldHand, worldKey } from "../../lib/worldHand";
import type { WorldState } from "./Stage";

// The one 3D world, behind the page (phase 25; shared by Home and the game
// since phase 27). While it comes, the loading scene shows (phase 41,
// LoadingScene.tsx); the live world fades in over that. No WebGL, or too
// slow: a picture of the scene stays and everything else works the same.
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
  /** Home (phase 41): a block of land with the shed, a tree and the plane; it rests while it is out of view. */
  tiny?: boolean;
  /** Home: the game may go on with this world when Play is pressed. */
  hand?: boolean;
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

const WorldBack = forwardRef<WorldBackHandle, Props>(function WorldBack({ state, frame, trade = "factory", named = false, place, tiny = false, hand = false, asleep = false, aside = "middle", onMode }, ref) {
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

  useLayoutEffect(() => setShell(document.querySelector<HTMLElement>(".app-shell")), []);
  const gives = useRef(hand);
  gives.current = hand;
  const slowed = useRef(() => {});
  slowed.current = () => {
    slow.current++;
    setMode("stills");
  };
  const slow = useRef(0); // how often it gave up for being too slow
  useImperativeHandle(ref, () => ({ engine: () => engine.current, retry: () => slow.current > 0 && slow.current < 3 && !forcedStills() && setMode((m) => (m === "stills" ? "loading" : m)) }));

  useLayoutEffect(() => {
    if (mode === "stills") {
      skyLoad.done();
      onMode?.("stills");
      return;
    }
    if (!shell) return;
    skyLoad.say("day", 1);
    let cancelled = false;
    let made: WorldEngine | null = null;
    const theirs = tiny || !host.current ? null : worldHand.take(worldKey(place, trade, named), host.current);
    if (theirs) {
      // Home's own world goes on: the block grows into the town while the panel slides across.
      made = theirs;
      const own = host.current!;
      theirs.adopt({ frame: () => box.current(), onSlow: () => slowed.current(), tiny: false });
      if (ON_PREVIEW_HOST) (window as { sky?: WorldEngine }).sky = theirs;
      const here = (show = false) => {
        if (cancelled) return;
        engine.current = theirs;
        setMode("3d");
        skyLoad.done(show);
        onMode?.("3d");
      };
      const still = prefersReducedMotion();
      if (theirs.isWhole) {
        here();
        void theirs.enter(still);
        if (still) own.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      } else {
        // Not all here yet: the block fades into the loading scene, inside the same movement.
        own.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: still ? 200 : 700, easing: "ease-in", fill: "none" });
        theirs.enter(true).then(() => here(!theirs.isLight), () => !cancelled && setMode("stills"));
      }
      return () => {
        cancelled = true;
        theirs.dispose();
        engine.current = null;
        tellQuality(null);
      };
    }
    import("../world/engine")
      .then(async ({ WorldEngine, webglAvailable }) => {
        skyLoad.say("code", 1);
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
          tiny,
          level: latest.current.level,
          onSlow: () => slowed.current(),
        });
        if (ON_PREVIEW_HOST) (window as { sky?: WorldEngine }).sky = made; // (for scripts/skyline/real-browser.mjs)
        // The loading scene stays until the town's models are here.
        await made.ready;
        if (cancelled) return;
        made.world(latest.current);
        engine.current = made;
        setMode("3d");
        if (!tiny) skyLoad.done(!made.isLight);
        else {
          // The town comes while the block turns, unless the line is slow: then only once Play is pressed.
          const line = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
          if (!line?.saveData && !/2g|3g/.test(line?.effectiveType ?? "")) window.setTimeout(() => made?.prepare(), 1200);
          void made.whole.then(() => !cancelled && skyLoad.done(), () => undefined);
        }
        onMode?.("3d");
      })
      .catch(() => !cancelled && setMode("stills"));
    const box_ = host.current;
    return () => {
      cancelled = true;
      if (tiny && made && engine.current === made && gives.current && box_ && window.location.hash.startsWith("#/skyline")) worldHand.give(worldKey(place, trade, named), made, box_);
      else made?.dispose();
      engine.current = null;
      if (!worldHand.waiting()) tellQuality(null);
    };
  }, [mode === "stills", shell, trade, named, place]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => engine.current?.sleep(asleep), [asleep, mode]);
  // Another world after this one starts from the shed again.
  // (One that is handed on keeps how far it has come.)
  useLayoutEffect(() => () => void (tiny && worldHand.waiting() ? undefined : skyLoad.again()), []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!shell) return null;
  return createPortal(
    <div className={`world-back is-${mode} is-aside-${aside} ${tiny ? `world-sky ${night ? "is-night" : ""}` : ""}`} aria-hidden="true">
      {(mode === "stills" || slow.current > 0) && <img className="world-still" src={worldStill(buildingFor(state.level), night, tall, trade, named, place)} alt="" draggable={false} />}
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
