import { toast } from "../../lib/toast";
import { labelWidth } from "../RangeLine";
import ResultsNight from "./ResultsNight";
import { shareCardImage, type ShareCard } from "../../lib/shareCard";
import { countEvent } from "../../lib/api";
import { RIPPLE_ENABLED } from "../../lib/features";
import { fill } from "../../lib/copy";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ApiError, fetchLeagueEvent, fetchMyResult, fetchOutcome } from "../../lib/api";
import { GAMES_ENABLED } from "../../lib/features";
import { formatDay } from "../../lib/leagueFormat";
import type { EventDetail, EventOutcome, EventResult, EventSummary, MetricResult, UserPublic } from "../../lib/types";
import { colourClass, type Difficulty, DIFFICULTY_LABEL } from "../../lib/difficulty";
import { useCompanyDifficulty } from "../../hooks/useCompanyDifficulty";
import { LEAGUE_FOOTNOTE, NO_FORECAST_LINE, OutcomeList, resultsDateLine, rupeeNote } from "./outcome";
import { setPageTitle } from "../../lib/pageMeta";
import { recordUsage } from "../../lib/reports";
import SiteFooter from "../SiteFooter";
import { formatIst } from "./LockCountdown";
import DifficultyEdge from "../DifficultyEdge";
import FinePrint from "../FinePrint";
import { TileMaterial } from "./CardArt";
import { rareCatchLeague } from "../../lib/dailyGame";
import { SkeletonText } from "../Skeleton";

interface ResultsPageProps {
  eventId: number;
  user: UserPublic | null;
  onOpenAuth: () => void;
}

export function n(value: number): string {
  const text = value.toFixed(1);
  return text.endsWith(".0") ? text.slice(0, -2) : text;
}

type Marker = { key: string; value: number; label: string; kind: "range" | "actual" | "lazy" | "crowd" };

const LANE_HEIGHT = 20;
const CHAR_PX = 7;

// Labels go in rows ("lanes") under the line: each label takes the first
// lane where it doesn't touch the previous label, so values close together
// stack instead of overlapping, at any width.
function assignLanes(markers: Marker[], pos: (v: number) => number, width: number) {
  const lanesEnd: number[] = [];
  return [...markers]
    .sort((a, b) => a.value - b.value)
    .map((m) => {
      // A37: measured in the label's own font, so close labels never touch.
      const w = Math.max(labelWidth(m.label), m.label.length * CHAR_PX + 8);
      const left = Math.min(Math.max(0, (pos(m.value) / 100) * width - w / 2), Math.max(0, width - w));
      let lane = lanesEnd.findIndex((end) => left >= end + 4);
      if (lane === -1) {
        lane = lanesEnd.length;
        lanesEnd.push(0);
      }
      lanesEnd[lane] = left + w;
      return { ...m, left, lane };
    });
}

function NumberLine({ m }: { m: MetricResult }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const values = [m.low, m.high, m.actual, m.lazy, m.crowd_median].filter((v): v is number => v !== null);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max((max - min) * 0.12, 1);
  const lo = min - pad;
  const hi = max + pad;
  const pos = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const u = m.unit;

  const markers: Marker[] = [
    { key: "low", value: m.low, label: `${n(m.low)}${u}`, kind: "range" },
    { key: "high", value: m.high, label: `${n(m.high)}${u}`, kind: "range" },
    { key: "actual", value: m.actual, label: `actual ${n(m.actual)}${u}`, kind: "actual" },
  ];
  if (m.lazy !== null) markers.push({ key: "lazy", value: m.lazy, label: `lazy ${n(m.lazy)}${u}`, kind: "lazy" });
  if (m.crowd_median !== null)
    markers.push({ key: "crowd", value: m.crowd_median, label: `crowd ${n(m.crowd_median)}${u}`, kind: "crowd" });
  const placed = assignLanes(markers, pos, width);
  const lanes = Math.max(...placed.map((p) => p.lane)) + 1;

  return (
    <div className={`nl ${m.hit ? "nl-hit" : "nl-miss"}`} ref={ref} role="img" aria-label={`Your range ${n(m.low)} to ${n(m.high)}${u}; actual ${n(m.actual)}${u}`}>
      <div className="nl-track">
        <div className="nl-range" style={{ left: `${pos(m.low)}%`, width: `${Math.max(pos(m.high) - pos(m.low), 0.6)}%` }} />
        {m.crowd_median !== null && <span className="nl-mark nl-crowd" style={{ left: `${pos(m.crowd_median)}%` }} />}
        {m.lazy !== null && <span className="nl-mark nl-lazy" style={{ left: `${pos(m.lazy)}%` }} />}
        <span className="nl-mark nl-actual" style={{ left: `${pos(m.actual)}%` }} />
      </div>
      <div className="nl-labels" style={{ height: lanes * LANE_HEIGHT }}>
        {placed.map((p) => (
          <span key={p.key} className={`nl-label nl-label-${p.kind}`} style={{ left: p.left, top: p.lane * LANE_HEIGHT }}>
            {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function MetricCard({ m, index }: { m: MetricResult; index: number }) {
  // Green dot when beaten; grey "Lazy guess was closer" when it was (2026-11-18,
  // Hriday). A tie isn't "closer", so it keeps the old wording.
  const tie = m.lazy !== null && Math.abs(Math.abs((m.low + m.high) / 2 - m.actual) - Math.abs(m.lazy - m.actual)) < 1e-9;
  const lazyText =
    m.beat_lazy === null
      ? "No lazy guess"
      : m.beat_lazy
        ? "Beat the lazy guess"
        : tie
          ? "Didn't beat the lazy guess"
          : "Lazy guess was closer";
  const u = m.unit;
  return (
    <li className="results-metric" data-scrub="row" data-i={index}>
      <div className="results-metric-head">
        <h3 className="results-metric-title">{m.label}</h3>
        <div className="results-chips">
          <span className="results-points">{n(m.points)} points</span>
          <span className={`status-text ${m.hit ? "positive" : "negative"}`}>{m.hit ? "Hit" : "Miss"}</span>
          <span className={`status-text ${m.beat_lazy ? "dot-positive" : ""}`}>{lazyText}</span>
        </div>
      </div>
      <NumberLine m={m} />
      <div className="nl-legend">
        <span>
          <i className="nl-key nl-key-range" /> Your range {rangeText(n(m.low), n(m.high), u)}
        </span>
        <span>
          <i className={`nl-key nl-key-actual ${m.hit ? "nl-hit" : "nl-miss"}`} /> Actual {n(m.actual)}
          {u}
        </span>
        <span>
          <i className="nl-key nl-key-lazy" /> Lazy guess {m.lazy === null ? "N/A" : `${n(m.lazy)}${u}`}
        </span>
        {m.crowd_median !== null && (
          <span>
            <i className="nl-key nl-key-crowd" /> Crowd median {n(m.crowd_median)}
            {u}
          </span>
        )}
      </div>
      <ul className="results-explain">
        {m.explanations.map((line, i) => (
          // Phase 16: the contrarian bonus is the last line, in gold (yours).
          <li key={line} className={m.contrarian_bonus && i === m.explanations.length - 1 ? "is-contrarian" : undefined}>
            {line}
          </li>
        ))}
      </ul>
      {m.hit && m.rare_catch != null && <p className="results-rare">{rareCatchLeague(m.rare_catch)}</p>}
      {m.note && <p className="outcome-note">{m.note}</p>}
    </li>
  );
}

// "8.5–9.5%", but "-36% to 64%" once the low end is negative: "-36–64%"
// reads like two minus signs (found in the 2026-11-12 dry run).
export function rangeText(low: string, high: string, unit: string): string {
  return low.startsWith("-") ? `${low}${unit} to ${high}${unit}` : `${low}–${high}${unit}`;
}

// #/results/<id>: the signed-in student's own scored forecast.
export default function ResultsPage({ eventId, user, onOpenAuth }: ResultsPageProps) {
  const [result, setResult] = useState<EventResult | null>(null);
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // How it turned out, for a visitor without a forecast or not signed in.
  const [outcome, setOutcome] = useState<EventOutcome | null>(null);
  // B5: "Mphasis results · Stackly" once the company is known.
  const titleName = result?.event.company.name ?? outcome?.event.company.name;
  useEffect(() => {
    if (titleName) setPageTitle(`${titleName} results`);
  }, [titleName]);
  useEffect(() => recordUsage("results_viewed", "results"), []);
  const [signedOutNotScored, setSignedOutNotScored] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setResult(null);
    setOutcome(null);
    setNotice(null);
    setSignedOutNotScored(false);
    if (!user) {
      fetchOutcome(eventId)
        .then((o) => !cancelled && setOutcome(o))
        .catch(async () => {
          if (cancelled) return;
          setEvent(await fetchLeagueEvent(eventId).catch(() => null));
          setSignedOutNotScored(true);
        });
      return () => {
        cancelled = true;
      };
    }
    fetchMyResult(eventId)
      .then((r) => !cancelled && setResult(r))
      .catch(async (err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.code === "no_forecast") {
          const o = await fetchOutcome(eventId).catch(() => null);
          if (cancelled) return;
          if (o) return setOutcome(o);
        }
        const ev = await fetchLeagueEvent(eventId).catch(() => null);
        if (cancelled) return;
        setEvent(ev);
        if (err instanceof ApiError && err.code === "not_scored" && ev) {
          setNotice(
            ev.status === "open"
              ? "Forecasts for this company are still open."
              : `Locked. Results are announced on ${formatDay(ev.results_date, true)}; your score appears here after that.`
          );
        } else if (err instanceof ApiError && err.code === "no_forecast") {
          setNotice("You didn't make a forecast for this company.");
        } else {
          setNotice(err instanceof ApiError ? err.message : "Couldn't load your results.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, user?.id]);

  const companyId = result?.event.company.id ?? outcome?.event.company.id ?? event?.company.id ?? null;
  const level = useCompanyDifficulty(companyId);
  const pageClass = `page results-page company-colour ${colourClass(level)}`;

  if (outcome && !result) {
    return <OutcomePage outcome={outcome} personal={!!user} level={level} pageClass={pageClass} />;
  }

  if (!user || !result) {
    return (
      <div className={pageClass}>
        {event ? (
          <ResultsHero event={event} level={level} meta={null} />
        ) : (
          <header className="page-header glass page-hero">
            <a className="back-link" href="#/league" data-keep-scroll>← Home</a>
          </header>
        )}
        {!user && !signedOutNotScored ? (
          <section className="section glass panel">
            <SkeletonText lines={2} label="Loading your results" />
          </section>
        ) : !user ? (
          <section className="section glass panel">
            <p className="section-text">Sign in to see your results.</p>
            <button type="button" className="btn btn-primary" onClick={onOpenAuth}>
              Sign in
            </button>
          </section>
        ) : (
          <section className="section glass panel">
            {notice ? <p className="section-text">{notice}</p> : <SkeletonText lines={2} label="Loading your results" />}
            {notice && event && <a href={`#/event/${event.id}`}>Go to the company page</a>}
          </section>
        )}
        <SiteFooter />
      </div>
    );
  }

  const ev = result.event;
  return (
    <div className={pageClass}>
      <ResultsHero
        event={ev}
        level={level}
        meta={fill("resultsMeta", { season: ev.season_label, time: formatIst(result.lock_at) })}
      />

      {RIPPLE_ENABLED && <ResultsNight eventId={ev.id} metrics={result.metrics} score={result.event_score} />}

      <section className="section glass panel results-score" aria-label="Your score">
        <div className="results-score-label">Your score</div>
        <div className="results-score-value">{n(result.event_score)}</div>
        {/* Both lines in one column: they used to share one grid cell and overlap. */}
        <div className="results-score-notes">
          <p>{result.event_score_explanation}</p>
          {result.crowd_explanation && <p>{result.crowd_explanation}</p>}
          {/* A42 (7 Dec audit): a share card. Wording approved (2.36, phase 16 button). */}
          <ShareScore
            text={`I scored ${n(result.event_score)} on ${possessive(ev.company.name)} results. Stackly`}
            card={{
              kicker: "Stackly results night",
              title: ev.company.name,
              big: n(result.event_score),
              lines: [`${result.metrics.filter((m) => m.hit).length} of ${result.metrics.length} inside my range`, ev.season_label],
              marks: result.metrics.map((m) => (m.hit ? "hit" : m.beat_lazy ? "near" : "miss")),
            }}
          />
        </div>
      </section>

      <section className="section glass panel results-list-panel" aria-label="Score by number">
        <ul className="group results-list">
          {result.metrics.map((m, i) => (
            <MetricCard key={m.metric_key} m={m} index={i} />
          ))}
        </ul>
        {rupeeNote(result.metrics, ev.company.sector) && <p className="outcome-note">{rupeeNote(result.metrics, ev.company.sector)}</p>}
        <FinePrint>{LEAGUE_FOOTNOTE}</FinePrint>
      </section>

      <SiteFooter />
    </div>
  );
}

// A scored company for someone with no score here: what happened, no points.
function OutcomePage({
  outcome,
  personal,
  level,
  pageClass,
}: {
  outcome: EventOutcome;
  personal: boolean;
  level: Difficulty | null;
  pageClass: string;
}) {
  const ev = outcome.event;
  return (
    <div className={pageClass}>
      <ResultsHero event={ev} level={level} meta={resultsDateLine(ev)} />

      {personal && (
        <section className="section glass panel">
          <p className="section-text">{NO_FORECAST_LINE}</p>
        </section>
      )}

      <section className="section glass panel" aria-labelledby="outcome-title">
        <h2 className="section-title" id="outcome-title">
          What really happened
        </h2>
        {outcome.crowd_explanation && <p className="section-text">{outcome.crowd_explanation}</p>}
        <OutcomeList metrics={outcome.metrics} sector={ev.company.sector} />
        <FinePrint>{LEAGUE_FOOTNOTE}</FinePrint>
      </section>

      {/* R5 (master plan, wording approved at Stop 2): what to do next. */}
      <section className="section results-next" aria-labelledby="results-next-title">
        <h2 className="section-title" id="results-next-title">
          Keep practising
        </h2>
        <div className="hero-actions-main">
          {GAMES_ENABLED ? (
            <>
              <a className="btn btn-primary btn-arrow" href="#/play">
                Play a quick round
                <span className="btn-arrow-icon" aria-hidden="true" />
              </a>
              <a className="btn btn-secondary" href="#/practice">
                Practise past quarters
              </a>
            </>
          ) : (
            // 7 Dec: the card games are hidden (lib/features.ts).
            <a className="btn btn-primary btn-arrow" href="#/practice">
              Practise past quarters
              <span className="btn-arrow-icon" aria-hidden="true" />
            </a>
          )}
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}


function possessive(name: string): string {
  return name.endsWith("s") ? `${name}'` : `${name}'s`;
}

// "Copy for sharing" / "Copied" (approved in phase 16). The text holds no handle or school.
function ShareScore({ text, card }: { text: string; card: ShareCard }) {
  const [copied, setCopied] = useState(false);
  const [imaged, setImaged] = useState<string | null>(null);
  return (
    <p className="results-share">
      <span className="results-share-text">{text}</span>
      <button
        type="button"
        className="btn btn-secondary btn-compact"
        onClick={() => {
          if (RIPPLE_ENABLED) countEvent("share_results");
          navigator.clipboard
            ?.writeText(text)
            .then(() => {
              setCopied(true);
              toast.success("Copied", "Paste it anywhere to share your score.");
              window.setTimeout(() => setCopied(false), 1500);
            })
            .catch(() => toast.error("Couldn't copy", "Select the text and copy it instead."));
        }}
      >
        {copied ? (
          <>
            <span className="btn-tick" aria-hidden="true" />
            Copied
          </>
        ) : (
          "Copy for sharing"
        )}
      </button>
      {RIPPLE_ENABLED && (
        <button
          type="button"
          className="btn btn-primary btn-compact"
          onClick={async () => {
            countEvent("share_results");
            const how = await shareCardImage(card, "stackly-results.png", text);
            setImaged(how === "shared" ? "Shared" : how === "saved" ? "Image saved" : null);
          }}
        >
          {imaged ?? "Share as a picture"}
        </button>
      )}
    </p>
  );
}

// The page's header in the company's own colour and card material (the
// engraving and grain of the 3D card), like the Research top story.
function ResultsHero({ event, level, meta }: { event: EventSummary; level: Difficulty | null; meta: string | null }) {
  return (
    <header className="results-hero has-material">
      <TileMaterial />
      <DifficultyEdge label={level ? DIFFICULTY_LABEL[level] : null} />
      <a className="back-link" href="#/league" data-keep-scroll>← Home</a>
      {/* A41 (7 Dec audit): the season is said once, in the line under the name. */}
      <h1 className="results-hero-title">
        {event.company.name}
      </h1>
      {meta && <p className="results-hero-meta">{meta}</p>}
    </header>
  );
}
