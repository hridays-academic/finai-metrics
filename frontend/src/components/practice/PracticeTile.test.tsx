// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PracticeCard } from "../../lib/types";
import PracticeTile from "./PracticeTile";
import { GuideStrip } from "../league/LeagueHome";

const card: PracticeCard = {
  code: "aaa111", sector: "cement", sector_name: "Cement", difficulty: "easy", mystery_line: null, name: null,
  ticker: null, season_label: null, description: "A cement maker.", first_score: null, attempts: 0,
};

afterEach(cleanup);

describe("Home's 24 Nov tiles (phase-15)", () => {
  it("draws the engraving only when asked (Home), never on the Practice page", () => {
    const home = render(<ul><PracticeTile card={card} engraved /></ul>);
    const material = home.container.querySelector(".sector-tile > .tile-material");
    expect(material?.getAttribute("aria-hidden")).toBe("true");
    expect(material?.querySelector("svg.card3d-guilloche")).toBeTruthy();
    cleanup();
    const practice = render(<ul><PracticeTile card={card} /></ul>);
    expect(practice.container.querySelector(".tile-material")).toBeNull();
  });

  it("keeps the guide box's approved words and the spotlight's target", () => {
    const view = render(<GuideStrip />);
    const box = view.container.querySelector("#guide-entry");
    expect(box?.textContent).toBe(
      "New to forecasting?Ten short pages: what results are, how to forecast them and how you score.Start the guide",
    );
    expect(box?.querySelector("a")?.getAttribute("href")).toBe("#/learn");
  });
});
