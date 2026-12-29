import { afterEach, describe, expect, it, vi } from "vitest";
import { Heroes, heightOf } from "./heroes";
import type { Lux } from "./lux";

/** Which files a town asks for (the answers don't matter: nothing is drawn here). */
async function asks(place?: string) {
  const got: string[] = [];
  vi.stubGlobal("fetch", (u: string) => (got.push(String(u)), Promise.reject(new Error("not here"))));
  const h = new Heroes({ renderer: null } as unknown as Lux);
  h.dress(place);
  await h.load(0);
  return got;
}
afterEach(() => vi.unstubAllGlobals());

describe("your nine buildings", () => {
  it("come from Blossom town's own folder there, and from the usual one everywhere else", async () => {
    const own = await asks("blossom");
    expect(own.length).toBeGreaterThan(0);
    expect(own.every((u) => u.startsWith("/models/blossom/"))).toBe(true);
    for (const place of [undefined, "snow", "moon"]) {
      const usual = await asks(place);
      expect(usual.length).toBeGreaterThan(0);
      expect(usual.some((u) => u.includes("blossom"))).toBe(false);
    }
  });
  it("are as tall there as anywhere", () => expect(heightOf(5)).toBe(53));
});
