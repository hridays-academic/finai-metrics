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
});
