import { describe, expect, it } from "vitest";
import { diveDepth, diveLine, rareCatchLine, shareParts, shareText } from "./dailyGame";

describe("phase 16: the daily's dive, share text and rare catch", () => {
  it("draws the score as a depth on a fixed shaft with an end", () => {
    expect(diveDepth(0)).toBe(0);
    expect(diveDepth(-20)).toBe(0);
    expect(diveDepth(640)).toBeCloseTo(0.64);
    expect(diveDepth(1840)).toBe(1); // combos can pass 1,000; the shaft ends there
    expect(diveLine(639.6)).toBe("You reached 640 of 1,000.");
  });

  it("shares nothing that spoils the day or identifies anyone", () => {
    const text = shareText("2026-12-02", [true, true, false, true, true, true, true, false, true, true]);
    expect(text).toBe("Stackly daily 2 Dec  ■■□■■■■□■■  8 of 10");
    expect(text).not.toMatch(/http|@|%/);
  });

  it("words the rare catch as a share, never a count", () => {
    expect(rareCatchLine(70, true)).toBe("Your range was narrower than 70% of today's ranges that caught it.");
    expect(rareCatchLine(55, false)).toBe("Your range was narrower than 55% of the ranges that caught it.");
  });

  it("splits the share line into three whole phrases", () => {
    const hits = [true, false, true, true, true, false, true, true, false];
    const parts = shareParts("2026-12-05", hits);
    expect(parts[2]).toBe("6 of 9");
    expect(parts.join("  ")).toBe(shareText("2026-12-05", hits));
  });
});
