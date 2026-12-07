import { useEffect, useState } from "react";
import { HeroWaves } from "../league/CardArt";
import ErrorState from "../ErrorState";
import { ApiError, fetchPracticeCases } from "../../lib/api";
import { copy } from "../../lib/copy";
import { mysteryAvailable, mysteryOn, setMystery, surprise } from "../../lib/practice";
import { replaceRoute } from "../../lib/router";
import type { PracticeCard, UserPublic } from "../../lib/types";
import SiteFooter from "../SiteFooter";
import { SkeletonTiles } from "../Skeleton";
import PracticeTile from "./PracticeTile";

// #/practice (2026-11-18, wording approved): pick a past quarter, or let
// "Random company" pick one. Mystery mode (remembered in this browser) hides
// names and dates until you submit; since 7 Dec (A2) it is offered only when
// every sector in the pool has 3 or more companies. #/practice?surprise=1
// (the guide's "Surprise me") goes straight to a random company.
// 7 Dec audit on this page: A1 (empty until older quarters are approved),
// A15 (tile placeholders), A32 ("Mystery companies" said once), A33 (locked
// tiles grey with a lock), A34 (the last row fills), A49 (filters in one row
// on phones), A59 (the button never looks disabled), A60 (two labelled
// filter groups), A67 (no daily button).
const LEVELS = ["easy", "medium", "hard"] as const;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function PracticePage({ user }: { user: UserPublic | null }) {
  // null until the server says whether Mystery mode can hide anything.
  const [offered, setOffered] = useState<boolean | null>(null);
  const [wanted, setWanted] = useState(mysteryOn);
  const mystery = offered === true && wanted;
  const [cards, setCards] = useState<PracticeCard[] | null>(null);
  // P3 (master plan): filter by sector and by difficulty.
  const [sector, setSector] = useState<string | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sectors = cards ? Array.from(new Set(cards.map((c) => c.sector_name))) : [];

  useEffect(() => {
    let cancelled = false;
    mysteryAvailable().then((ok) => !cancelled && setOffered(ok));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (offered === null) return;
    let cancelled = false;
    setError(null);
    fetchPracticeCases(mystery)
      .then((c) => {
        if (cancelled) return;
        if (window.location.hash.includes("surprise=1")) {
          const pick = surprise(c);
          if (pick) return replaceRoute(`#/practice/${pick.code}`);
        }
        setCards(c);
      })
      .catch((err) => !cancelled && setError(err instanceof ApiError ? err.message : "Couldn't load practice companies."));
    return () => {
      cancelled = true;
    };
  }, [mystery, offered, user?.id]);

  function toggle() {
    setMystery(!wanted);
    setWanted(!wanted);
  }

  function goSurprise() {
    const pick = cards && surprise(cards);
    if (pick) window.location.hash = `#/practice/${pick.code}`;
  }

  const shown = cards?.filter((c) => (sector === null || c.sector_name === sector) && (level === null || c.difficulty === level)) ?? [];

  return (
    <div className="page practice-page">
      {/* P5/V12 (master plan): Home's headline system; design-system.md (7 Dec):
          a mixed-case page title, an open hero. */}
      <header className="practice-head page-hero">
        <HeroWaves />
        <h1 className="hero-title page-title-mixed">Practice</h1>
        <p className="practice-line">{copy("practiceLine")}</p>
        <div className="practice-controls">
          {offered && (
            <label className="practice-switch">
              <input type="checkbox" role="switch" checked={wanted} onChange={toggle} aria-describedby="mystery-hint" />
              <span className="practice-switch-track" aria-hidden="true" />
              <span className="practice-switch-text">
                <span className="practice-switch-label">Mystery mode</span>
                <span className="practice-switch-hint" id="mystery-hint">
                  Hides the company's name and dates until you submit.
                </span>
              </span>
            </label>
          )}
          {/* A59: never greyed while loading; a click waits for the list. */}
          <button type="button" className="btn btn-primary" onClick={goSurprise} aria-disabled={!cards?.length || undefined}>
            Random company
          </button>
        </div>
      </header>
      {error && <ErrorState message={error} />}
      {!cards && !error && <SkeletonTiles count={6} label="Loading practice companies" title={false} />}
      {cards && cards.length === 0 && (
        // A1 (7 Dec audit): never a quarter whose result is shown elsewhere, so
        // Practice waits for older quarters to be approved. DRAFT wording.
        <section className="section practice-empty">
          <h2 className="section-title">{copy("practiceEmptyTitle")}</h2>
          <p className="section-text">{copy("practiceEmptyLine")}</p>
        </section>
      )}
      {cards && cards.length > 0 && (
        <div className="practice-filters" role="group" aria-label="Filter practice companies">
          {/* A60: two labelled groups on wide screens; A49: one row of two selects on phones. */}
          <div className="practice-filter-chips">
            <div className="chip-group" role="group" aria-labelledby="filter-sector-label">
              <span className="chip-group-label" id="filter-sector-label">
                Sector
              </span>
              {[null, ...sectors].map((name) => (
                <button key={name ?? "all"} type="button" className={`chip ${sector === name ? "active" : ""}`} aria-pressed={sector === name} onClick={() => setSector(name)}>
                  {name ?? "All sectors"}
                </button>
              ))}
            </div>
            <div className="chip-group" role="group" aria-labelledby="filter-level-label">
              <span className="chip-group-label" id="filter-level-label">
                Difficulty
              </span>
              {[null, ...LEVELS].map((d) => (
                <button key={d ?? "any"} type="button" className={`chip ${level === d ? "active" : ""}`} aria-pressed={level === d} onClick={() => setLevel(d)}>
                  {d ? cap(d) : "Any difficulty"}
                </button>
              ))}
            </div>
          </div>
          <div className="practice-filter-selects">
            <label className="filter-select">
              <span>Sector:</span>
              <select value={sector ?? ""} onChange={(e) => setSector(e.target.value || null)}>
                <option value="">All</option>
                {sectors.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="filter-select">
              <span>Difficulty:</span>
              <select value={level ?? ""} onChange={(e) => setLevel(e.target.value || null)}>
                <option value="">Any</option>
                {LEVELS.map((d) => (
                  <option key={d} value={d}>
                    {cap(d)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}
      {cards && cards.length > 0 && (
        <section className="section practice-list" aria-labelledby={mystery ? "practice-mystery-title" : undefined}>
          {/* A32: "Mystery company" once, here, not on every tile. DRAFT wording. */}
          {mystery && (
            <h2 className="section-title practice-list-title" id="practice-mystery-title">
              Mystery companies
            </h2>
          )}
          <ul className="company-grid practice-grid fill-last-row">
            {shown.map((c, i) => (
              <PracticeTile key={c.code} card={c} index={i} mysteryNamedOnce />
            ))}
          </ul>
        </section>
      )}
      <SiteFooter />
    </div>
  );
}
