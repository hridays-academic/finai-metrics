import { fetchSkylineDay, fetchSkylineToday, type SkylineDay, type SkylineToday } from "./api";

// Home has already asked for today's Skyline when Play is pressed (phase 41):
// the game starts from the same answer, so its panel has its words at once.
let kept: { today: SkylineToday; day: SkylineDay | null; at: number; who: number | null } | null = null;

export async function loadToday(who: number | null): Promise<{ today: SkylineToday; day: SkylineDay | null }> {
  const today = await fetchSkylineToday();
  const n = today.n ?? today.preview_n ?? null;
  const day = n === null ? null : await fetchSkylineDay(n);
  kept = { today, day, at: Date.now(), who };
  return kept;
}

/** What Home was told less than two minutes ago, for the same player and day. The game forgets it once it has begun (forgetToday), for it says what was played. */
export function takeToday(who: number | null, n: number | null) {
  const k = kept;
  return k && k.day && k.who === who && Date.now() - k.at < 120000 && (n === null || k.day.n === n) ? k : null;
}
export const forgetToday = () => void (kept = null);
