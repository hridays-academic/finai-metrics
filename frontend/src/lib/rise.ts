// Phase 30: the flight. How long each result takes you away, when its name
// shows, and how long the building takes to go up when you are back (seconds).
// The camera and plane (components/world/flight.ts), the word on the page
// (skyline/RiseWord) and the sounds share these, so they stay together.
// Phase 32: slow and steady. A better answer goes further and lasts longer; it
// doesn't go faster.
// By tier: Skyline 100, Soaring 85, Airborne 50, Lift-off 25, Grounded 0.
export interface FlightTimes {
  out: number;
  top: number; // floating at the highest point
  back: number;
  home: number; // the building comes apart and goes up again, then the question's upgrade
  pour: number; // then the coins (phase 35): all eyes on them
  word: number; // when the name appears
  stay: number; // how long it stays
  fill: number; // the 100 only: gold fills the word, in silence
}
export const FLIGHT: FlightTimes[] = [
  { out: 3.8, top: 2, back: 2, home: 2.4, pour: 4.2, word: 3.7, stay: 1.7, fill: 0.7 },
  { out: 3.6, top: 1.6, back: 2.5, home: 2.2, pour: 3.3, word: 3.3, stay: 1.9, fill: 0 }, // (phase 43: calmer, and still shorter than a 100)
  { out: 2, top: 0.6, back: 1.2, home: 1.7, pour: 2.4, word: 1.7, stay: 1.6, fill: 0 },
  { out: 1.2, top: 0.5, back: 0.8, home: 1.3, pour: 1.6, word: 0.9, stay: 1.4, fill: 0 },
  { out: 1.4, top: 0, back: 0.6, home: 0, pour: 0, word: 0.45, stay: 1.35, fill: 0 },
];

/** Phase 43: when your building keeps its shape, a band of light runs up it once instead of it being built again (seconds). */
export const LIGHT_UP = 1.3;

/** Test tools only: 0.75, 1 or 1.25 times the speed, for this visit. */
let pace = 1;
export const getFlightSpeed = () => pace;
export const setFlightSpeed = (k: number) => {
  pace = k;
};
/** A result's times at the speed chosen, with `away` as the whole time from home to home. */
export function flightTimes(tier: number): FlightTimes & { away: number } {
  const f = FLIGHT[tier] ?? FLIGHT[4];
  const t = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v / pace])) as unknown as FlightTimes;
  return { ...t, away: t.out + t.top + t.back };
}
export const flightLength = (tier: number) => {
  const f = flightTimes(tier);
  return f.away + f.home + f.pour;
};

/** Behind the plane, or as if you were in it (Test tools, 85 and 100 only). */
export type Seat = "behind" | "inside";
let seat: Seat = "behind";
export const getSeat = () => seat;
export const setSeat = (s: Seat) => {
  seat = s;
};
