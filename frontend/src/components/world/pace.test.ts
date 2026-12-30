import { describe, expect, it } from "vitest";
import { isWeak, Pace, steps } from "./pace";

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
    run(p, () => 90, 2);
    run(p, () => 16.7, 5);
    expect(p.at).toBe(0);
  });
  it("gives moving pictures fewer pixels within a few seconds when that helps, and takes them back as soon as there is time", () => {
    const p = new Pace(steps(mac));
    run(p, () => 16.7, 5);
    run(p, (q) => (q.at < 1 ? 20 : 16.7), 6);
    expect(p.at).toBe(1);
    expect(p.step.quality).toBe("high");
    run(p, () => 16.7, 20);
    expect(p.at).toBe(0);
  });
  it("doesn't take low power mode for a slow computer: every pixel stays", () => {
    const p = new Pace(steps(mac));
    run(p, () => 33.3, 200);
    expect(p.at).toBe(0);
  });
  it("a long stop in an otherwise steady second isn't a slow spell", () => {
    const p = new Pace(steps(mac));
    let t = 0;
    for (let i = 0; i < 400; i++) p.drew((t += i % 25 === 7 ? 180 : 16.7));
    expect(p.at).toBe(0);
  });
  it("a computer that can't keep up even while the camera rests gets another quality, not fewer pixels; a strong one never does", () => {
    const go = (p: Pace) => { let t = 0; for (let i = 0; i < 600; i++) p.rested((t += 40)); return p.step.quality; };
    expect(go(new Pace(steps({ ...mac, strong: false })))).toBe("medium");
    expect(go(new Pace(steps(mac)))).toBe("high");
  });

  it("gives only weak phones the lighter world: never a computer, an iPhone or a strong phone", () => {
    const phone = { small: true, touch: true, memory: 8, chip: "ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)" };
    expect(isWeak(phone)).toBe(false);
    expect(isWeak({ ...phone, chip: "ANGLE (Qualcomm, Adreno (TM) 610, OpenGL ES 3.2)" })).toBe(true);
    expect(isWeak({ ...phone, chip: "ANGLE (ARM, Mali-G52 MC2, OpenGL ES 3.2)" })).toBe(true);
    expect(isWeak({ ...phone, chip: "ANGLE (ARM, Mali-G715, OpenGL ES 3.2)" })).toBe(false);
    expect(isWeak({ ...phone, memory: 4 })).toBe(true);
    expect(isWeak({ ...phone, saves: true })).toBe(true);
    expect(isWeak({ small: true, touch: true, chip: "Apple GPU" })).toBe(false);
    expect(isWeak({ small: false, touch: false, memory: 2, chip: "Intel HD Graphics 520" })).toBe(false);
    expect(isWeak({ small: true, touch: false, memory: 4, chip: "Intel UHD 620" })).toBe(false);
    expect(steps({ small: true, dpr: 2.6, strong: false, bare: false, light: true })[0]).toEqual({ quality: "medium", density: 1.5 });
  });
});
