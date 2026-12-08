import { type PointerEvent, useEffect, useMemo, useRef } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { SOUND } from "../../lib/chip";
import { countryAt, countryCentre, countryIndex, mapGrid, MAP_Y, SCENE_H, SCENE_W, toScene } from "../../lib/ripple";
import { MAP_H, MAP_W } from "./worldGrid";
import { BALL, type Colour, drawSprite, PALETTE, ring, splash } from "./pixels";

// The Ripple scene (phase 18): the pixel world map, the gold ball and the
// rings, in a 320 x 180 canvas scaled up with crisp pixels. It draws only
// when something happens (a cue): no idle loop. Under reduced motion each
// cue jumps straight to its last frame.
export type Cue =
  | { kind: "still"; id: number }
  | { kind: "clue"; id: number; country: string | null }
  | { kind: "found"; id: number }
  | { kind: "replay"; id: number };

interface Props {
  event: { lat: number; lon: number } | null; // where the ball lands, once found
  lit: (string | null)[]; // the clue countries shown so far
  gold?: string[]; // flashes gold: your hits
  miss?: string[]; // a tapped country that wasn't it
  cue: Cue;
  onTap?: (country: string | null) => void;
  label: string; // what a screen reader hears
}

const STEP_MS = 83; // about 12 steps a second: the stepped, low-frame-rate feel

function pixelsOf(id: string | null): number[] {
  const k = countryIndex(id);
  if (!k) return [];
  const grid = mapGrid();
  const out: number[] = [];
  for (let i = 0; i < grid.length; i++) if (grid[i] === k) out.push(i);
  return out;
}

function baseImage(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = SCENE_W;
  c.height = SCENE_H;
  const g = c.getContext("2d")!;
  // Sea: a quiet two-tone dither, a little darker towards the poles.
  for (let y = 0; y < SCENE_H; y++) {
    for (let x = 0; x < SCENE_W; x++) {
      const deep = y < 26 || y > SCENE_H - 26;
      g.fillStyle = PALETTE[(x + y) % 2 === 0 ? "sea0" : deep ? "sea0" : "sea1"];
      g.fillRect(x, y, 1, 1);
    }
  }
  const grid = mapGrid();
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    if (!v) continue;
    const x = i % MAP_W, y = Math.floor(i / MAP_W);
    const edge = (x > 0 && grid[i - 1] !== v) || (x < MAP_W - 1 && grid[i + 1] !== v) || (y > 0 && grid[i - MAP_W] !== v) || (y < MAP_H - 1 && grid[i + MAP_W] !== v);
    g.fillStyle = PALETTE[edge ? "landEdge" : "land"];
    g.fillRect(x, MAP_Y + y, 1, 1);
  }
  return c;
}

let cachedBase: HTMLCanvasElement | null = null;

export default function RippleCanvas({ event, lit, gold = [], miss = [], cue, onTap, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const litPixels = useMemo(() => lit.map((c) => ({ id: c, px: pixelsOf(c) })), [lit.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const goldPixels = useMemo(() => gold.flatMap(pixelsOf), [gold.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const missPixels = useMemo(() => miss.flatMap(pixelsOf), [miss.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = event ? toScene(event.lat, event.lon) : null;

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    cachedBase ??= baseImage();
    const base = cachedBase;
    const paint = (px: number[], colour: Colour) => {
      g.fillStyle = PALETTE[colour];
      for (const i of px) g.fillRect(i % MAP_W, MAP_Y + Math.floor(i / MAP_W), 1, 1);
    };
    const targets = lit.map((c) => countryCentre(c)).filter((p): p is [number, number] => p !== null);
    const reach = at ? Math.max(36, ...targets.map(([x, y]) => Math.hypot(x - at[0], y - at[1]) + 4)) : 0;
    const distOf = (id: string | null) => {
      const p = countryCentre(id);
      return at && p ? Math.hypot(p[0] - at[0], p[1] - at[1]) : 0;
    };

    // One frame: everything that is true at this step of the cue.
    const frame = (step: number) => {
      g.drawImage(base, 0, 0);
      const kind = cue.kind;
      const ringSteps = 12;
      // Rings: during "found" after the landing (steps 9..20), during "replay" (0..11).
      const ringStep = kind === "found" ? step - 9 : kind === "replay" ? step : -1;
      const radius = ringStep >= 0 ? Math.min(1, (ringStep + 1) / ringSteps) * reach : at ? reach : 0;
      for (const { id, px } of litPixels) {
        const reached = !at || kind === "still" || kind === "clue" || distOf(id) <= radius;
        paint(px, reached ? "clue" : "landHi");
      }
      if (kind === "clue" && step < 3 && cue.country) paint(pixelsOf(cue.country), step % 2 === 0 ? "white" : "clueHi");
      paint(missPixels, "miss");
      if (goldPixels.length) {
        const flashing = kind === "replay" && step >= ringSteps && step < ringSteps + 6;
        paint(goldPixels, flashing && step % 2 === 1 ? "goldHi" : "gold");
      }
      if (at && ringStep >= 0 && ringStep < ringSteps) {
        for (let k = 0; k < 3; k++) {
          const r = radius - k * 7;
          if (r > 0) ring(g, at[0], at[1], r, k === 0 ? "ring" : "ringDim", SCENE_W, SCENE_H);
        }
      }
      // The ball.
      if (at) {
        if (kind === "found" && step < 6) {
          const y = Math.round(at[1] - 70 + (step / 5) * 70);
          drawSprite(g, BALL.drop, at[0], y);
        } else if (kind === "found" && step === 6) {
          drawSprite(g, BALL.squash, at[0], at[1] + 2);
          splash(g, at[0], at[1], 0, true);
        } else if (kind === "found" && step < 9) {
          drawSprite(g, BALL.bounce, at[0], at[1] - (step === 7 ? 4 : 2));
          splash(g, at[0], at[1], step - 6, true);
        } else {
          drawSprite(g, BALL.idle, at[0], at[1] + 1);
        }
      }
    };

    const last = cue.kind === "found" ? 21 : cue.kind === "replay" ? 18 : cue.kind === "clue" ? 3 : 0;
    if (prefersReducedMotion() || last === 0) {
      frame(last);
      return;
    }
    if (cue.kind === "found") SOUND.splash();
    if (cue.kind === "clue") SOUND.clue();
    let step = 0;
    let started = 0;
    let raf = 0;
    const tick = (now: number) => {
      if (!started) started = now;
      const due = Math.min(last, Math.floor((now - started) / STEP_MS));
      if (due !== step || step === 0) {
        step = due;
        frame(step);
        if (cue.kind === "replay" && step === 12) SOUND.hit();
      }
      if (step < last) raf = requestAnimationFrame(tick);
    };
    frame(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cue.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function tap(e: PointerEvent<HTMLCanvasElement>) {
    if (!onTap) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * SCENE_W);
    const y = Math.floor(((e.clientY - r.top) / r.height) * SCENE_H);
    onTap(countryAt(x, y));
  }

  return (
    <canvas
      ref={ref}
      className={`ripple-canvas ${onTap ? "is-tappable" : ""}`}
      width={SCENE_W}
      height={SCENE_H}
      role="img"
      aria-label={label}
      onPointerDown={tap}
    />
  );
}
