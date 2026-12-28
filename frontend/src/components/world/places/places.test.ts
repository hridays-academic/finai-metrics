import { Matrix4, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { ROAD, townPlan } from "../plan";
import { size } from "../plan.test";
import { loadPlace, PLACES } from "./place";

// Phase 36: every place, at every size its town grows to.
const files = import.meta.glob<string>(["../../../../public/models/things.json", "../../../../public/models/places/*.json"], { query: "?raw", import: "default", eager: true });
const json = (n: string) => JSON.parse(files[`../../../../public/models/${n}.json`]);
const things = Object.keys(json("things"));
const GREEN = ["round", "birch", "pine", "blossom", "bush", "hedge"];

describe.each(PLACES)("%s", (id) => {
  it("has its models, and every size of its town is made of things that exist", async () => {
    const place = (await loadPlace(id))!;
    const own = Object.keys(json(`places/${id}`));
    const known = new Set([...own, ...things, ...GREEN]);
    expect((place.movers ?? []).filter((m) => !own.includes(m))).toEqual([]);
    if (place.folk) expect(json(`places/${id}-folk`).looks.map((l: [string]) => l[0]).sort()).toEqual([...place.folk.own].sort());
    for (let t = 0; t < 9; t++)
      for (const lean of [false, true]) {
        const p = townPlan(size(t, lean), place.plan);
        const all = [...p.build, ...p.green, ...p.things, ...p.spare];
        expect([...new Set(all.map((x) => x.kind))].filter((k) => !known.has(k)), `size ${t}`).toEqual([]);
        expect(all.filter((x) => ![x.x, x.z, x.y ?? 0, x.s ?? 1, x.ry ?? 0].every(Number.isFinite))).toEqual([]);
        expect(p.movers.length).toBeLessThanOrEqual(96);
        // (What each group of copies can hold: land.ts.)
        const stirs = place.stirs ?? [];
        const mine = all.filter((x) => own.includes(x.kind));
        expect(mine.filter((x) => !stirs.includes(x.kind)).length, `size ${t}`).toBeLessThanOrEqual(2000);
        expect(mine.filter((x) => stirs.includes(x.kind)).length, `size ${t}`).toBeLessThanOrEqual(900);
        expect([...p.things, ...p.spare].filter((x) => !own.includes(x.kind)).length, `size ${t}`).toBeLessThanOrEqual(700);
        expect(p.green.filter((x) => !own.includes(x.kind)).length, `size ${t}`).toBeLessThanOrEqual(1700);
        expect(p.build.length).toBeGreaterThan(3);
      }
  });

  it("keeps your plot and the road clear", async () => {
    const place = (await loadPlace(id))!;
    for (let t = 0; t < 9; t++) {
      const p = townPlan(size(t), place.plan);
      const [x0, z0, x1, z1] = p.plot;
      expect(p.build.filter((b) => b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1).map((b) => b.kind), `size ${t}`).toEqual([]);
      // (A string of lamps hangs over the road, from a post on each side.)
      expect([...p.build, ...p.green, ...p.things].filter((g) => g.kind !== "garland" && g.z > p.road[0] && g.z < p.road[0] + ROAD).map((g) => g.kind), `size ${t}`).toEqual([]);
    }
  });

  it("never stands two trees, or a tree and a flower bed, in one spot", async () => {
    const place = (await loadPlace(id))!;
    const TREE = /^(round|birch|pine|blossom|fir|firlow|flametree|palm)$/;
    for (let t = 5; t < 9; t++) {
      const p = townPlan(size(t), place.plan);
      const stand = [...p.green, ...p.things].filter((g) => TREE.test(g.kind) || g.kind === "bed" || g.kind === "topiary");
      const both = stand.filter((a, i) => TREE.test(a.kind) && stand.some((b, k) => k !== i && Math.hypot(a.x - b.x, a.z - b.z) < 0.9));
      expect(both.map((a) => `${a.kind} ${a.x.toFixed(1)},${a.z.toFixed(1)}`), `size ${t}`).toEqual([]);
    }
  });

  it("stands nothing in its water but what floats or has legs", async () => {
    const place = (await loadPlace(id))!;
    for (let t = 0; t < 9; t++) {
      const p = townPlan(size(t), place.plan);
      const wet = (x: { x: number; z: number }) => p.pools.some(([x0, z0, x1, z1]) => x.x > x0 + 0.5 && x.x < x1 - 0.5 && x.z > z0 + 0.5 && x.z < z1 - 0.5);
      // (A pier is stone laid over the water.)
      const pier = (x: { x: number; z: number }) => p.ground.some((g) => g.tone === "square" && x.x > g.x0 && x.x < g.x1 && x.z > g.z0 && x.z < g.z1);
      expect([...p.build, ...p.green, ...p.things].filter((x) => !["jetty", "reeds", "stiltHuts"].includes(x.kind) && x.kind !== "lighthouse" && (x.y ?? 0) < 1 && wet(x) && !pier(x) && x.kind !== "crates").map((x) => x.kind), `size ${t}`).toEqual([]);
    }
  });

  it("moves without jumps", async () => {
    const place = (await loadPlace(id))!;
    const m = new Matrix4();
    const [a, b] = [new Vector3(), new Vector3()];
    for (const t of [0, 5, 8])
      for (const q of townPlan(size(t), place.plan).movers)
        for (let s = 0; s < 240; s += 7.3) {
          q.at(s, m.identity());
          a.setFromMatrixPosition(m);
          q.at(s + 1 / 60, m.identity());
          expect(a.distanceTo(b.setFromMatrixPosition(m)), `${q.kind} at ${s}`).toBeLessThan(0.7);
        }
  });
});

it("nobody in the sky town walks past the edge of the island", async () => {
  const { isle } = await import("./skies");
  const place = (await loadPlace("skies"))!;
  for (let t = 0; t < 9; t++) {
    const p = townPlan(size(t), place.plan);
    expect(p.walks.length, `size ${t}`).toBeGreaterThan(1);
    for (const w of p.walks) for (const [x, , z] of w.path) expect(isle(size(t)).inside(x, z), `size ${t}: ${x.toFixed(0)}, ${z.toFixed(0)}`).toBeGreaterThan(2.4);
  }
});
