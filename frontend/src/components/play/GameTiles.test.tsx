// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import GameTiles, { GAME_WORDS } from "./GameTiles";

afterEach(cleanup);

describe("Home's games (6 Dec: the games are the front door)", () => {
  it("shows today's daily challenge first, then a quick round, each with Play", () => {
    render(<GameTiles />);
    const links = screen.getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["#/daily", "#/play"]);
    expect(links[0].querySelector(".tile-name")?.textContent).toBe("Daily challenge");
    expect(links[1].querySelector(".tile-name")?.textContent).toBe("Quick round");
    for (const a of links) expect(a.querySelector(".btn")?.textContent).toBe("Play");
  });

  it("keeps the D rules: no streaks, timers, countdowns or nagging", () => {
    const words = Object.values(GAME_WORDS).join(" ");
    expect(words).not.toMatch(/streak|timer|countdown|hurry|left|don't miss|before it|ends in|last chance|\d+\s*(h|m|s)\b|!/i);
  });
});
