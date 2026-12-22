import { useEffect, useState, type ReactNode } from "react";
import Logo from "./Logo";
import type { UserPublic } from "../lib/types";
import { fetchMyPoints } from "../lib/api";
import { DAILY_GAME } from "../lib/features";

// Phase 22 (Part D): a signed-in player's points and the shop, on every page.
// "stackly:points" (detail: the new balance) keeps it current after a game or a purchase.
export const POINTS_EVENT = "stackly:points";
export function announcePoints(balance: number | null) {
  if (balance !== null) window.dispatchEvent(new CustomEvent(POINTS_EVENT, { detail: balance }));
}

function HeaderPoints({ userId }: { userId: number }) {
  const [points, setPoints] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchMyPoints()
      .then((r) => !cancelled && setPoints(r.points))
      .catch(() => {});
    const on = (e: Event) => setPoints((e as CustomEvent<number>).detail);
    window.addEventListener(POINTS_EVENT, on);
    return () => {
      cancelled = true;
      window.removeEventListener(POINTS_EVENT, on);
    };
  }, [userId]);
  if (points === null) return null;
  return (
    <a className="header-points" href="#/shop" aria-label={`${points.toLocaleString("en-IN")} points. Open the shop`}>
      <span className="header-points-dot" aria-hidden="true" />
      <span className="header-points-value">{points.toLocaleString("en-IN")}</span>
      <span className="header-points-shop">Shop</span>
    </a>
  );
}

// Phase 24: day and night. Light mode is day, dark is night; the icon
// changes at once and the garden plays the sunset or the sunrise behind.
// DRAFT labels.
function DaylightButton({ mode, onToggle }: { mode: "light" | "dark"; onToggle: () => void }) {
  const night = mode === "dark";
  return (
    <button
      type="button"
      className={`icon-button daylight-button ${night ? "is-night" : "is-day"}`}
      aria-label={night ? "Switch to day" : "Switch to night"}
      title={night ? "Switch to day" : "Switch to night"}
      onClick={onToggle}
    >
      <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
        {night ? (
          <path fill="currentColor" d="M5 2h3v1h-3zM4 3h3v1h-3zM3 4h4v1h-4zM2 5h4v1h-4zM2 6h4v1h-4zM2 7h5v1h-5zM2 8h5v1h-5zM2 9h7v1h-7zM13 9h1v1h-1zM2 10h12v1h-12zM3 11h10v1h-10zM4 12h8v1h-8zM5 13h6v1h-6z" />
        ) : (
          <path fill="currentColor" d="M7 0h2v2H7zM7 14h2v2H7zM0 7h2v2H0zM14 7h2v2h-2zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2zM6 4h4v1h1v1h1v4h-1v1h-1v1H6v-1H5v-1H4V6h1V5h1z" />
        )}
      </svg>
    </button>
  );
}

interface HeaderProps {
  mode: "light" | "dark";
  onToggleMode: () => void;
  onOpenSettings: () => void;
  onOpenAuth: () => void;
  onGoHome: () => void;
  user: UserPublic | null;
  // The primary nav (Sidebar.tsx): tabs here on desktop, a bottom bar on phones.
  nav: ReactNode;
}

export default function Header({ mode, onToggleMode, onOpenSettings, onOpenAuth, onGoHome, user, nav }: HeaderProps) {
  return (
    <header className="app-header">
      <Logo onClick={onGoHome} />
      {nav}
      <div className="app-header-actions">
        {user && DAILY_GAME && <HeaderPoints userId={user.id} />}
        {/* Signing in is optional (every feature works signed-out), so this
            is a quiet labeled button rather than a banner -- an unlabeled
            person glyph wasn't recognizable as "sign in". */}
        {user ? (
          <button
            type="button"
            className="header-avatar"
            aria-label={`Account, signed in as ${user.name}`}
            onClick={onOpenAuth}
          >
            {(user.name.trim()[0] ?? user.email[0] ?? "?").toUpperCase()}
          </button>
        ) : (
          <button type="button" className="btn btn-secondary btn-compact" onClick={onOpenAuth}>
            Sign in
          </button>
        )}
        <DaylightButton mode={mode} onToggle={onToggleMode} />
        <button
          type="button"
          className="icon-button"
          aria-label="Settings"
          onClick={onOpenSettings}
        >
          {/* Filled Material-style gear (currentColor, --text-tertiary) --
              swapped from a thin-stroke outline version that read as a
              blurry flower/blob at this button's small (19px) rendered
              size; a solid fill stays crisp and unambiguously reads as a
              gear at that size. */}
          <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
            <path d="M19.14,12.94c0.04,-0.3 0.06,-0.61 0.06,-0.94c0,-0.32 -0.02,-0.64 -0.07,-0.94l2.03,-1.58c0.18,-0.14 0.23,-0.41 0.12,-0.61l-1.92,-3.32c-0.12,-0.22 -0.37,-0.29 -0.59,-0.22l-2.39,0.96c-0.5,-0.38 -1.03,-0.7 -1.62,-0.94L14.4,2.81c-0.04,-0.24 -0.24,-0.41 -0.48,-0.41h-3.84c-0.24,0 -0.43,0.17 -0.47,0.41L9.25,5.35C8.66,5.59 8.12,5.92 7.63,6.29L5.24,5.33c-0.22,-0.08 -0.47,0 -0.59,0.22L2.74,8.87C2.62,9.08 2.66,9.34 2.86,9.48l2.03,1.58C4.84,11.36 4.8,11.69 4.8,12s0.02,0.64 0.07,0.94l-2.03,1.58c-0.18,0.14 -0.23,0.41 -0.12,0.61l1.92,3.32c0.12,0.22 0.37,0.29 0.59,0.22l2.39,-0.96c0.5,0.38 1.03,0.7 1.62,0.94l0.36,2.54c0.05,0.24 0.24,0.41 0.48,0.41h3.84c0.24,0 0.44,-0.17 0.47,-0.41l0.36,-2.54c0.59,-0.24 1.13,-0.56 1.62,-0.94l2.39,0.96c0.22,0.08 0.47,0 0.59,-0.22l1.92,-3.32c0.12,-0.22 0.07,-0.47 -0.12,-0.61L19.14,12.94z M12,15.6c-1.98,0 -3.6,-1.62 -3.6,-3.6s1.62,-3.6 3.6,-3.6s3.6,1.62 3.6,3.6S13.98,15.6 12,15.6z" />
          </svg>
        </button>
      </div>
    </header>
  );
}
