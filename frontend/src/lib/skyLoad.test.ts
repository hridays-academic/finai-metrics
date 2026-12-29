import { beforeEach, describe, expect, it } from "vitest";
import { skyLoad } from "./skyLoad";

describe("how far the world has come", () => {
  beforeEach(() => skyLoad.again());

  it("only goes up, and is whole only when the world is here", () => {
    skyLoad.say("models", 0.5);
    const half = skyLoad.get().k;
    skyLoad.say("models", 0.2);
    expect(skyLoad.get().k).toBe(half);
    for (const p of ["code", "day", "models", "programs", "pictures"] as const) skyLoad.say(p, 1);
    expect(skyLoad.get().done).toBe(false);
    skyLoad.done(true);
    expect(skyLoad.get()).toMatchObject({ k: 1, done: true, show: true, open: false });
  });

  it("never opens on a world that isn't here", () => {
    skyLoad.open();
    expect(skyLoad.get().open).toBe(false);
    skyLoad.done();
    skyLoad.open();
    expect(skyLoad.get().open).toBe(true);
    skyLoad.again();
    expect(skyLoad.get()).toMatchObject({ k: 0, done: false, open: false });
  });
});
