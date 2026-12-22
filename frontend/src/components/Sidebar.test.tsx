// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { UserPublic } from "../lib/types";

vi.mock("../lib/api", () => {
  class ApiError extends Error {}
  const never = () => new Promise(() => {});
  return {
    ApiError,
    adminListEvents: vi.fn(never), fetchLeagueConfig: vi.fn(never), adminFindUsers: vi.fn(never),
    adminListWorldEvents: vi.fn(never), adminAudit: vi.fn(never), adminJobs: vi.fn(never),
    fetchAdminVisits: vi.fn(never),
  };
});

import * as api from "../lib/api";
import AdminPage from "./AdminPage";
import Sidebar from "./Sidebar";

const user = (is_admin: boolean): UserPublic => ({
  id: 1, email: "a@example.com", name: "A", created_at: "2026-09-01T00:00:00Z", has_password: true, handle: "a",
  age_band: "18_plus", guardian_consent_status: "not_required", school_name: null, is_admin,
  terms_accepted_at: "2026-11-11T00:00:00Z", needs_terms: false, guide_seen: true,
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Admin button in the main navigation", () => {
  it("shows for an admin and opens the admin page", () => {
    const onOpenAdmin = vi.fn();
    render(<Sidebar view="home" onChange={vi.fn()} user={user(true)} onOpenAdmin={onOpenAdmin} />);
    fireEvent.click(screen.getByRole("button", { name: "Admin" }));
    expect(onOpenAdmin).toHaveBeenCalled();
  });

  it("marks itself current on the admin page", () => {
    render(<Sidebar view={null} onChange={vi.fn()} user={user(true)} adminActive onOpenAdmin={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Admin" }).getAttribute("aria-current")).toBe("page");
    // T22: nothing else is lit.
    expect(document.querySelectorAll(".nav-tab.active")).toHaveLength(1);
  });

  it.each([
    ["a normal account", user(false)],
    ["a signed-out visitor", null],
  ])("is absent for %s, leaving the navigation unchanged", (_label, who) => {
    const { container } = render(<Sidebar view="home" onChange={vi.fn()} user={who} onOpenAdmin={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Admin" })).toBeNull();
    expect(container.textContent).not.toMatch(/admin/i);
    expect(screen.queryAllByRole("button")).toEqual([]);
    // 7 Dec: the games are hidden; the same menu for everyone.
    expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual(["Home", "Practice", "Research", "Boards"]);
  });
});

describe("the menu with the games hidden (7 Dec, GAMES_ENABLED off)", () => {
  it("is Home, Practice, Research, Boards, each a link to its page", () => {
    render(<Sidebar view="home" onChange={vi.fn()} user={null} />);
    const links = screen.getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Home", "#/"],
      ["Practice", "#/practice"],
      ["Research", "#/research"],
      ["Boards", "#/boards"],
    ]);
    expect(links[0].getAttribute("aria-current")).toBe("page");
    expect(document.querySelectorAll(".nav-tab.active")).toHaveLength(1);
    expect(screen.queryByText("Play")).toBeNull();
    expect(screen.queryByText("Daily")).toBeNull();
  });
});

describe("the menu with the games on (6 Dec: the games are the front door)", () => {
  it("is Play, Daily, Practice, Boards, Research, each a link to its page", () => {
    render(<Sidebar view="play" onChange={vi.fn()} user={null} games />);
    const links = screen.getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Play", "#/play"],
      ["Daily", "#/daily"],
      ["Practice", "#/practice"],
      ["Boards", "#/boards"],
      ["Research", "#/research"],
    ]);
    expect(links[0].getAttribute("aria-current")).toBe("page");
    expect(document.querySelectorAll(".nav-tab.active")).toHaveLength(1);
  });

  it("lights nothing on Home", () => {
    render(<Sidebar view={null} onChange={vi.fn()} user={null} games />);
    expect(document.querySelectorAll(".nav-tab.active")).toHaveLength(0);
  });
});

describe("Admin page for visitors who aren't admins", () => {
  const adminCalls = () =>
    Object.entries(vi.mocked(api)).filter(([k, f]) => k.startsWith("admin") && vi.isMockFunction(f) && f.mock.calls.length);

  it("shows the administrators-only message and fetches no admin data", () => {
    render(<AdminPage user={user(false)} onOpenAuth={vi.fn()} />);
    expect(screen.getByText("This page is for administrators only.")).toBeTruthy();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(adminCalls()).toEqual([]);
  });

  it("asks a signed-out visitor to sign in and fetches no admin data", () => {
    render(<AdminPage user={null} onOpenAuth={vi.fn()} />);
    expect(screen.getByText("Sign in with an administrator account to see this page.")).toBeTruthy();
    expect(adminCalls()).toEqual([]);
  });

  it("loads the Companies board for an admin", () => {
    render(<AdminPage user={user(true)} onOpenAuth={vi.fn()} />);
    expect(api.adminListEvents).toHaveBeenCalled();
  });
});

describe("the tabs are real links (I1, T17, T22)", () => {
  it("have addresses, so Back works and they open in a new tab", () => {
    render(<Sidebar view="search" onChange={vi.fn()} />);
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["#/", "#/practice", "#/research", "#/boards"]);
    expect(screen.getByRole("link", { name: "Research" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBeNull();
  });

  it("lights nothing on pages outside the tabs", () => {
    render(<Sidebar view={null} onChange={vi.fn()} />);
    expect(document.querySelectorAll(".nav-tab.active, [aria-current='page']")).toHaveLength(0);
  });
});

describe("Games-first menu (phase 19)", () => {
  it("with Ripple on: Ripple, Practice, League, Research, Boards", () => {
    render(<Sidebar view="ripple" onChange={vi.fn()} user={null} games={false} ripple />);
    const names = screen.getAllByRole("link").map((a) => a.textContent?.trim());
    expect(names).toEqual(expect.arrayContaining(["Ripple", "Practice", "League", "Research", "Boards"]));
    expect(screen.getByRole("link", { name: "Ripple" }).getAttribute("href")).toBe("#/ripple");
    expect(screen.getByRole("link", { name: "League" }).getAttribute("href")).toBe("#/league");
  });

  it("with Ripple off: the menu as before", () => {
    render(<Sidebar view="home" onChange={vi.fn()} user={null} games={false} ripple={false} />);
    expect(screen.queryByRole("link", { name: "Ripple" })).toBeNull();
    expect(screen.getByRole("link", { name: "Home" })).toBeTruthy();
  });
});

describe("Skyline menu (phase 22)", () => {
  it("with Skyline on: Skyline first, Ripple gone, Boards", () => {
    render(<Sidebar view="skyline" onChange={vi.fn()} user={null} games={false} ripple={false} skyline />);
    const names = screen.getAllByRole("link").map((a) => a.textContent?.trim());
    expect(names[0]).toBe("Skyline");
    expect(names).toContain("Boards");
    expect(names).not.toContain("Ripple");
    expect(screen.getByRole("link", { name: "Skyline" }).getAttribute("href")).toBe("#/skyline");
  });

  it("hides Practice until practice quarters are approved", () => {
    render(<Sidebar view="skyline" onChange={vi.fn()} user={null} games={false} ripple={false} skyline practice={false} />);
    expect(screen.queryByRole("link", { name: "Practice" })).toBeNull();
  });
});
