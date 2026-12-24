import { describe, expect, it } from "vitest";
import { asWritten } from "./properNames";

describe("how an answer is written", () => {
  it("starts with a capital and gives names theirs", () => {
    expect(asWritten("a haircut on saturday")).toBe("A haircut on Saturday");
    expect(asWritten("tv on")).toBe("TV on");
    expect(asWritten("glass from venice")).toBe("Glass from Venice");
    expect(asWritten("iphones")).toBe("iPhones");
    expect(asWritten("the plug doesn't fit")).toBe("The plug doesn't fit");
    expect(asWritten("")).toBe("");
  });
});
