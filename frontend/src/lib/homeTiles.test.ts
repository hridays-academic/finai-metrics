import { describe, expect, it } from "vitest";
import type { PracticeCard } from "./types";
import { pickHomeTiles, tileHeadline } from "./homeTiles";

const card = (code: string, sector_name: string, extra: Partial<PracticeCard> = {}): PracticeCard => ({
  code, sector: sector_name.toLowerCase(), sector_name, difficulty: "medium", mystery_line: null, name: null,
  ticker: null, season_label: null, description: null, first_score: null, attempts: 0, ...extra,
});

// A seeded generator, so every shuffle order gets tried.
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

describe("Home's practice tiles (phase-15)", () => {
  it("never shows a locked tile", () => {
    const all = [
      card("a", "Cement", { locked: true, difficulty: "hard" }),
      card("b", "Autos"),
      card("c", "IT services"),
      card("d", "Everyday goods", { locked: true, difficulty: "hard" }),
    ];
    for (let s = 1; s < 200; s++) {
      const picked = pickHomeTiles(all, 3, seeded(s));
      expect(picked.some((c) => c.locked)).toBe(false);
      expect(picked.map((c) => c.code).sort()).toEqual(["b", "c"]);
    }
  });

  it("never shows the same headline twice, and uses different sectors where it can", () => {
    // Live's pool: several quarters per sector, all Mystery (sector = headline).
    const all = ["Autos", "Autos", "Autos", "IT services", "IT services", "Everyday goods", "Everyday goods", "Cement"].map((s, i) =>
      card(`q${i}`, s),
    );
    for (let s = 1; s < 500; s++) {
      const picked = pickHomeTiles(all, 3, seeded(s));
      expect(picked).toHaveLength(3);
      expect(new Set(picked.map(tileHeadline)).size).toBe(3);
      expect(new Set(picked.map((c) => c.sector)).size).toBe(3);
    }
  });

  it("shows fewer tiles rather than a repeated headline", () => {
    const all = [card("a", "Autos"), card("b", "Autos"), card("c", "Cement")];
    for (let s = 1; s < 100; s++) {
      const picked = pickHomeTiles(all, 3, seeded(s));
      expect(picked.map(tileHeadline).sort()).toEqual(["autos", "cement"]);
    }
  });

  it("allows a second tile from one sector only under a different name", () => {
    const all = [card("a", "Autos", { name: "Maruti Suzuki" }), card("b", "Autos", { name: "Escorts Kubota" })];
    expect(pickHomeTiles(all, 3, seeded(7)).map((c) => c.name).sort()).toEqual(["Escorts Kubota", "Maruti Suzuki"]);
  });
});
