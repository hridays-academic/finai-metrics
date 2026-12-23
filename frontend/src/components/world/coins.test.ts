import { describe, expect, it } from "vitest";
import { COINS_FOR_TIER, slots } from "./coins";

describe("The coin pile (phase 26)", () => {
  it("adds fixed coins per result, most for a 100 and none for a 0", () => {
    expect([...COINS_FOR_TIER]).toEqual([160, 90, 12, 1, 0]);
  });

  it("fills a heap that only grows, the same way every time", () => {
    const a = slots();
    const b = slots();
    expect(a.length).toBe(COINS_FOR_TIER[0] * 5);
    expect(a.map((s) => s.pos.toArray())).toEqual(b.map((s) => s.pos.toArray()));
    // Nested cones: the pile's reach never shrinks as coins are added.
    let reach = 0;
    for (const s of a) {
      const r = s.pos.y + Math.hypot(s.pos.x, s.pos.z) * (8.4 / 6.2);
      expect(r + 1e-9).toBeGreaterThanOrEqual(reach);
      reach = r;
    }
  });
});
