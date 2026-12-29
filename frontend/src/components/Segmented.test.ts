import { describe, expect, it } from "vitest";
import { columnsFor } from "./Segmented";

describe("the switch", () => {
  it("is one row when everything fits", () => {
    expect(columnsFor(4, 60, 400)).toBe(4);
    expect(columnsFor(3, 64, 200)).toBe(3);
  });
  it("splits evenly, never leaving a half-empty row", () => {
    expect(columnsFor(4, 141, 330)).toBe(2);
    expect(columnsFor(3, 141, 330)).toBe(1);
    expect(columnsFor(5, 100, 330)).toBe(1);
    expect(columnsFor(6, 100, 330)).toBe(3);
  });
});
