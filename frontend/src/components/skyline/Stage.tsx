import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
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
  skip: () => void;
  snapshot: () => string | null;
}

interface Props {
  initial: BuildOpts;
  label: string;
  children?: ReactNode; // glass controls over the scene
  onMode?: (mode: "3d" | "stills") => void;
}

const Stage = forwardRef<StageHandle, Props>(function Stage({ initial, label, children, onMode }, ref) {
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

export default Stage;
