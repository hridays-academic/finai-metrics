import { describe, expect, it } from "vitest";
import { parseHash } from "./router";
import { pagesDrawn, showsPractice } from "./routeViews";

describe("one page per route (A6, 7 Dec audit)", () => {
  it("draws only the daily on #/daily and only the round on #/play", () => {
    for (const view of ["home", "practice", "search"]) {
      expect(showsPractice(parseHash("#/daily"), view)).toBe(false);
      expect(showsPractice(parseHash("#/play"), view)).toBe(false);
      expect(pagesDrawn(parseHash("#/daily"), view)).toBe(1);
    }
  });

  it("draws exactly one page for every address", () => {
    for (const hash of ["#/", "#/practice", "#/practice/abc123", "#/research", "#/boards", "#/me", "#/learn", "#/results/7", "#/event/7", "#/nope"]) {
      expect(pagesDrawn(parseHash(hash), "home")).toBe(1);
    }
  });
});
