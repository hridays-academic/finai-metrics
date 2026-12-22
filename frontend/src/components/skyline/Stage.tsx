import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { WorldEngine } from "../world/engine";
import type { BuildOpts } from "./voxels";
import type { SkylineEngine } from "./engine";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { forcedStills, stillUrl } from "../../lib/skyline";
import { useNight } from "../../lib/daylight";
import { ballSkinColours } from "../ripple/pixels";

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
  /** Phase 26 (3D world only): straight to a scene; grow to a level; a question's upgrade; the ending street. */
  world?: (state: WorldState) => void;
  grow?: (level: number) => Promise<void>;
  feature?: (q: number, tier: number) => Promise<void>;
  ending?: (levels: number[]) => Promise<void>;
  skip: () => void;
  snapshot: () => string | null;
  /** Where the building is on screen (phase 25: points fly out of it). */
  point?: () => { x: number; y: number } | null;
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
  /** Phase 25: typed days live in one 3D world (garden and building together). */
  world?: boolean;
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

// Phase 25: the world. The canvas sits behind the whole page (in the app
// shell, under the content); the camera frames the building inside this
// stage box. Before the 3D loads, and if it never does, a still picture of
// the same scene stands in, and the game plays the same.
const WorldStage = forwardRef<StageHandle, Props>(function WorldStage({ initial, label, children, onMode }, ref) {
  const scene = useRef<HTMLDivElement>(null);
  const engine = useRef<WorldEngine | null>(null);
  const current = useRef<BuildOpts>(initial);
  const [mode, setMode] = useState<"loading" | "3d" | "stills">(forcedStills() ? "stills" : "loading");
  const [stageN, setStageN] = useState(initial.stage);
  const [shell, setShell] = useState<HTMLElement | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const night = useNight();
  const reduced = prefersReducedMotion();
  // The scene asked for before the 3D code has loaded (a refresh mid-game, or the end).
  const pending = useRef<WorldState | null>(null);

  useEffect(() => setShell(document.querySelector<HTMLElement>(".app-shell")), []);

  useEffect(() => {
    if (mode !== "3d") return;
    const root = document.documentElement;
    root.dataset.world = "on";
    return () => {
      delete root.dataset.world;
    };
  }, [mode]);

  useEffect(() => {
    if (mode === "stills") {
      onMode?.("stills");
      return;
    }
    if (!shell) return;
    let cancelled = false;
    let made: WorldEngine | null = null;
    import("../world/engine")
      .then(({ WorldEngine, webglAvailable }) => {
        if (cancelled || !host.current) return;
        if (!webglAvailable()) {
          setMode("stills");
          return;
        }
        made = new WorldEngine(host.current, {
          reduced,
          frame: () => scene.current?.getBoundingClientRect() ?? null,
          onSlow: () => setMode("stills"),
          version: stallVersion(),
        });
        made.setBall(ballSkinColours().G);
        made.show(stillsParam("bare") ? -1 : Number(stillsParam("stage") ?? current.current.stage));
        if (pending.current) made.world(pending.current);
        engine.current = made;
        setMode("3d");
        onMode?.("3d");
      })
      .catch(() => !cancelled && setMode("stills"));
    return () => {
      cancelled = true;
      made?.dispose();
      engine.current = null;
    };
  }, [mode === "stills", shell]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    show(o) {
      current.current = o;
      setStageN(o.stage);
      engine.current?.show(o.stage);
    },
    async upgrade(o) {
      current.current = o;
      setStageN(o.stage);
      await engine.current?.upgrade(o.stage);
    },
    async radiance(tier) {
      await engine.current?.radiance(tier);
    },
    setLamp(level, warn) {
      engine.current?.setLamp(level, warn);
    },
    async street() {},
    async reveal(name) {
      await engine.current?.reveal(name);
    },
    world(state) {
      pending.current = state;
      engine.current?.world(state);
    },
    async grow(level) {
      if (pending.current) pending.current = { ...pending.current, level };
      await engine.current?.grow(level);
    },
    async feature(q, tier) {
      if (pending.current && tier <= 3) {
        const features = pending.current.features.slice();
        features[q - 1] = tier;
        pending.current = { ...pending.current, features };
      }
      await engine.current?.feature(q, tier);
    },
    async ending(levels) {
      await engine.current?.ending(levels);
    },
    skip() {
      engine.current?.skip();
    },
    snapshot() {
      return engine.current?.snapshot() ?? null;
    },
    point() {
      return engine.current?.screenPoint() ?? null;
    },
  }));

  const still = worldStill(Math.min(1, stageN), night);
  return (
    <div className={`sky-stage is-world is-${mode}`}>
      <div className="sky-scene" role="img" aria-label={label} ref={scene}>
        {mode !== "3d" && <img className="sky-still" src={still} alt="" draggable={false} />}
      </div>
      {children}
      {shell && createPortal(<div ref={host} className="world-host" aria-hidden="true" />, shell)}
    </div>
  );
});

/** A still of the world for a building, by day or night (made by scripts/skyline/world-stills.mjs). */
export function worldStill(stage: number, night: boolean): string {
  return `/skyline/world/${stage === 0 ? "stall" : "shop"}-${night ? "night" : "day"}.png`;
}

/** Settings for scripts/skyline/world-stills.mjs only: the garden alone, or a given building. */
function stillsParam(key: string): string | null {
  const m = new RegExp(`[?&]${key}=([0-9]+)`).exec(window.location.hash);
  return m ? m[1] : null;
}

/** The test tools' stall version (phase 25 compares three); 1 is the default. */
function stallVersion(): 1 | 2 | 3 {
  const m = /[?&]stall=([123])/.exec(window.location.hash);
  return m ? (Number(m[1]) as 1 | 2 | 3) : 1;
}

export default Stage;
