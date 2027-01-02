import { afterEach, describe, expect, it, vi } from "vitest";
import { Heroes, heightOf, ownKit } from "./heroes";
import type { Lux } from "./lux";

/** Which files a town asks for (the answers don't matter: nothing is drawn here). */
async function asks(place?: string, types = [0]) {
  const got: string[] = [];
  vi.stubGlobal("fetch", (u: string) => (got.push(String(u)), Promise.reject(new Error("not here"))));
  const h = new Heroes({ renderer: null } as unknown as Lux);
  h.dress(place);
  for (const t of types) await h.load(t);
  return got;
}
afterEach(() => vi.unstubAllGlobals());

describe("your nine buildings", () => {
  it("come from the town's own folder in Blossom town and on the moon, and from the usual one everywhere else", async () => {
    for (const place of ["blossom", "moon"]) {
      const own = await asks(place);
      expect(own.length).toBeGreaterThan(0);
      expect(own.every((u) => u.startsWith(`/models/${place}/`))).toBe(true);
    }
    for (const place of [undefined, "snow", "harbour"]) {
      const usual = await asks(place);
      expect(usual.length).toBeGreaterThan(0);
      expect(usual.some((u) => /blossom|moon/.test(u))).toBe(false);
    }
  });
  it("bring buggies and the moon's own upgrades on the moon only", async () => {
    expect(ownKit("moon")).toBe("moon/");
    for (const place of [undefined, "blossom", "snow"]) expect(ownKit(place)).toBe("");
    // (Nothing of the usual nine, nor the supercars, is fetched there as well.)
    const all = await asks("moon", [0, 1, 2, 3, 4, 5, 6, 7]);
    expect(all.filter((u) => !u.startsWith("/models/moon/"))).toEqual([]);
  });
  it("are as tall there as anywhere", () => expect(heightOf(5)).toBe(53));
});
