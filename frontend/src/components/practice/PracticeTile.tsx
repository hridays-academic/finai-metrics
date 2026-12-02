import type { PracticeCard } from "../../lib/types";
import { colourClass, DIFFICULTY_LABEL } from "../../lib/difficulty";
import { MYSTERY_NAME } from "../../lib/practice";
import { Guilloche } from "../league/CardArt";
import DifficultyEdge from "../DifficultyEdge";
import { n } from "../league/ResultsPage";

// One practice company, styled like Home's tiles (wording approved
// 2026-11-18): the difficulty colour, the sector, the name or "Mystery
// company", one line about it, and your first-try score once you have one.
// `badge`: the "Practice" badge, on Home only (2026-11-18: not needed on the
// Practice page itself).
// `scrub`: Home's scroll rise (usePageMotion); off inside the guide's stacked pages.
// `engraved`: the engraving and grain, on Home only (phase-15: Hriday brought
// back the 24 Nov tiles for Home, overriding V7 there).
export default function PracticeTile({
  card,
  index = 0,
  badge = false,
  scrub = true,
  engraved = false,
}: {
  card: PracticeCard;
  index?: number;
  badge?: boolean;
  scrub?: boolean;
  engraved?: boolean;
}) {
  const level = card.difficulty;
  return (
    <li data-scrub={scrub ? "tile" : undefined} data-i={scrub ? index : undefined}>
      {/* Phase 6: Hard quarters unlock at Level 2. A locked tile isn't a link. DRAFT wording. */}
      <a
        className={`sector-tile practice-tile ${colourClass(level)} ${level ? "has-edge" : ""} ${card.locked ? "is-locked" : ""}`}
        href={card.locked ? undefined : `#/practice/${card.code}`}
        aria-disabled={card.locked || undefined}
        aria-label={`${card.name ?? MYSTERY_NAME}, ${card.sector_name}${level ? `, ${DIFFICULTY_LABEL[level]}` : ""}${card.season_label ? `, ${card.season_label}` : ""}: ${card.locked ? "unlocks at Level 2" : "forecast"}`}
      >
        {engraved && (
          <span className="tile-material" aria-hidden="true">
            <Guilloche />
          </span>
        )}
        <DifficultyEdge label={level ? DIFFICULTY_LABEL[level] : null} />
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
            <span className="tile-sector">
              {MYSTERY_NAME}
              {badge && <span className="practice-badge">Practice</span>}
            </span>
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
            <span className="practice-tile-lock">Unlocks at Level 2</span>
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
