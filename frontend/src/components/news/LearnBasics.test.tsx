// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { NewsItem } from "../../lib/types";
import LearnBasics, { VARSITY, VIDEOS, Video } from "./LearnBasics";
import { splitByDay } from "./ResearchLanding";

afterEach(cleanup);

describe("Learn the basics (RW8, T8, X1)", () => {
  it("links the approved Varsity chapters; the videos are hidden (A16, 7 Dec)", () => {
    const { container } = render(<LearnBasics />);
    expect(VARSITY.flatMap((v) => v.links).every((l) => l.url.startsWith("https://zerodha.com/varsity/chapter/"))).toBe(true);
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Play:/ })).toBeNull();
  });

  it("a video, when shown, loads only on click, from youtube-nocookie", () => {
    const { container } = render(<Video {...VIDEOS[0]} />);
    expect(container.querySelector("iframe")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Play:/ }));
    expect(container.querySelector("iframe")!.getAttribute("src")).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/8rUc0MaMzik/);
  });
});

describe("News by day (N7)", () => {
  it("puts today's headlines (India time) first and the rest under This week", () => {
    const item = (published_at: string) => ({ published_at, title: published_at }) as NewsItem;
    const now = new Date("2026-11-25T10:00:00+05:30");
    const { today, week } = splitByDay([item("2026-11-25T01:00:00+05:30"), item("2026-11-24T23:30:00+05:30")], now);
    expect(today.map((i) => i.title)).toEqual(["2026-11-25T01:00:00+05:30"]);
    expect(week).toHaveLength(1);
  });
});
