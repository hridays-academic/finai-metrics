import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { BUSINESS_FACTS } from "../../lib/businessFacts";
import { useNight } from "../../lib/daylight";
import { skyLoad } from "../../lib/skyLoad";
import { tabBuilding, tabOwn } from "../../lib/tabIcon";

// What you see while the 3D world comes (phase 41): a flat pixel scene drawn
// by code, so it is there at once and sharp at any size. A little plane
// crosses a clear sky and a building stacks up floor by floor; its height is
// the real progress (lib/skyLoad.ts). The world then fades in over it.
//
// Everything that moves is a transform, so it keeps moving while the page is
// busy making the world.

export const FLOORS = 12;
const FLOOR = 8; // a floor's height, in grid squares
const SHED = 11;
const TALL = SHED + FLOORS * FLOOR + 14; // with the spire

type Rect = [x: number, y: number, w: number, h: number, fill: string];
const Art = ({ rects }: { rects: Rect[] }) => (
  <>
    {rects.map(([x, y, w, h, fill], i) => (
      <rect key={i} x={x} y={y} width={w} height={h} style={{ fill: `var(--${fill})` }} />
    ))}
  </>
);

/** One floor, its middle at 0 and its foot at 0: brick, then stone, then glass, narrower each time. */
export function floorArt(i: number): Rect[] {
  const band = Math.floor(i / 4);
  const half = [17, 14, 11][band];
  const wall = ["brick", "stone", "glass"][band];
  const out: Rect[] = [
    [-half, -FLOOR, half * 2, FLOOR, wall],
    [half - 4, -FLOOR, 4, FLOOR, `${wall}-side`],
    [-half, -FLOOR, half * 2, 1, `${wall}-line`],
  ];
  const n = [5, 4, 3][band];
  const step = (half * 2 - 4) / n;
  for (let w = 0; w < n; w++) out.push([Math.round(-half + 2 + w * step), -FLOOR + 3, 3, 4, (i * 7 + w * 5) % 6 === 0 ? "pane-off" : "pane"]);
  return out;
}

/** What stands on top: the shed's roof, a flat one with a water tank, then a spire. */
function roofArt(n: number): Rect[] {
  if (n === 0) return [[-19, -2, 38, 2, "roof-dark"], [-16, -4, 32, 2, "roof"], [-12, -6, 24, 2, "roof"], [-8, -8, 16, 2, "roof"], [9, -10, 3, 5, "roof-dark"]];
  if (n <= 4) return [[-18, -2, 36, 2, "brick-line"], [6, -4, 1, 2, "ink"], [11, -4, 1, 2, "ink"], [5, -9, 8, 5, "roof"], [5, -9, 8, 1, "roof-dark"]];
  if (n <= 8) return [[-15, -2, 30, 2, "stone-line"], [-10, -5, 8, 3, "stone-side"], [4, -8, 1, 6, "ink"], [5, -8, 4, 3, "sun"]];
  if (n < FLOORS) return [[-12, -2, 24, 2, "glass-line"], [-6, -5, 12, 3, "glass-side"]];
  return [[-12, -2, 24, 2, "glass-line"], [-7, -5, 14, 3, "sun"], [-4, -8, 8, 3, "sun"], [-1, -14, 2, 6, "sun"]];
}

const SHED_ART: Rect[] = [
  [-17, -SHED, 34, SHED, "wood"],
  [13, -SHED, 4, SHED, "wood-side"],
  [-17, -8, 34, 1, "wood-side"],
  [-17, -4, 34, 1, "wood-side"],
  [-4, -8, 8, 8, "ink"],
  [-13, -8, 6, 4, "pane"],
  [6, -8, 5, 4, "pane"],
];
const TREE: Rect[] = [[-1, -6, 2, 6, "wood-side"], [-5, -12, 10, 6, "leaf"], [-3, -15, 6, 3, "leaf"], [1, -12, 4, 6, "leaf-dark"]];
/** Seen from the side, flying right. */
const PLANE: Rect[] = [
  [0, 0, 2, 5, "sun-deep"], [1, 2, 4, 3, "sun-deep"],
  [2, 4, 18, 4, "sun"], [5, 8, 13, 1, "sun-deep"],
  [11, 2, 5, 2, "pane"],
  [8, 6, 8, 2, "white"], [9, 8, 7, 1, "white-side"],
  [20, 5, 1, 2, "ink"],
  [14, 9, 1, 1, "ink"], [13, 10, 3, 2, "ink"],
];
const STARS = [[6, 9], [17, 24], [29, 7], [41, 17], [58, 6], [66, 27], [77, 13], [88, 30], [94, 8], [12, 40], [50, 33], [82, 45]];

/** How tall the building stands now: a floor at a time, so each is seen going up. */
function useFloors(k: number, still: boolean): number {
  const want = Math.min(FLOORS, Math.floor(k * FLOORS + 0.02));
  const [n, setN] = useState(want);
  useEffect(() => {
    if (n >= want) return void (n > want && setN(want));
    const id = window.setTimeout(() => setN(n + 1), 110);
    return () => window.clearTimeout(id);
  }, [n, want]);
  return still ? FLOORS : n;
}

/** The size of a grid square, in whole pixels, and where the ground is. */
function measure() {
  const [W, H] = [window.innerWidth, window.innerHeight];
  const desk = W >= 1024;
  const card = document.querySelector<HTMLElement>(".sky-game .sky-panel");
  // On a phone the card stands at the bottom: the ground and its line stay above it.
  const top = !desk && card?.offsetHeight ? card.getBoundingClientRect().top : H * 0.543; // (where the day's card will be)
  const ground = desk ? Math.round(H * 0.8) : Math.round(Math.max(H * 0.3, Math.min(top - 84, H * 0.56)));
  const u = Math.max(2, Math.min(7, Math.floor((ground - 84) / TALL)));
  return { u, ground, desk };
}

export default function LoadingScene() {
  const { k, done } = useSyncExternalStore(skyLoad.subscribe, skyLoad.get, skyLoad.get);
  const [gone, setGone] = useState(done);
  const [at, setAt] = useState(measure);
  const night = useNight();
  const still = prefersReducedMotion();
  const floors = useFloors(k, still);
  const box = useRef<HTMLDivElement>(null);

  // The world fades in over it; then it goes.
  useEffect(() => {
    if (!done) return setGone(false);
    const id = window.setTimeout(() => setGone(true), 700);
    return () => window.clearTimeout(id);
  }, [done]);

  useEffect(() => {
    if (gone) return;
    const on = () => setAt((old) => {
      const now = measure();
      return now.u === old.u && now.ground === old.ground && now.desk === old.desk ? old : now;
    });
    on();
    window.addEventListener("resize", on);
    // (The card's words come a moment later, and make it taller.)
    const id = window.setInterval(on, 400);
    return () => {
      window.removeEventListener("resize", on);
      window.clearInterval(id);
    };
  }, [gone]);

  useEffect(() => tabBuilding(done ? 5 : Math.min(4, Math.floor(k * 5))), [k, done]);
  useEffect(() => tabOwn, []);

  if (gone) return null;
  return (
    <div
      ref={box}
      className={`sky-load ${night ? "is-night" : ""} ${still ? "is-still" : ""} ${at.desk ? "is-wide" : ""}`}
      style={{ "--u": `${at.u}px`, "--ground": `${at.ground}px` } as CSSProperties}
      role="progressbar"
      aria-label="Building your skyline"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(k * 100)}
    >
      <Sky />
      <div className="sky-load-land" />
      <div className="sky-load-plane">
        <svg viewBox="0 0 22 12" shapeRendering="crispEdges" aria-hidden="true">
          <Art rects={PLANE} />
          <rect className="sky-load-prop" x="21" y="2" width="1" height="8" />
        </svg>
      </div>
      <Tower n={floors} />
      <div className="sky-load-words">
        {still && (
          <div className="sky-load-bar" aria-hidden="true">
            <span style={{ transform: `scaleX(${k})` }} />
          </div>
        )}
        <Facts />
      </div>
    </div>
  );
}

function Sky() {
  return (
    <div className="sky-load-sky" aria-hidden="true">
      {STARS.map(([x, y]) => (
        <i key={`${x}${y}`} style={{ left: `${x}%`, top: `${y}%` }} />
      ))}
      <b />
    </div>
  );
}

function Tower({ n }: { n: number }) {
  const roof = useMemo(() => roofArt(n), [n]);
  return (
    <svg className="sky-load-tower" viewBox={`-40 ${-TALL} 80 ${TALL}`} shapeRendering="crispEdges" aria-hidden="true">
      {/* The next floor waits behind the one below it and rises into its place, with the roof on top. */}
      {Array.from({ length: FLOORS }, (_, i) => FLOORS - 1 - i).map((i) => (
        <g key={i} className="sky-load-floor" style={{ transform: `translateY(${-(SHED + Math.min(i, Math.max(n - 1, 0)) * FLOOR) + (n > i ? 0 : FLOOR)}px)`, visibility: i <= n ? "visible" : "hidden" }}>
          <Art rects={floorArt(i)} />
        </g>
      ))}
      <g className="sky-load-floor" style={{ transform: `translateY(${-(SHED + n * FLOOR)}px)` }}>
        <Art rects={roof} />
      </g>
      <Art rects={SHED_ART} />
      <g transform="translate(29 0)">
        <Art rects={TREE} />
      </g>
      <g transform="translate(-30 0)">
        <Art rects={TREE} />
      </g>
    </svg>
  );
}

function Facts() {
  const [i, setI] = useState(() => Math.floor(Math.random() * BUSINESS_FACTS.length));
  useEffect(() => {
    const id = window.setInterval(() => setI((x) => (x + 7) % BUSINESS_FACTS.length), 4500);
    return () => window.clearInterval(id);
  }, []);
  return (
    <p className="sky-load-fact" key={i}>
      {BUSINESS_FACTS[i]}
    </p>
  );
}
