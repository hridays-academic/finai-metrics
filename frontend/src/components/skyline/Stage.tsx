import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import type { BuildOpts } from "./voxels";
import type { SkylineEngine } from "./engine";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { forcedStills, stillUrl } from "../../lib/skyline";
import { useNight } from "../../lib/daylight";
import { SKY_SOUND } from "../../lib/skySound";
import { ballSkinColours } from "../ripple/pixels";
import { skyLoad } from "../../lib/skyLoad";
import WorldBack, { type WorldBackHandle } from "./WorldBack";

// The scene behind the game (phase 22). The first paint is a still picture
// of the same model (no waiting for Three.js); the 3D canvas takes over once
// its code has loaded. No WebGL, slow frames or the test tools' switch: the
// stills stay, and the game is fully playable with them. Reduced motion: a
// clean cross-fade between still stages.
export interface StageHandle {
  show: (o: BuildOpts, litAll?: boolean) => void;
  upgrade: (o: BuildOpts, grand: boolean) => Promise<void>;
  radiance: (tier: number) => Promise<void>;
  setLamp: (level: number, warn: boolean) => void;
  street: (others: BuildOpts[]) => Promise<void>;
  /** Phase 26: the cloth drops and the real name lights up on the sign (3D world only). */
  reveal?: (name: string) => Promise<void>;
  /** Where the building sits at the end: the whole window, above the middle panel, or beside the open one. */
  place?: (where: "whole" | "beside") => void;
  /** The 3D world only: straight to a scene; what an answer earned (it grows the building). */
  world?: (state: WorldState) => void;
  result?: (q: number, tier: number, level: number, onQuiet?: () => void) => Promise<void>;
  skip: () => void;
  snapshot: () => string | null;
  /** After the still picture took over for being too slow: try 3D again. */
  retry?: () => void;
  /** What this device was given, in one line (Test tools). */
  report?: () => string;
}

export interface WorldState {
  level: number;
  features: (number | null)[];
  tiers: number[];
}

interface Props {
  initial: BuildOpts;
  label: string;
  children?: ReactNode; // glass controls over the scene
  onMode?: (mode: "3d" | "stills") => void;
  /** Phase 33, a day of ideas: nothing is covered, and the sign says what the building is. */
  named?: boolean;
  /** Phase 25: typed days live in one 3D world (garden and building together). */
  world?: boolean;
  /** Phase 36: which place the day happens in. */
  place?: string;
}

const Stage = forwardRef<StageHandle, Props>(function Stage(props, ref) {
  return props.world ? <WorldStage {...props} ref={ref} /> : <VoxelStage {...props} ref={ref} />;
});

const VoxelStage = forwardRef<StageHandle, Props>(function VoxelStage({ initial, label, children, onMode }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<SkylineEngine | null>(null);
  const current = useRef<BuildOpts>(initial);
  const [mode, setMode] = useState<"loading" | "3d" | "stills">(forcedStills() ? "stills" : "loading");
  const [stillOpts, setStill] = useState<BuildOpts>(initial);
  const night = useNight();
  const still = stillUrl(stillOpts.trade, stillOpts.stage, stillOpts.grand, night);
  const [fading, setFading] = useState(false);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (mode === "stills") {
      skyLoad.done();
      onMode?.("stills");
      return;
    }
    let cancelled = false;
    let made: SkylineEngine | null = null;
    import("./engine")
      .then(({ SkylineEngine, webglAvailable }) => {
        if (cancelled || !host.current) return;
        if (!webglAvailable()) {
          setMode("stills");
          return;
        }
        made = new SkylineEngine(host.current, {
          reduced,
          onSlow: () => {
            // Slow frames: switch to the stills for the rest of the visit.
            setMode("stills");
          },
        });
        made.setBall(ballSkinColours().G);
        made.setEra(current.current.year);
        made.show(current.current, current.current.stage === 0 || current.current.grand);
        engine.current = made;
        setMode("3d");
        skyLoad.done();
        onMode?.("3d");
      })
      .catch(() => !cancelled && setMode("stills"));
    return () => {
      cancelled = true;
      made?.dispose();
      engine.current = null;
    };
  }, [mode === "stills"]); // eslint-disable-line react-hooks/exhaustive-deps

  const crossFade = (o: BuildOpts) =>
    new Promise<void>((resolve) => {
      setFading(true);
      window.setTimeout(() => {
        setStill(o);
        engine.current?.show(o, o.grand);
        setFading(false);
        resolve();
      }, reduced ? 180 : 260);
    });

  useImperativeHandle(ref, () => ({
    show(o, litAll) {
      current.current = o;
      setStill(o);
      engine.current?.setEra(o.year);
      engine.current?.show(o, litAll);
    },
    async upgrade(o, grand) {
      current.current = o;
      const e = engine.current;
      if (!e || reduced) return crossFade(o);
      e.setEra(o.year);
      setStill(o);
      await e.upgrade(o, { lit: grand ? 1 : 0.4, sweep: grand });
    },
    async radiance(tier) {
      await engine.current?.radiance(tier);
    },
    setLamp(level, warn) {
      engine.current?.setLamp(level, warn);
    },
    async street(others) {
      await engine.current?.street(others);
    },
    skip() {
      engine.current?.skip();
    },
    snapshot() {
      return engine.current?.snapshot() ?? null;
    },
  }));

  return (
    <div className={`sky-stage is-${mode}`}>
      <div className="sky-scene" role="img" aria-label={label}>
        <img className={`sky-still ${fading ? "is-fading" : ""}`} src={still} alt="" draggable={false} />
        <div ref={host} className={`sky-canvas-host ${fading ? "is-fading" : ""}`} />
      </div>
      {children}
    </div>
  );
});

// The world (phase 25; phase 27: components/skyline/WorldBack). The canvas
// sits behind the whole page; the camera frames the building inside this
// stage box, or the whole window while the panels step aside for a 100.
/** On a phone the card stands at the bottom, and the building fills the space above it (phase 32). */
function aboveTheCard(W: number, H: number): DOMRect {
  const card = document.querySelector<HTMLElement>(".sky-panel");
  const bar = document.querySelector<HTMLElement>(".app-header");
  const top = bar && getComputedStyle(bar).visibility !== "hidden" ? bar.getBoundingClientRect().bottom + 14 : 16;
  // (On a screen too short for both, the score covers the building.)
  const bottom = !card?.offsetHeight || card.offsetTop < top + 110 ? H * 0.6 : card.offsetTop - 10;
  return new DOMRect(W * 0.03, top, W * 0.94, Math.max(90, bottom - top));
}

const WorldStage = forwardRef<StageHandle, Props>(function WorldStage({ initial, label, children, onMode, named, place }, ref) {
  const scene = useRef<HTMLDivElement>(null);
  const back = useRef<WorldBackHandle>(null);
  const where = useRef<"whole" | "beside">("beside");
  const [state, setState] = useState<WorldState>({ level: 0, features: [null, null, null, null, null], tiers: [] });
  const [mode, setMode] = useState<"loading" | "3d" | "stills">("loading");
  const engine = () => back.current?.engine() ?? null;

  useImperativeHandle(ref, () => ({
    show() {},
    async upgrade() {},
    async radiance() {},
    async street() {},
    world(s) {
      setState(s);
      engine()?.world(s);
    },
    async result(q, tier, level, onQuiet) {
      setState((s) => ({ level, features: s.features.map((f, i) => (i === q - 1 && tier <= 3 ? tier : f)), tiers: [...s.tiers, tier] }));
      const e = engine();
      // Without the 3D (or without motion) the word still gets its moment.
      if (!e || prefersReducedMotion()) {
        void e?.result(q, tier, level);
        SKY_SOUND.still(tier);
        await new Promise((ok) => window.setTimeout(ok, 1500));
      } else await e.result(q, tier, level, onQuiet);
    },
    async reveal(name) {
      await engine()?.reveal(name);
    },
    place(w) {
      where.current = w;
    },
    setLamp(level, warn) {
      engine()?.setLamp(level, warn);
    },
    skip() {
      engine()?.skip();
    },
    retry() {
      back.current?.retry();
    },
    report() {
      return engine()?.report() ?? `Still picture (${mode})`;
    },
    snapshot() {
      return engine()?.snapshot() ?? null;
    },
  }));

  return (
    <div className={`sky-stage is-world is-${mode}`}>
      <div className="sky-scene" role="img" aria-label={label} ref={scene} />
      {children}
      <WorldBack
        ref={back}
        state={state}
        trade={initial.trade}
        named={named}
        place={place}
        aside="left"
        frame={() => {
          const W = window.innerWidth;
          const H = window.innerHeight;
          const desk = W >= 1024;
          if (desk && where.current === "whole") return new DOMRect(0, H * 0.1, W, H * 0.86);
          // While a result plays, the card is out of the way: the building stands in the middle of the whole screen (phase 36).
          if (!desk && H > W && document.querySelector(".sky-game.is-aside")) return new DOMRect(W * 0.03, H * 0.33, W * 0.94, H * 0.5);
          if (W <= 760 || (!desk && document.querySelector(".sky-game:is(.end-card, .end-open)"))) return aboveTheCard(W, H);
          // (Clear of the header: a tall roof isn't tucked behind it.)
          const r = scene.current?.getBoundingClientRect();
          const bar = document.querySelector(".app-header")?.getBoundingClientRect().bottom ?? 0;
          return r ? new DOMRect(r.left, r.top + bar + 10, r.width, r.height - bar - 18) : null;
        }}
        onMode={(m) => {
          setMode(m);
          onMode?.(m);
        }}
      />
    </div>
  );
});

export default Stage;
