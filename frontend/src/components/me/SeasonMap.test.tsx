// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SeasonMap } from "../../lib/api";
import { mapPoints, SeasonMapView } from "./SeasonMap";

afterEach(cleanup);

const base: SeasonMap = {
  term_start: "2026-10-01", term_end: "2027-04-01", steps: 23, total: 60, today_steps: 2, today_cap: 5,
  landmarks: [{ company: "Maruti Suzuki", results_date: "2027-01-30", step: 40 }], sample: false,
};

describe("phase 16: the season map", () => {
  it("winds one row each way, 60 steps after the start", () => {
    const pts = mapPoints(60, 20, 40, 56, 22);
    expect(pts).toHaveLength(61);
    expect(pts[20]).toEqual({ x: 22 + 20 * 40, y: 22 }); // end of row 1, on the right
    expect(pts[21]).toEqual({ x: 22 + 20 * 40, y: 22 + 56 }); // row 2 starts under it
    expect(pts[40].x).toBe(22 + 40); // row 2 ends on the left
  });

  it("says where you are, that days off never move you back, and has no countdown", () => {
    const view = render(<SeasonMapView m={base} />);
    expect(view.container.textContent).toContain("23 of 60.");
    expect(view.container.textContent).toContain("Days off never move you back.");
    expect(view.container.textContent).toContain("Maruti Suzuki");
    expect(view.container.textContent).not.toMatch(/left today|hours|streak|remaining/i);
  });

  it("is complete at 60 and a still sample when nothing is saved", () => {
    const done = render(<SeasonMapView m={{ ...base, steps: 60 }} />);
    expect(done.container.textContent).toContain("The map is complete for this term.");
    cleanup();
    const sample = render(<SeasonMapView m={{ ...base, steps: 0, sample: true }} />);
    expect(sample.container.querySelector(".season-map.is-sample")).toBeTruthy();
  });
});
