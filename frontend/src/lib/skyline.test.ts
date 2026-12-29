import { describe, expect, it } from "vitest";
import { stepsTo } from "./skyline";

describe("how far the next building is", () => {
  it("says so only when the building stayed as it was", () => {
    expect(stepsTo(5, 6)).toBe("2 steps to the Factory");
    expect(stepsTo(5, 7)).toBe("1 step to the Factory");
    expect(stepsTo(4, 5)).toBeNull();
    expect(stepsTo(18, 20)).toBe("2 steps to the Skyline");
    expect(stepsTo(22, 25)).toBeNull();
    expect(stepsTo(0, 0)).toBe("1 step to the Market stall");
  });
});
