import { useState } from "react";
import FeedbackSheet from "./FeedbackSheet";
import { GAMES_ENABLED } from "../lib/features";

// The notice at the bottom of every page (2026-10), with the legal links
// (2026-11) and "Something wrong? Tell us" (Y3, 2026-11-25).
export default function SiteFooter() {
  const [open, setOpen] = useState(false);
  return (
    <footer className="site-footer">
      <p>Educational forecasting game. Not investment advice. Company data may be delayed or incomplete.</p>
      {/* H14 (phase 9): the main places, then help and legal. DRAFT grouping. */}
      <p className="site-footer-links site-footer-grid">
        <a href="#/learn">How to play</a>
        <a href="#/practice">Practice</a>
        {GAMES_ENABLED && <a href="#/daily">Daily challenge</a>}
        <a href="#/boards">Leaderboards</a>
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
      {open && <FeedbackSheet onClose={() => setOpen(false)} />}
    </footer>
  );
}
