import { describe, expect, it } from "vitest";
import { Pace, steps } from "./pace";

const mac = { small: false, dpr: 2, strong: true, bare: false };
const run = (p: Pace, ms: (s: Pace) => number, looks: number) => { for (let i = 0; i < looks; i++) p.look(ms(p)); };

describe("how finely the world is drawn", () => {
  it("keeps a strong computer on High whatever happens", () => {
    expect(steps(mac).every((s) => s.quality === "high")).toBe(true);
    const p = new Pace(steps(mac));
    run(p, () => 60, 500);
    expect(p.step.quality).toBe("high");
  });
  it("draws at twice the page's pixels on a phone, and never under 1.5 on High", () => {
    const phone = steps({ small: true, dpr: 3, strong: false, bare: false });
    expect(phone[0]).toEqual({ quality: "high", density: 2 });
    expect(Math.min(...phone.filter((s) => s.quality === "high").map((s) => s.density))).toBe(1.5);
  });
  it("takes a step back when it didn't help: a screen held to 30 a second stays sharp", () => {
    const p = new Pace(steps({ ...mac, strong: false }));
    run(p, () => 33.3, 400);
    expect(p.at).toBe(0);
    expect(Math.round(p.own)).toBe(33);
  });
  it("goes down while it helps and climbs back when the slow spell ends", () => {
    const p = new Pace(steps({ ...mac, strong: false }));
    run(p, (q) => [40, 33, 26, 17][Math.min(3, q.at)], 60);
    expect(p.at).toBeGreaterThan(0);
    run(p, () => 16.7, 600);
    expect(p.at).toBe(0);
  });
  it("one slow moment changes nothing", () => {
    const p = new Pace(steps(mac));
    run(p, () => 16.7, 5);
    run(p, () => 90, 4);
    run(p, () => 16.7, 5);
    expect(p.at).toBe(0);
  });
});
