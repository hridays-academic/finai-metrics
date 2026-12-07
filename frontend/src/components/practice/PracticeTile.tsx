import type { PracticeCard } from "../../lib/types";
import { colourClass, DIFFICULTY_LABEL } from "../../lib/difficulty";
import { MYSTERY_NAME } from "../../lib/practice";
import { TileMaterial } from "../league/CardArt";
import DifficultyEdge from "../DifficultyEdge";
import { n } from "../league/ResultsPage";

// One practice company, styled like Home's tiles (wording approved
// 2026-11-18): the difficulty colour, the sector, the name or "Mystery
// company", one line about it, and your first-try score once you have one.
// `badge`: the "Practice" badge, on Home only (2026-11-18: not needed on the
// Practice page itself).
// `scrub`: Home's scroll rise (usePageMotion); off inside the guide's stacked pages.
// The engraving and grain on every page (phase 16, overriding V7 site-wide).
export default function PracticeTile({
  card,
  index = 0,
  badge = false,
  scrub = true,
  mysteryNamedOnce = false,
}: {
  card: PracticeCard;
  index?: number;
  badge?: boolean;
  scrub?: boolean;
  // A32 (7 Dec audit): the section header says "Mystery companies" once.
  mysteryNamedOnce?: boolean;
}) {
  const level = card.difficulty;
  return (
    <li data-scrub={scrub ? "tile" : undefined} data-i={scrub ? index : undefined}>
      {/* Phase 6: Hard quarters unlock at Level 2. A locked tile isn't a link. DRAFT wording. */}
      <a
        className={`sector-tile practice-tile ${colourClass(level)} tile-sector-${card.sector} ${level ? "has-edge" : ""} ${card.locked ? "is-locked" : ""}`}
        href={card.locked ? undefined : `#/practice/${card.code}`}
        aria-disabled={card.locked || undefined}
        aria-label={`${card.name ?? MYSTERY_NAME}, ${card.sector_name}${level ? `, ${DIFFICULTY_LABEL[level]}` : ""}${card.season_label ? `, ${card.season_label}` : ""}: ${card.locked ? "unlocks at Level 2" : "forecast"}`}
      >
        <TileMaterial />
        <DifficultyEdge label={level ? DIFFICULTY_LABEL[level] : null} />
        {/* SITE_TEXTURE=calm: difficulty as a word, not the tile's colour (A30, A31). */}
        {level && <span className="tile-level">{DIFFICULTY_LABEL[level]}</span>}
        {/* H7 (master plan): in Mystery mode the sector is the headline, so
            three mystery tiles read differently at a glance. */}
        {card.name ? (
          <>
            <span className="tile-sector">
              {card.sector_name}
              {badge && <span className="practice-badge">Practice</span>}
            </span>
            <h3 className="tile-name">{card.name}</h3>
          </>
        ) : (
          <>
            {(!mysteryNamedOnce || badge) && (
              <span className="tile-sector">
                {!mysteryNamedOnce && MYSTERY_NAME}
                {badge && <span className="practice-badge">Practice</span>}
              </span>
            )}
            <h3 className="tile-name">{card.sector_name}</h3>
          </>
        )}
        <span className="tile-when">{card.season_label ?? ""}</span>
        <p className="practice-tile-line">{card.mystery_line ?? card.description}</p>
        <span className="tile-foot">
          <span className="practice-tile-score">
            {card.first_score !== null ? `First try: ${n(card.first_score)} points` : ""}
          </span>
          {card.locked ? (
            <span className="practice-tile-lock">
              {/* A33: a lock and grey, never a dimmed Hard colour. */}
              <svg className="lock-icon" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
              Unlocks at Level 2
            </span>
          ) : (
            <span className="btn btn-dark btn-arrow">
              Forecast
              <span className="btn-arrow-icon" aria-hidden="true" />
            </span>
          )}
        </span>
      </a>
    </li>
  );
}
