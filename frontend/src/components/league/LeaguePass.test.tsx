// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LeaguePass } from "../../lib/api";
import { showsPassPrize } from "../../hooks/useLeaguePass";
import { PassChip, PassMoment, PassSteps } from "./LeaguePass";

afterEach(cleanup);

const pass: LeaguePass = {
  has_pass: false, level: 1, xp: 20, pass_level: 2, from_class: false, moment: false, saving: true,
  steps: [{ key: "guide_finished", done: true, xp: 20 }, { key: "first_practice", done: false, xp: 20 }],
};

describe("phase 16: the League pass", () => {
  it("shows the pass as a prize to anyone without it, and nothing while loading", () => {
    expect(showsPassPrize(false, null, true)).toBe(true);
    expect(showsPassPrize(true, null, true)).toBe(false);
    expect(showsPassPrize(true, pass, true)).toBe(true);
    expect(showsPassPrize(true, { ...pass, has_pass: true }, true)).toBe(false);
    // 7 Dec: the live league is open to everyone while the server's switch is off.
    expect(showsPassPrize(false, null, false)).toBe(false);
    expect(showsPassPrize(true, pass, false)).toBe(false);
    const chip = render(<PassChip />);
    expect(chip.container.textContent).toBe("League pass at Level 2");
  });

  it("lists the two steps and sends you to the next one", () => {
    const view = render(<PassSteps pass={pass} />);
    const items = [...view.container.querySelectorAll(".pass-step-list li")];
    expect(items.map((li) => li.classList.contains("is-done"))).toEqual([true, false]);
    expect(view.container.textContent).toContain("+20 XP");
    expect(view.container.querySelector("a.btn")?.getAttribute("href")).toBe("#/practice");
  });

  it("the unlock moment closes on Continue and on Escape", () => {
    const onClose = vi.fn();
    const view = render(<PassMoment pass={{ ...pass, has_pass: true, level: 2, moment: true }} handle="Riya_07" onClose={onClose} />);
    fireEvent.click(view.getByText("Continue"));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(document.body.textContent).toContain("Riya_07");
  });

  it("the unlock moment names the League pass once", () => {
    render(<PassMoment pass={{ ...pass, has_pass: true, level: 2, moment: true }} handle={null} onClose={() => {}} />);
    const dialog = document.querySelector(".pass-moment")!;
    expect(dialog.textContent!.split("League pass").length - 1).toBe(1);
  });
});
