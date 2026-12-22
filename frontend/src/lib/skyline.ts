// Skyline (phase 22): small helpers shared by the game, Home and Me.
import { useSyncExternalStore } from "react";

// The fixed tiers. Names change daily (the day's own four, then "Shop
// shut"), so the points, one icon and one light colour always show with them.
export const TIER_POINTS = [100, 85, 50, 25, 0] as const;
export const TIER_ICON = ["star", "sun", "half", "dot", "shut"] as const;
export const NAME_BONUS = [100, 80, 60, 40, 20]; // naming before turn 2, then 3, 4, 5, during 5
export const MAX_DAY = 600;

export function bonusAt(turn: number): number {
  return NAME_BONUS[Math.min(5, Math.max(1, turn)) - 1];
}

// Share text: one square per turn (emojis only in share text, voice.md).
const SQUARE = ["🟨", "🟧", "🟦", "🟪", "⬛"];
export function shareText(number: number, tiers: number[], total: number, named: boolean): string {
  return [`Stackly Skyline #${number}`, tiers.map((t) => SQUARE[t] ?? "⬛").join(""), `${total} / ${MAX_DAY}${named ? " · named it" : ""}`, "stackslymetrics.com"].join("\n");
}

// "Play without the clock" (Settings): same points, no 30 seconds.
const NO_CLOCK = "stackly-skyline-noclock";
const listeners = new Set<() => void>();
export function getNoClock(): boolean {
  try {
    return localStorage.getItem(NO_CLOCK) === "on";
  } catch {
    return false;
  }
}
export function setNoClock(on: boolean): void {
  try {
    if (on) localStorage.setItem(NO_CLOCK, "on");
    else localStorage.removeItem(NO_CLOCK);
  } catch {
    /* private mode: this visit only */
  }
  listeners.forEach((f) => f());
}
export function useNoClock(): boolean {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    getNoClock,
    getNoClock
  );
}

// Still pictures instead of the 3D scene (weak devices, no WebGL, or the test tools).
const STILLS = "stackly-skyline-stills";
export function forcedStills(): boolean {
  try {
    return sessionStorage.getItem(STILLS) === "on";
  } catch {
    return false;
  }
}
export function setForcedStills(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(STILLS, "on");
    else sessionStorage.removeItem(STILLS);
  } catch {
    /* ignore */
  }
}

// Phase 24: stills on a clear background, lit by day or by night.
export function stillUrl(trade: string, stage: number, grand: boolean, night?: boolean): string {
  const n = night ?? (typeof document === "undefined" || document.documentElement.getAttribute("data-mode") !== "light");
  return `/skyline/stills/${trade}-${stage}-${grand ? "g" : "p"}-${n ? "night" : "day"}.png`;
}

// Signed out, a day is kept as played in this browser only (nothing is sent).
const PLAYED = "stackly-skyline-played";
export function playedHere(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(PLAYED) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
  } catch {
    return [];
  }
}
export function markPlayedHere(n: number): void {
  try {
    localStorage.setItem(PLAYED, JSON.stringify([...new Set([...playedHere(), n])].slice(-60)));
  } catch {
    /* private mode */
  }
}

// The names to pick from when naming the company: a wide list of household
// names, so the list itself gives nothing away. Typed with autocomplete.
export const COMPANY_NAMES = [
  "Adidas", "Airbus", "Akzo Nobel", "Alphabet", "Amazon", "Amul", "Apple", "Asian Paints", "Atari", "Bajaj Auto",
  "Bata", "Bayer", "Bikaji", "Bisleri", "Boeing", "Bosch", "Britannia", "Cadbury", "Canon", "Casio",
  "Cipla", "Colgate-Palmolive", "Dabur", "Danone", "Dell", "Disney", "Dr. Reddy's", "Dyson", "Eicher Motors", "Electrolux",
  "Emami", "Ferrari", "Ferrero", "Fevicol", "Ford", "Fujifilm", "Gillette", "Godrej", "Haldiram's", "Hamleys",
  "Harley-Davidson", "Hasbro", "Havells", "Heinz", "Hero MotoCorp", "Hershey's", "Hindustan Unilever", "Hitachi", "Honda", "HP",
  "Hyundai", "IBM", "IKEA", "Infosys", "Intel", "ITC", "Kellogg's", "Kikkoman", "Kraft", "L'Oreal",
  "Lakme", "LEGO", "Lenovo", "LG", "Lindt", "Mahindra", "Marico", "Mars", "Mattel", "Maruti Suzuki",
  "McDonald's", "Mercedes-Benz", "Michelin", "Microsoft", "Mitsubishi", "MRF", "Nestle", "Netflix", "Nike", "Nintendo",
  "Nirma", "Nivea", "Nokia", "Nvidia", "Olympus", "Panasonic", "Parle", "PepsiCo", "Peugeot", "Philips",
  "Pidilite", "Porsche", "Procter & Gamble", "Puma", "Raymond", "Reckitt", "Reliance", "Rolex", "Samsung", "Sega",
  "Sharp", "Shell", "Siemens", "Sony", "Starbucks", "Subway", "Suzuki", "Swatch", "Tata Motors", "Tata Tea",
  "Tesla", "Titan", "Toshiba", "Toyota", "Tupperware", "TVS Motor", "Unilever", "Volkswagen", "Volvo", "Whirlpool",
  "Wipro", "Wrigley", "Xerox", "Yakult", "Yamaha", "Zara",
];

export function suggestions(q: string, limit = 8): string[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const starts = COMPANY_NAMES.filter((n) => n.toLowerCase().startsWith(s));
  const inside = COMPANY_NAMES.filter((n) => !n.toLowerCase().startsWith(s) && n.toLowerCase().includes(s));
  return [...starts, ...inside].slice(0, limit);
}
