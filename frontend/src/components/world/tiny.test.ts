import { Group, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Plane } from "./plane";
import { Circuit, EDGE } from "./tiny";

const plane = () => ({ root: new Group(), pad: { visible: true }, throttle: 0 }) as unknown as Plane;

describe("the plane on Home's block", () => {
  for (const [name, at] of [["a computer", new Vector3(-12, 0.02, 5.8)], ["a phone", new Vector3(-7, 0.02, 6.6)]] as const)
    it(`goes round once and lands where it stood on ${name}, clear of the shed and the tree`, () => {
      const c = new Circuit();
      const p = plane();
      c.home.copy(at);
      p.root.position.copy(at);
      let high = 0;
      let last = at.clone();
      let far = 0;
      let turns = 0;
      for (let i = 0; i < 60 * 25; i++) {
        const was = c.flying;
        c.tick(p, 1 / 60);
        if (was && !c.flying) turns++;
        const q = p.root.position;
        far = Math.max(far, q.distanceTo(last));
        last = q.clone();
        high = Math.max(high, q.y);
        expect(q.y).toBeGreaterThan(0);
        // The shed (7.8 high) and the tree (up to 9 high, 3 wide).
        if (q.y < 8.8) expect(q.x > -7.6 && q.x < 8.1 && q.z > -7 && q.z < 3.4).toBe(false);
        if (q.y < 9) expect(Math.hypot(q.x - 9.6, q.z + 3.2)).toBeGreaterThan(3.4);
        // It only touches down on the block.
        if (q.y < 0.1) expect(q.x > EDGE[0] && q.x < EDGE[2] && q.z < EDGE[3]).toBe(true);
      }
      expect(turns).toBe(1);
      expect(high).toBeGreaterThan(8);
      expect(far).toBeLessThan(0.45); // never a jump
      expect(p.root.position.distanceTo(at)).toBeLessThan(0.05);
    });

  it("lands, and doesn't go again, once Play is pressed", () => {
    const c = new Circuit();
    const p = plane();
    for (let i = 0; i < 60 * 8; i++) c.tick(p, 1 / 60);
    expect(c.flying).toBe(true);
    c.last = true;
    for (let i = 0; i < 60 * 40; i++) c.tick(p, 1 / 60);
    expect(c.flying).toBe(false);
    expect(p.root.position.y).toBeLessThan(0.05);
  });
});
