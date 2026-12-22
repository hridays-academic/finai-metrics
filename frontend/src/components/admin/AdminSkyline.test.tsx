// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const approve = vi.fn().mockResolvedValue(undefined);
vi.mock("../../lib/api", async (orig) => ({
  ...(await orig<typeof import("../../lib/api")>()),
  adminSkylineDays: vi.fn().mockResolvedValue({
    start: null, today: "2026-12-22",
    days: [{ n: 1, number: null, date: null, locked: false, origin: "India", company: "Nirma", approved: false, scene: "1969, western India." }],
  }),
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
});
