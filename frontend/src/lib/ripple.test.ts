import { describe, expect, it } from "vitest";
import { countryAt, countryCentre, countryName, detectiveWorth, forwardMark, mapGrid, shareText, toScene } from "./ripple";
import { MAP_H, MAP_W } from "../components/ripple/worldGrid";

describe("Ripple's pixel map (phase 18)", () => {
  it("decodes to one value per pixel", () => {
    expect(mapGrid().length).toBe(MAP_W * MAP_H);
  });

  it("puts places in the right country", () => {
    expect(countryAt(...toScene(22, 78))).toBe("356"); // India
    expect(countryAt(...toScene(40, -100))).toBe("840"); // United States
    expect(countryAt(...toScene(-25, 134))).toBe("036"); // Australia
    expect(countryAt(...toScene(30, -40))).toBeNull(); // the Atlantic
    expect(countryName("524")).toBe("Nepal");
  });

  it("finds a centre inside each country, even with far-flung land", () => {
    for (const id of ["250", "528", "756", "352", "404"]) {
      const c = countryCentre(id)!;
      expect(countryAt(c[0], c[1])).toBe(id);
    }
  });
});

describe("Ripple's share text and points", () => {
  it("is the plan's share text, emojis allowed here only", () => {
    expect(shareText(14, 2, [100, 40, 0], 430)).toBe("Stackly Ripple #14\n🔎 found in 2 clues\n🎯🟡⚪   430\nstackslymetrics.com");
    expect(shareText(3, 1, [100, 100, 100], 500)).toContain("found in 1 clue\n");
    expect(forwardMark(100) + forwardMark(1) + forwardMark(0)).toBe("🎯🟡⚪");
  });

  it("shows what the detective half is worth now", () => {
    expect([1, 2, 3, 4, 5].map((c) => detectiveWorth(c, 0))).toEqual([200, 150, 100, 60, 30]);
    expect(detectiveWorth(2, 1)).toBe(100);
    expect(detectiveWorth(5, 1)).toBe(0);
  });
});
