import { copy } from "../lib/copy";
import { useState } from "react";
import FeedbackSheet from "./FeedbackSheet";
import { LogoMark } from "./Logo";
import { DAILY_GAME, GAMES_ENABLED, SKYLINE_ENABLED } from "../lib/features";

// Practice shows only once practice quarters are approved (App.tsx keeps the flag).
function practiceOpen(): boolean {
  try {
    return localStorage.getItem("stackly-practice-open") === "1";
  } catch {
    return false;
  }
}

// The notice at the bottom of every page (2026-10), with the legal links
// (2026-11) and "Something wrong? Tell us" (Y3, 2026-11-25).
export default function SiteFooter() {
  const [open, setOpen] = useState(false);
  return (
    <footer className="site-footer">
      {/* A40 (7 Dec audit): a real footer. DRAFT: the tagline and "© 2026 Stackly". */}
      <div className="site-footer-brand">
        <span className="site-footer-logo">
          <LogoMark tight size={24} />
          <span className="logo-wordmark">Stackly</span>
        </span>
        <span className="site-footer-tagline">{copy(SKYLINE_ENABLED ? "footerTaglineSkyline" : "footerTagline")}</span>
        <a className="site-footer-contact" href="mailto:stackly.user.support@gmail.com">
          stackly.user.support@gmail.com
        </a>
      </div>
      <p className="site-footer-notice">Educational forecasting game. Not investment advice. Company data may be delayed or incomplete.</p>
      {/* Phase 22 (Part D, DRAFT): one line about the daily game. */}
      {SKYLINE_ENABLED && (
        <p className="site-footer-notice">Skyline asks five questions a day on business and economics. Scores are our estimate of how unusual an answer is.</p>
      )}
      {/* H14 (phase 9): the main places, then help and legal. DRAFT grouping. */}
      <p className="site-footer-links site-footer-grid">
        {SKYLINE_ENABLED && <a href="#/skyline">Skyline</a>}
        <a href="#/learn">How to play</a>
        {practiceOpen() && <a href="#/practice">Practice</a>}
        {GAMES_ENABLED && <a href="#/daily">Daily challenge</a>}
        <a href="#/boards">Boards</a>
        {DAILY_GAME && <a href="#/shop">Shop</a>}
        <a href="#/research">Research</a>
      </p>
      <p className="site-footer-links site-footer-grid">
        <button type="button" className="link-button" onClick={() => setOpen(true)}>
          Something wrong? Tell us
        </button>
        <a href="#/schools">For schools</a>
        <a href="#/terms">Terms of Use</a>
        <a href="#/privacy">Privacy Policy</a>
      </p>
      <p className="site-footer-copy">© 2026 Stackly</p>
      {open && <FeedbackSheet onClose={() => setOpen(false)} />}
    </footer>
  );
}
