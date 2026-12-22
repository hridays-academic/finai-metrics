// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { clockHour, clockText, modeAt, setClockOverride, setTurnLive, skyAt, turnLive } from "./skyClock";

describe("the live sky's clock (phase 26)", () => {
  afterEach(() => {
    setClockOverride(null);
    setTurnLive(false);
  });

  it("is day from 7 to 6, night from 7 to 6, and turns in between", () => {
    expect(skyAt(12).p).toBe(0);
    expect(skyAt(7).p).toBe(0);
    expect(skyAt(17.99).p).toBe(0);
    expect(skyAt(19).p).toBe(1);
    expect(skyAt(23.5).p).toBe(1);
    expect(skyAt(3).p).toBe(1);
    expect(skyAt(18.5).p).toBeCloseTo(0.5, 5);
    expect(skyAt(6.5).p).toBeCloseTo(0.5, 5);
    expect(skyAt(18.25).path).toBe("toNight");
    expect(skyAt(6.25).path).toBe("toDay");
    // Always between 0 and 1, and never jumps more than a little in a minute.
    for (let m = 0; m < 24 * 60; m++) {
      const a = skyAt(m / 60).p;
      const b = skyAt((m + 1) / 60).p;
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(1);
      if (m !== 24 * 60 - 1) expect(Math.abs(a - b)).toBeLessThan(0.03);
    }
  });

  it("switches the panels once, half way through the sunrise and the sunset", () => {
    expect(modeAt(18.4)).toBe("light");
    expect(modeAt(18.6)).toBe("dark");
    expect(modeAt(6.4)).toBe("dark");
    expect(modeAt(6.6)).toBe("light");
    let switches = 0;
    for (let m = 0; m < 24 * 60; m++) if (modeAt(m / 60) !== modeAt((m + 1) / 60)) switches++;
    expect(switches).toBe(2);
  });

  it("shows the time as 24-hour digits, and a pretend hour only when set", () => {
    expect(clockText(18.75)).toBe("18:45");
    expect(clockText(6.25)).toBe("06:15");
    setClockOverride(21);
    expect(clockHour()).toBe(21);
    setClockOverride(null);
    expect(clockHour(new Date(2026, 0, 1, 9, 30))).toBeCloseTo(9.5, 5);
  });

  it("marks a running turn on the page and clears it", () => {
    setTurnLive(true);
    expect(turnLive()).toBe(true);
    setTurnLive(false);
    expect(turnLive()).toBe(false);
  });
});
