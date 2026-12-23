// Phase 30: the flight. How long each result takes you away, when its name
// shows, and how long the building takes to go up when you are back (seconds).
// The camera and plane (components/world/flight.ts) and the word on the page
// (skyline/RiseWord) share these, so they stay together.
// By tier: Skyline 100, Soaring 85, Airborne 50, Lift-off 25, Grounded 0.
export interface FlightTimes {
  away: number; // from the answer to being back
  word: number; // when the name appears
  stay: number; // how long it stays
  fill: number; // the 100 only: gold fills the word, in silence
  home: number; // the building comes apart and goes up again
}
export const FLIGHT: FlightTimes[] = [
  { away: 4.0, word: 1.92, stay: 1.25, fill: 0.5, home: 1.5 },
  { away: 2.8, word: 0.95, stay: 1.2, fill: 0, home: 1.5 },
  { away: 2.0, word: 0.55, stay: 1.0, fill: 0, home: 1.5 },
  { away: 1.6, word: 0.4, stay: 0.95, fill: 0, home: 1.5 },
  { away: 1.2, word: 0.3, stay: 0.9, fill: 0, home: 0 },
];
export const flightLength = (tier: number) => {
  const f = FLIGHT[tier] ?? FLIGHT[4];
  return f.away + f.home;
};

/** Behind the plane, or as if you were in it (Test tools, 85 and 100 only). */
export type Seat = "behind" | "inside";
let seat: Seat = "behind";
export const getSeat = () => seat;
export const setSeat = (s: Seat) => {
  seat = s;
};
