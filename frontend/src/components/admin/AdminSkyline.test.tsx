// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const place = vi.fn().mockResolvedValue(undefined);
const approve = vi.fn().mockResolvedValue(undefined);
vi.mock("../../lib/api", async (orig) => ({
  ...(await orig<typeof import("../../lib/api")>()),
  adminSkylineDays: vi.fn().mockResolvedValue({
    start: null, today: "2026-12-22",
    days: [{ n: 1, number: null, date: null, locked: false, origin: "India", company: "Nirma", approved: false, scene: "1969, western India.", place: "harbour", place_changed: true }],
    places: [{ id: "village", name: "the green village" }, { id: "harbour", name: "the fishing harbour" }],
  }),
  adminSkylineReview: vi.fn().mockResolvedValue({
    too_low: [{ n: 5, t: 1, question: "Name something you'd buy if you got rich.", typed: "a glass lift", times: 2, kind: null, points: 50 }],
    unknown: [{ n: 5, t: 1, question: "Name something you'd buy if you got rich.", typed: "a zorb", times: 3, kind: null, points: null }], looked_up: [],
  }),
  adminSetSkylinePlace: (...a: unknown[]) => place(...a),
  adminSetSkylineApproved: (...a: unknown[]) => approve(...a),
}));

import AdminSkyline from "./AdminSkyline";

describe("Admin > Skyline (phase 22)", () => {
  it("lists each day and approves it", async () => {
    render(<AdminSkyline />);
    expect(await screen.findByText(/Nirma \(India\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Approve day 1" }));
    expect(approve).toHaveBeenCalledWith(1, true);
  });

  it("says where a day happens, and changes it (phase 36)", async () => {
    render(<AdminSkyline />);
    const pick = (await screen.findAllByLabelText(/Where it happens/))[0] as HTMLSelectElement;
    expect(pick.value).toBe("harbour");
    fireEvent.change(pick, { target: { value: "village" } });
    expect(place).toHaveBeenCalledWith(1, "village");
  });

  it("lists the answers nobody knew, and how often (phase 38)", async () => {
    render(<AdminSkyline />);
    const box = (await screen.findAllByText("Answers to check"))[0].closest("details")!;
    box.open = true;
    fireEvent(box, new Event("toggle"));
    expect(await screen.findByText("a zorb")).toBeTruthy();
    expect(screen.getByText(/\(3 times\)/)).toBeTruthy();
    expect(screen.getByText("a glass lift")).toBeTruthy(); // "Too low?" (phase 41)
    expect(screen.getByText(/\(50, 2 times\)/)).toBeTruthy();
    // Phase 42: the same rows as a file, for the script that adds them to the lists.
    const made = vi.fn((_: Blob) => "blob:x");
    Object.assign(URL, { createObjectURL: made, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: "Save as a file" }));
    expect(click).toHaveBeenCalledOnce();
    expect(made.mock.calls[0][0].size).toBeGreaterThan(100);
  });
});
