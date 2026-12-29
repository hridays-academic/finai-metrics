import { Quaternion, Vector3 } from "three";
import { afterEach, describe, expect, it } from "vitest";
import { FLIGHT, flightLength, setFlightSpeed } from "../../lib/rise";
import { Flight, ROLL, type Site } from "./flight";

const SITES: Site[] = [
  { radius: 11, height: 8, az: 0.47, park: new Vector3(-13, 0.02, 11), clouds: 74 },
  { radius: 44, height: 97, az: 0.47, park: new Vector3(-36, 0.02, 40), clouds: 135 },
];
afterEach(() => setFlightSpeed(1));

describe("the flight", () => {
  it("takes the time each result should (phase 32; the coins come after the building since phase 35)", () => {
    expect([0, 1, 2, 3, 4].map((t) => Math.round(flightLength(t) * 10) / 10)).toEqual([14.4, 13.2, 7.9, 5.4, 2]);
    setFlightSpeed(1.25);
    expect(flightLength(1)).toBeCloseTo(10.56);
  });

  for (const site of SITES)
    for (const tier of [0, 1, 2, 3])
      it(`is one calm glide: tier ${tier}, a building ${site.height} tall`, () => {
        const f = new Flight(tier, 1, site);
        const away = FLIGHT[tier].out + FLIGHT[tier].top + FLIGHT[tier].back;
        const p = new Vector3();
        const q = new Quaternion();
        const was = new Vector3();
        const turned = new Quaternion();
        const n = Math.round(away * 60);
        let speed = 0;
        let most = 0;
        let jolt = 0;
        for (let i = 0; i <= n * ROLL; i++) {
          const t = i / n;
          f.plane(t, p, q);
          const unseen = tier === 0 && i > 0 && (i - 1) / n < f.swapAt && t >= f.swapAt; // above the clouds
          if (i && !unseen) {
            const v = p.distanceTo(was) * 60;
            jolt = Math.max(jolt, Math.abs(v - speed) * 60);
            most = Math.max(most, v);
            speed = v;
            expect(q.angleTo(turned)).toBeLessThan(0.22);
          }
          was.copy(p);
          turned.copy(q);
        }
        // It ends where it began, standing still, and never speeds up suddenly.
        const park = site.park.clone().applyAxisAngle(new Vector3(0, 1, 0), site.az);
        expect(p.distanceTo(park)).toBeLessThan(0.1);
        expect(speed).toBeLessThan(1);
        expect(jolt).toBeLessThan(most * 3.2);
        // A better answer goes further, not much faster.
        expect(most).toBeLessThan(site.height > 50 ? 330 : 190);
      });

  it("an 85 is calm, and still shorter than a 100 (phase 43)", () => {
    const time = (t: number) => FLIGHT[t].out + FLIGHT[t].top + FLIGHT[t].back + FLIGHT[t].home;
    expect(time(1)).toBeGreaterThan(9.5);
    expect(time(1)).toBeLessThan(time(0));
  });
  it("goes further for a better answer", () => {
    const long = [0, 1, 2, 3].map((t) => new Flight(t, 1, SITES[0]).long);
    expect([...long].sort((a, b) => b - a)).toEqual(long);
  });
});
