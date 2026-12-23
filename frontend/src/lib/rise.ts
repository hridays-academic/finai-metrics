// Phase 28: how high each result goes, and for how long (seconds). The camera
// (components/world/engine.ts) and the word on the page (skyline/RiseWord)
// share these, so they stay together. By tier: 100, 85, 50, 25, 0.
export interface RiseTimes {
  still: number; // a held breath first
  up: number;
  fill: number; // the 100 only: yellow fills the word
  hold: number;
  down: number;
}
export const RISE: RiseTimes[] = [
  { still: 0.25, up: 0.95, fill: 0.42, hold: 0.5, down: 0.48 },
  { still: 0, up: 0.68, fill: 0, hold: 0.27, down: 0.65 },
  { still: 0, up: 0.42, fill: 0, hold: 0.13, down: 0.45 },
  { still: 0, up: 0.22, fill: 0, hold: 0, down: 0.38 },
  { still: 1.2, up: 0, fill: 0, hold: 0, down: 0 },
];
export const riseLength = (tier: number) => {
  const r = RISE[tier] ?? RISE[4];
  return r.still + r.up + r.fill + r.hold + r.down;
};
