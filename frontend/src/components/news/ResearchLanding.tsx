import Segmented from "../Segmented";
import { useEffect, useState } from "react";
import ErrorState from "../ErrorState";
import { ApiError, fetchMacro, fetchNews, fetchResearchCompanies, fetchWorldEvents, type ResearchCompany } from "../../lib/api";
import LearnBasics from "./LearnBasics";
import type { MacroSeries, NewsItem, NewsView, WorldEvent } from "../../lib/types";
import NewsSourceNote from "./NewsSourceNote";
import NewsCards from "./NewsCards";
import WorldEvents from "./WorldEvents";
import MacroCharts from "./MacroCharts";
import { TileMaterial } from "../league/CardArt";
import { SkeletonRows } from "../Skeleton";

const VIEWS: { key: NewsView; label: string }[] = [
  { key: "all", label: "All" },
  { key: "economy", label: "Economy & policy" },
  { key: "cement", label: "Cement" },
  { key: "autos", label: "Autos" },
  { key: "fmcg", label: "Everyday goods" },
  { key: "it", label: "IT" },
];

// The Research page before a company is loaded: world events, themed news
// with our "why it may matter" line, and macro charts on the 30-day lag.
// N7 (phase 7): headlines from today (India time), then the rest of the week.
export function splitByDay(items: NewsItem[], now = new Date()): { today: NewsItem[]; week: NewsItem[] } {
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const today = day(now);
  return {
    today: items.filter((i) => day(new Date(i.published_at)) === today),
    week: items.filter((i) => day(new Date(i.published_at)) !== today),
  };
}

const PER_DAY = 6;

// How many league and practice companies Research listed last time (this
// browser only), so the loading placeholders hold the same space.
const COUNT_KEY = "stackly-research-company-count";
function lastCompanyCount(): number {
  try {
    const n = Number(localStorage.getItem(COUNT_KEY));
    return Number.isInteger(n) && n > 0 && n <= 60 ? n : 7;
  } catch {
    return 7;
  }
}
function rememberCompanyCount(n: number): void {
  try {
    localStorage.setItem(COUNT_KEY, String(n));
  } catch {
    // storage unavailable: the default holds the space
  }
}

export default function ResearchLanding({ onPick }: { onPick?: (symbol: string) => void } = {}) {
  const [view, setView] = useState<NewsView>("all");
  const [items, setItems] = useState<NewsItem[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<WorldEvent[]>([]);
  const [macro, setMacro] = useState<MacroSeries[]>([]);
  // null while loading: the tiles' space is held so nothing below jumps.
  const [companies, setCompanies] = useState<ResearchCompany[] | null>(null);

  useEffect(() => {
    fetchWorldEvents().then(setEvents).catch(() => {});
    fetchMacro().then(setMacro).catch(() => {});
    fetchResearchCompanies()
      .then((list) => {
        rememberCompanyCount(list.length);
        setCompanies(list);
      })
      .catch(() => setCompanies([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setItems(null);
    setError(null);
    setExpanded(false);
    fetchNews(view)
      .then((r) => {
        if (cancelled) return;
        setItems(r.items);
        setHasMore(r.has_more);
        setUpdatedAt(r.updated_at);
      })
      .catch((err) => !cancelled && setError(err instanceof ApiError ? err.message : "Couldn't load the news."));
    return () => {
      cancelled = true;
    };
  }, [view]);

  function showMore() {
    if (!items) return;
    fetchNews(view, items.length)
      .then((r) => {
        setItems([...items, ...r.items]);
        setHasMore(r.has_more);
      })
      .catch(() => setHasMore(false));
  }

  // N6: "Affects: Maruti Suzuki" for headlines in a league company's sector.
  const affects = (item: NewsItem) =>
    (companies ?? []).filter((c) => (item.sectors ?? []).includes(c.sector_name)).map((c) => c.name);
  const groups = items ? splitByDay(items) : null;

  return (
    <div className="research-landing">
      {/* RW1 (phase 7, approved 2.40): the league's companies first. */}
      {(companies === null || companies.length > 0) && (
        <section className="glass panel research-companies" aria-labelledby="research-companies-title" aria-busy={companies === null}>
          <h2 className="panel-title" id="research-companies-title">
            League and practice companies
          </h2>
          <ul className="research-company-grid">
            {/* While loading: as many placeholders as last time, so nothing below moves (CLS 0). */}
            {companies === null &&
              Array.from({ length: lastCompanyCount() }, (_, i) => (
                <li key={`ph-${i}`}>
                  {/* The tile's own box with blank lines: exactly a loaded tile's height. */}
                  <div className="research-company research-company-skeleton skeleton" aria-hidden="true">
                    <strong>&nbsp;</strong>
                    <span>&nbsp;</span>
                  </div>
                </li>
              ))}
            {(companies ?? []).map((c) => (
              <li key={c.symbol}>
                <button type="button" className="research-company sector-neutral has-material" onClick={() => onPick?.(c.symbol)}>
                  <TileMaterial />
                  <strong>{c.name}</strong>
                  <span>{c.sector_name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="glass panel news-panel" aria-labelledby="news-title">
        <h2 className="panel-title" id="news-title">
          News
        </h2>
        <Segmented className="news-views" role="tablist" aria-label="Show news for">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={view === v.key}
              className={view === v.key ? "active" : ""}
              onClick={() => setView(v.key)}
            >
              {v.label}
            </button>
          ))}
        </Segmented>
        {error && <ErrorState message={error} />}
        {/* News-shaped placeholders holding about a screen's height, so the
            notes under the panel never start on screen and jump away (CLS 0). */}
        {!items && !error && (
          <div className="news-loading">
            <SkeletonRows rows={6} label="Loading the news" />
          </div>
        )}
        {items && items.length === 0 && (
          <p className="empty-note">No recent headlines on these topics yet. They're checked every hour.</p>
        )}
        {/* A63: six a day until "Show more"; A19: "This week" only with 3 or
            more stories (or when there is nothing from today). */}
        {groups && groups.today.length > 0 && (
          <>
            <h3 className="news-group-title">Today</h3>
            <NewsCards items={expanded ? groups.today : groups.today.slice(0, PER_DAY)} affects={affects} />
          </>
        )}
        {groups && (groups.week.length >= 3 || (groups.today.length === 0 && groups.week.length > 0)) && (
          <>
            <h3 className="news-group-title">This week</h3>
            <NewsCards items={expanded ? groups.week : groups.week.slice(0, PER_DAY)} topStory={groups.today.length === 0} affects={affects} />
          </>
        )}
        {groups && (hasMore || (!expanded && (groups.today.length > PER_DAY || groups.week.length > PER_DAY))) && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => (expanded || !(groups.today.length > PER_DAY || groups.week.length > PER_DAY) ? showMore() : setExpanded(true))}
          >
            Show more
          </button>
        )}
        <NewsSourceNote updatedAt={updatedAt} />
      </section>


      {/* Below the news, so it can't push the headlines down when it arrives. */}
      <WorldEvents events={events} />

      <LearnBasics />

      <MacroCharts series={macro} />
    </div>
  );
}
