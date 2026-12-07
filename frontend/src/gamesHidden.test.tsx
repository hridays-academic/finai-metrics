// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GAMES_ENABLED } from "./lib/features";
import { parseHash } from "./lib/router";
import SiteFooter from "./components/SiteFooter";

afterEach(cleanup);

// 7 Dec (Hriday): quick rounds and the daily challenge are hidden behind
// GAMES_ENABLED, off. App.tsx sends #/play and #/daily to Home; the routes
// themselves (and the code behind them) stay.
describe("the card games are hidden", () => {
  it("is off unless the build turns it on", () => {
    expect(GAMES_ENABLED).toBe(false);
  });

  it("keeps the routes, so the switch can bring them back", () => {
    expect(parseHash("#/play")).toEqual({ name: "play" });
    expect(parseHash("#/daily")).toEqual({ name: "daily" });
  });

  it("drops the daily challenge from the footer", () => {
    const { container } = render(<SiteFooter />);
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).not.toContain("#/daily");
    expect(hrefs).not.toContain("#/play");
    expect(hrefs).toContain("#/boards");
  });
});
