import type { PracticeCard } from "./types";

// The big word on a practice tile: the company's name, or in Mystery mode
// its sector (H7).
export const tileHeadline = (c: PracticeCard) => (c.name ?? c.sector_name).trim().toLowerCase();

// Home's practice tiles (phase-15, Hriday): only quarters the visitor can
// play now (locked ones stay on the Practice page), each headline once, and a
// different sector on each tile where there are enough sectors.
export function pickHomeTiles(all: PracticeCard[], count = 3, random: () => number = Math.random): PracticeCard[] {
  const pool = all.filter((c) => !c.locked);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked: PracticeCard[] = [];
  const headlines = new Set<string>();
  const sectors = new Set<string>();
  const take = (newSectorOnly: boolean) => {
    for (const c of pool) {
      if (picked.length >= count) return;
      if (picked.includes(c) || headlines.has(tileHeadline(c))) continue;
      if (newSectorOnly && sectors.has(c.sector)) continue;
      picked.push(c);
      headlines.add(tileHeadline(c));
      sectors.add(c.sector);
    }
  };
  take(true);
  take(false);
  return picked;
}
