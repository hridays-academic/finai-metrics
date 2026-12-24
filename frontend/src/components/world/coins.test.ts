import { describe, expect, it } from "vitest";
import { COIN_R, coinsFor, lieOf, pileSize, POUR, straysFor } from "./coins";

const PERSON = 2.4; // units, about
const DOOR = 3.9; // the shop's

describe("The coin pile (phase 35)", () => {
  it("is as tall as Hriday asked, for each score", () => {
    const h = (s: number) => pileSize(s).h;
    expect(h(50)).toBeLessThan(PERSON * 0.6); // knee-high
    expect(h(100)).toBeGreaterThan(PERSON); // as tall as a person
    expect(h(200)).toBeGreaterThan(DOOR); // taller than the shop door
    expect(h(300)).toBeGreaterThan(8); // the first-floor windows
    expect(h(500)).toBeGreaterThan(15); // a house
    for (let s = 5; s <= 500; s += 5) {
      expect(h(s)).toBeGreaterThan(h(s - 5));
      expect(coinsFor(s)).toBeGreaterThanOrEqual(coinsFor(s - 5));
    }
    expect(coinsFor(0)).toBe(0);
    expect(coinsFor(25)).toBeGreaterThan(4);
    expect(coinsFor(500)).toBeLessThanOrEqual(430); // a few hundred real ones, never more
    expect(straysFor(99)).toBe(0);
  });

  it("is the same for the same score, and no coin goes into the ground", () => {
    for (const s of [25, 100, 300, 500])
      for (let i = 0; i < coinsFor(s); i++) {
        const a = lieOf(i, s);
        const b = lieOf(i, s);
        expect(a.at.toArray()).toEqual(b.at.toArray());
        expect(a.turn.toArray()).toEqual(b.turn.toArray());
        expect(a.at.y).toBeGreaterThan(0.1);
        expect(Math.hypot(a.at.x, a.at.z)).toBeLessThan(pileSize(s).r * 1.27 + COIN_R);
      }
  });

  it("slides outwards as it grows, never jumps", () => {
    for (let i = 0; i < coinsFor(200); i += 7)
      for (let s = 200; s < 300; s += 2) expect(lieOf(i, s).at.distanceTo(lieOf(i, s + 2).at)).toBeLessThan(0.45);
  });

  it("pours longer for a better answer, about three seconds for a 100 and nothing for a 0", () => {
    const s = POUR.map((p) => p.s);
    expect([...s].sort((a, b) => b - a)).toEqual(s);
    expect(s[0]).toBeGreaterThan(2.8);
    expect(s[0]).toBeLessThan(3.4);
    expect(POUR[4].n).toBe(0);
  });
});
