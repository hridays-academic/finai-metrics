import { prefetchOn } from "../lib/prefetch";
import { type MouseEvent, type ReactElement, useEffect, useState } from "react";
import { GAMES_ENABLED, RIPPLE_ENABLED, SHOW_EXTRA_TOOLS, SKYLINE_ENABLED } from "../lib/features";
import type { UserPublic } from "../lib/types";

export type View = "home" | "ripple" | "skyline" | "league" | "play" | "daily" | "practice" | "boards" | "search" | "calculator" | "simulator" | "trading";

interface SidebarProps {
  view: View | null;
  onChange: (view: View) => void;
  // The Admin button renders only for a signed-in admin; for everyone else
  // it isn't in the DOM at all. Access is still enforced by the server
  // (require_admin); this only decides what to show.
  user?: UserPublic | null;
  adminActive?: boolean;
  onOpenAdmin?: () => void;
  // I1 (master plan): the tabs are real links, so Back and Forward move
  // between them and they open in a new tab.
  hrefs?: Partial<Record<View, string>>;
  // Tests set these; the app uses lib/features.ts's GAMES_ENABLED and RIPPLE_ENABLED.
  games?: boolean;
  ripple?: boolean;
  skyline?: boolean;
  // Phase 22 (Part D): the Practice tab hides until practice quarters are
  // approved, and comes back by itself once they are.
  practice?: boolean;
}

const DEFAULT_HREFS: Partial<Record<View, string>> = {
  home: "#/",
  ripple: "#/ripple",
  skyline: "#/skyline",
  league: "#/league",
  play: "#/play",
  daily: "#/daily",
  practice: "#/practice",
  boards: "#/boards",
  search: "#/research",
};

type Tab = { key: View; label: string; icon: ReactElement };

const HOME_TAB: Tab = {
  key: "home",
  label: "Home",
  icon: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H14.5v-6h-5v6H5.5A1.5 1.5 0 0 1 4 19z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

// 6 Dec (Hriday: "make the games the front door"): with the games on, the
// menu is Play, Daily, Practice, Leaderboards and Research, in that order, on
// every screen; Home is the logo and the live league sits under Practice.
// 7 Dec (games hidden, GAMES_ENABLED off): Home, Practice, Research,
// Leaderboards. Me is reached from Home's level line either way.
// Phase 19 (Hriday, 22 Dec: games first): with Ripple on, the menu is
// Ripple, Practice, League, Research, Leaderboards; Home is the logo. The
// league stays one tap away.
const RIPPLE_TAB: Tab = {
  key: "ripple",
  label: "Ripple",
  // Rings spreading from a dropped ball.
  icon: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
      <path d="M7.5 12a4.5 4.5 0 0 1 9 0M4 12a8 8 0 0 1 16 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4 17.5h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
};
const SKYLINE_TAB: Tab = {
  key: "skyline",
  label: "Skyline",
  // Three buildings of a street, the middle one tallest.
  icon: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M3.5 20.5h17M5 20.5V12h4v8.5M9 20.5V5.5h6v15M15 20.5V9.5h4v11" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M11.5 9h1M11.5 12.5h1M11.5 16h1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
};
const LEAGUE_TAB: Tab = {
  key: "league",
  label: "League",
  // A range bar with a ball: the forecast slab.
  icon: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3.5" y="13.5" width="17" height="5" rx="1" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9 13.5v5M15 13.5v5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ),
};

const TABS: Tab[] = [
  {
    key: "play",
    label: "Play",
    // A ball resting on a slab: a quick round.
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="9.2" r="4.6" stroke="currentColor" strokeWidth="1.8" />
        <path d="M4 18.5h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    key: "daily",
    label: "Daily",
    // A calendar page: today's challenge.
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="5.5" width="16" height="14.5" rx="2.2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M4 10h16M8.5 3.5v3.5M15.5 3.5v3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="12" cy="15" r="1.4" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: "practice",
    label: "Practice",
    // A target: practise on quarters whose answer is already known.
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="1.1" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: "boards",
    // Phase 22 (Part D, DRAFT): "Boards", so it never touches "Research" at 390 px.
    label: "Boards",
    // Three bars of a podium.
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M3.5 20h17M9 20V8.5h6V20M3.5 20v-6.5H9M15 20v-8.5h5.5V20" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    key: "search",
    label: "Research",
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M20 20L15.8 15.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
];

// The app's primary nav: text tabs in the top bar on desktop, and a labelled
// bottom tab bar with icons on phones (see .primary-nav in app.css). The
// Return Calculator, Market Simulator and Paper Trading only appear when
// SHOW_EXTRA_TOOLS is on. Icons match
// Header.tsx's gear icon: 1.6-1.8 stroke width, currentColor, no fill.
const byKey = (key: View) => TABS.find((t) => t.key === key)!;

export function menuTabs(games: boolean, ripple = false, skyline = false, practice = true): Tab[] {
  if (games) return TABS;
  const maybe = (t: Tab[]) => t.filter((x) => practice || x.key !== "practice");
  if (skyline) return maybe([SKYLINE_TAB, byKey("practice"), LEAGUE_TAB, byKey("search"), byKey("boards")]);
  if (ripple) return maybe([RIPPLE_TAB, byKey("practice"), LEAGUE_TAB, byKey("search"), byKey("boards")]);
  return maybe([HOME_TAB, byKey("practice"), byKey("search"), byKey("boards")]);
}

export default function Sidebar({ view, onChange, user, adminActive = false, onOpenAdmin, hrefs = {}, games = GAMES_ENABLED, ripple = RIPPLE_ENABLED, skyline = SKYLINE_ENABLED, practice = true }: SidebarProps) {
  // A plain click follows the link (a history entry); the tab you're already
  // on goes back to its start instead. Modified clicks open a new tab as usual.
  // Phase 20: the tapped tab lights up at once, even while the page it opens
  // is still loading behind the old one (App changes pages in a transition).
  const [tapped, setTapped] = useState<View | null>(null);
  useEffect(() => setTapped(null), [view]);
  useEffect(() => {
    if (!tapped) return;
    const id = window.setTimeout(() => setTapped(null), 6000); // never stuck
    return () => window.clearTimeout(id);
  }, [tapped]);
  const shown = tapped ?? view;
  const link = (key: View) => ({
    href: hrefs[key] ?? DEFAULT_HREFS[key],
    "aria-current": shown === key ? ("page" as const) : undefined,
    ...prefetchOn(key),
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (view === key) e.preventDefault();
      else setTapped(key);
      onChange(key);
    },
  });
  return (
    <nav className="primary-nav" aria-label="Primary">
      {menuTabs(games, ripple, skyline, practice).map((t) => (
        <a key={t.key} className={`nav-tab nav-tab-${t.key} ${shown === t.key ? "active" : ""}`} {...link(t.key)}>
          {t.icon}
          <span className="nav-tab-label">{t.label}</span>
        </a>
      ))}

      {SHOW_EXTRA_TOOLS && (
        <>
      <button
        type="button"
        className={`nav-tab ${view === "calculator" ? "active" : ""}`}
        aria-label="Return calculator"
        aria-current={view === "calculator" ? "page" : undefined}
        onClick={() => onChange("calculator")}
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="4.5" y="2.5" width="15" height="19" rx="2.2" stroke="currentColor" strokeWidth="1.8" />
          <rect x="7" y="5" width="10" height="4.2" rx="0.8" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="8.4" cy="13.3" r="1" fill="currentColor" />
          <circle cx="12" cy="13.3" r="1" fill="currentColor" />
          <circle cx="15.6" cy="13.3" r="1" fill="currentColor" />
          <circle cx="8.4" cy="17" r="1" fill="currentColor" />
          <circle cx="12" cy="17" r="1" fill="currentColor" />
          <circle cx="15.6" cy="17" r="1" fill="currentColor" />
        </svg>
      </button>

      <button
        type="button"
        className={`nav-tab ${view === "simulator" ? "active" : ""}`}
        aria-label="Market simulator"
        aria-current={view === "simulator" ? "page" : undefined}
        onClick={() => onChange("simulator")}
      >
        {/* Solid bars (real past history) crossed by a dashed rising line
            (a simulated/hypothetical path) -- distinguishes this from the
            calculator's icon at a glance without needing a dice/random
            glyph that wouldn't obviously read as "stock market" on its own. */}
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M5 20V13M11 20V9M17 20V15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M4 11L9.5 6L14.5 9L20 3.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="1 3.2"
          />
        </svg>
      </button>

      <button
        type="button"
        className={`nav-tab ${view === "trading" ? "active" : ""}`}
        aria-label="Paper trading"
        aria-current={view === "trading" ? "page" : undefined}
        onClick={() => onChange("trading")}
      >
        {/* A candlestick pair -- the most unambiguous "trading" glyph,
            distinct from the calculator's grid+dots and the simulator's
            solid-bars-plus-dashed-line at a glance. */}
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M7 3v4M7 15v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="4.5" y="7" width="5" height="8" rx="1" stroke="currentColor" strokeWidth="1.6" />
          <path d="M17 3v9M17 19v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="14.5" y="9" width="5" height="10" rx="1" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <span className="nav-tab-label">Trading</span>
      </button>

        </>
      )}

      {user?.is_admin && onOpenAdmin && (
        <button
          type="button"
          className={`nav-tab ${adminActive ? "active" : ""}`}
          aria-label="Admin"
          aria-current={adminActive ? "page" : undefined}
          onClick={onOpenAdmin}
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M12 3.5l7 2.6v5.4c0 4.3-2.9 7.8-7 9-4.1-1.2-7-4.7-7-9V6.1z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M9 12l2.2 2.2L15.2 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="nav-tab-label">Admin</span>
        </button>
      )}
    </nav>
  );
}
