import { Group, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Plane } from "./plane";
import { ISLES, LANES, spotAt, type View } from "./isles";
import { Circuit, EDGE, MIDDLE } from "./tiny";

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

  // The long way, out between the islands, while the block turns, or is turned by hand.
  for (const [w, h, dist, spin] of [[1440, 900, 75, 0.075], [390, 844, 114, 0.075], [1440, 900, 75, -0.5], [1440, 900, 75, 0.6], [390, 844, 114, 0.6]] as const)
    it(`flies between the islands and back at ${w} wide, the block turning at ${spin}`, () => {
      const camera = new PerspectiveCamera(h > w ? 40 : 32, w / h, 1, 2000);
      const box = h > w ? { left: 0, top: 64, width: w, height: 440 } : { left: w * 0.38, top: 64, width: w * 0.6, height: h - 72 };
      const view: View = { camera, box, w, h, dist, az: 0 };
      let yaw = 0.1 - spin * 3.5;
      const look = () => {
        camera.position.set(MIDDLE.x + Math.sin(yaw) * Math.cos(0.26) * dist, 1.4 + Math.sin(0.26) * dist, MIDDLE.z + Math.cos(yaw) * Math.cos(0.26) * dist);
        camera.lookAt(MIDDLE.x, 1.4, MIDDLE.z);
        camera.setViewOffset(w, h, w / 2 - box.left - box.width / 2, h / 2 - box.top - box.height / 2, w, h);
        camera.updateMatrixWorld();
      };
      look();
      const c = new Circuit();
      c.lanes = () => ({ at: (h > w ? LANES.tall : LANES.wide).map((l) => spotAt(l, view, new Vector3())), turned: yaw });
      const p = plane();
      let last: Vector3 | null = null;
      let turns = 0;
      let furthest = 0;
      for (let i = 0; i < 60 * 32 && !turns; i++) {
        yaw += spin / 60;
        look();
        const was = c.out;
        c.tick(p, 1 / 60);
        if (was && !c.flying) turns++;
        if (!c.out) continue;
        const q = p.root.position;
        if (last) expect(q.distanceTo(last)).toBeLessThan(spin > 1 ? 4 : 1.6); // never a jump
        last = q.clone();
        furthest = Math.max(furthest, q.distanceTo(new Vector3(MIDDLE.x, 0, MIDDLE.z)));
        if (q.y < 8.8) expect(q.x > -7.6 && q.x < 8.1 && q.z > -7 && q.z < 3.4).toBe(false);
        if (q.y < 9) expect(Math.hypot(q.x - 9.6, q.z + 3.2)).toBeGreaterThan(3.4);
        if (spin === 0.075)
          for (const o of ISLES) {
            const at = spotAt(h > w ? o.tall : o.wide, view, new Vector3());
            const side = Math.hypot(q.x - at.x, q.z - at.z);
            if (q.y > at.y - 8 && q.y < at.y + 14) expect(side, `${o.name} at ${i}`).toBeGreaterThan(7); // (5.4 of land, and half a wing)
          }
      }
      expect(turns).toBe(1);
      expect(furthest).toBeGreaterThan(dist * 0.7);
      expect(p.root.position.distanceTo(c.home)).toBeLessThan(0.05);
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
