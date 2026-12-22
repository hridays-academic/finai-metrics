import { useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  fetchRippleDay,
  fetchRippleStats,
  fetchRippleToday,
  type RippleDay,
  type RippleForwardIn,
  type RippleForwardResult,
  type RippleGuess,
  type RipplePlay,
  type RippleStats,
  type RippleToday,
  rippleFinish,
  rippleForward,
  rippleGuess,
  countEvent,
} from "../../lib/api";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { SOUND } from "../../lib/chip";
import { countryName, detectiveWorth, shareText } from "../../lib/ripple";
import { shareCardImage } from "../../lib/shareCard";
import { takeFirstRipple } from "../../lib/firstRipple";
import { formatDay } from "../../lib/leagueFormat";
import type { UserPublic } from "../../lib/types";
import RangeSlab from "../RangeSlab";
import ErrorState from "../ErrorState";
import SiteFooter from "../SiteFooter";
import { SkeletonRound } from "../Skeleton";
import RippleCanvas, { type Cue } from "./RippleCanvas";
import SinkBall from "./SinkBall";
import { COUNTRIES } from "./worldGrid";

// #/ripple (phase 18; vault: Areas/Ripple game plan). Work backwards from the
// clues to the event, then forecast three of its next ripples. One a day, the
// same for everyone; no timer, no streak. Every line here is DRAFT.
//
// #/ripple plays today's approved day. #/ripple?day=3 opens day 3: on
// production only once it is approved and its date has come; on a preview
// database any day, for checking (nothing is saved).

type Phase = "detective" | "found" | "forward" | "end";

const NOT_SAVED: Record<string, string> = {
  signed_out: "Sign in to keep your points.",
  consent_pending: "Nothing is saved until a parent or guardian agrees.",
  profile_required: "Choose a handle and your age group to keep your points.",
  terms_required: "Agree to the Terms to keep your points.",
  already_played: "You've played this Ripple already, so this one isn't saved.",
  preview: "Preview: this day isn't live, so nothing is saved.",
};

// Signed out, a past day is kept as played in this browser only, so each of
// the last 7 days plays once (signed in, the server keeps it).
const PLAYED_KEY = "stackly-ripple-played";
export function playedHere(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(PLAYED_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
  } catch {
    return [];
  }
}
function markPlayedHere(n: number) {
  try {
    localStorage.setItem(PLAYED_KEY, JSON.stringify([...new Set([...playedHere(), n])].slice(-30)));
  } catch {
    /* private mode: nothing kept */
  }
}

function dayParam(): number | null {
  const m = /[?&]day=(\d+)/.exec(window.location.hash);
  return m ? Number(m[1]) : null;
}

export default function RipplePage({ user, onOpenAuth }: { user: UserPublic | null; onOpenAuth: () => void }) {
  const [day, setDay] = useState<RippleDay | null>(null);
  const [none, setNone] = useState<RippleToday | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hash, setHash] = useState(() => window.location.hash);
  const [hints] = useState(takeFirstRipple);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const n = dayParam();
    setDay(null);
    setNone(null);
    (n ? Promise.resolve({ n } as RippleToday) : fetchRippleToday())
      .then((t) => {
        if (t.n === null) {
          if (!cancelled) setNone(t);
          return;
        }
        return fetchRippleDay(t.n).then((d) => !cancelled && setDay(d));
      })
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "We couldn't load today's Ripple."));
    return () => {
      cancelled = true;
    };
  }, [user?.id, hash]);

  return (
    <div className="page ripple-page">
      <header className="ripple-head">
        <h1 className="ripple-title pixel-display">Ripple{day?.number ? ` #${day.number}` : ""}</h1>
        <p className="ripple-line">One real event sent ripples around the world. Find it from the clues, then forecast what it did next.</p>
        <p className="ripple-when">New Ripple at midnight, India time.</p>
        {hints && (
          // Phase 19: a first visit lands here; two one-line hints, no guide wall. DRAFT.
          <ul className="ripple-hints">
            <li>Each clue lights up a country on the map. Pick the event that links them.</li>
            <li>Then forecast three things it changed. Fewer clues, more points.</li>
          </ul>
        )}
      </header>
      {error && <ErrorState message={error} />}
      {none && <NoRippleToday today={none} signedIn={!!user} />}
      {!day && !none && !error && <SkeletonRound label="Loading today's Ripple" numbers={2} />}
      {day && <RippleGame key={day.n} day={day} user={user} onOpenAuth={onOpenAuth} />}
      <SiteFooter />
    </div>
  );
}

// A day with no approved Ripple: the line, Practice, and the last 7 days.
function NoRippleToday({ today, signedIn }: { today: RippleToday; signedIn: boolean }) {
  const here = playedHere();
  const past = today.archive ?? [];
  return (
    <section className="section ripple-none" aria-labelledby="ripple-none-title">
      <h2 className="ripple-step pixel-display" id="ripple-none-title">
        No Ripple today
      </h2>
      <p className="section-text">There's no Ripple today yet. Practice is open in the meantime.</p>
      <a className="btn btn-secondary" href="#/practice">
        Practice
      </a>
      {today.preview_n && (
        // Preview databases only.
        <a className="btn btn-primary" href={`#/ripple?day=${today.preview_n}`}>
          Play a preview
        </a>
      )}
      {past.length > 0 && (
        <div className="ripple-past">
          <h3 className="section-title">The last 7 days</h3>
          <p className="section-text">Each one plays once, for no points.</p>
          <ul className="ripple-past-list">
            {past.map((d) => {
              const played = signedIn ? d.played : d.played || here.includes(d.n);
              return (
                <li key={d.n}>
                  {played && !signedIn ? (
                    <span className="ripple-past-item is-played">
                      <span className="pixel-display">Ripple #{d.number}</span> <span>{formatDay(d.date, false)}</span> <span>Played</span>
                    </span>
                  ) : (
                    <a className={`ripple-past-item ${played ? "is-played" : ""}`} href={`#/ripple?day=${d.n}`}>
                      <span className="pixel-display">Ripple #{d.number}</span> <span>{formatDay(d.date, false)}</span>
                      {played && <span>Played</span>}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function RippleGame({ day, onOpenAuth }: { day: RippleDay; user?: UserPublic | null; onOpenAuth: () => void }) {
  const [phase, setPhase] = useState<Phase>(day.played ? "end" : "detective");
  const [shown, setShown] = useState(day.played?.clues_shown ?? 1);
  const [wrong, setWrong] = useState<number[]>([]);
  const [found, setFound] = useState<{ card: number; guess: RippleGuess } | null>(null);
  const [fwd, setFwd] = useState(0);
  const [answers, setAnswers] = useState<RippleForwardIn[]>([]);
  const [results, setResults] = useState<RippleForwardResult[]>([]);
  const [tapped, setTapped] = useState<string | null>(null);
  const [direction, setDirection] = useState<"up" | "down" | null>(null);
  const [range, setRange] = useState<[number, number] | null>(null);
  const [play, setPlay] = useState<RipplePlay | null>(day.played);
  const [busy, setBusy] = useState(false);
  const [cue, setCue] = useState<Cue>({ kind: day.played ? "replay" : "clue", id: 1, country: day.clues[0].country } as Cue);
  const next = (c: Omit<Cue, "id">) => setCue((old) => ({ ...c, id: old.id + 1 }) as Cue);
  const liveRef = useRef<HTMLParagraphElement>(null);

  const clues = day.clues.slice(0, shown);
  const lit = clues.map((c) => c.country);
  const q = day.forward[fwd];
  const result = results.find((r) => r.index === fwd) ?? null;

  const started = useRef(false);
  async function pick(card: number) {
    if (busy || wrong.includes(card) || found) return;
    if (!started.current) {
      started.current = true;
      countEvent("ripple_start");
    }
    setBusy(true);
    try {
      const g = await rippleGuess(day.n, card);
      if (g.right) {
        setFound({ card, guess: g });
        setPhase("found");
        next({ kind: "found" });
      } else {
        setWrong((w) => [...w, card]);
      }
    } finally {
      setBusy(false);
    }
  }

  function moreClue() {
    if (shown >= 5) return;
    setShown(shown + 1);
    next({ kind: "clue", country: day.clues[shown].country } as Omit<Cue, "id">);
  }

  async function lockIn() {
    const body: RippleForwardIn =
      q.kind === "map" ? { index: fwd, country: tapped } : q.kind === "updown" ? { index: fwd, direction } : { index: fwd, low: range?.[0], high: range?.[1] };
    setBusy(true);
    try {
      const r = await rippleForward(day.n, body);
      setAnswers((a) => [...a.filter((x) => x.index !== fwd), body]);
      setResults((rs) => [...rs.filter((x) => x.index !== fwd), r]);
      if (r.points >= 100) SOUND.hit();
      next({ kind: "still" });
    } finally {
      setBusy(false);
    }
  }

  async function nextQuestion() {
    if (fwd < 2) {
      setFwd(fwd + 1);
      next({ kind: "still" });
      return;
    }
    setBusy(true);
    try {
      const out = await rippleFinish(day.n, { clues_shown: shown, wrong_cards: wrong, found_card: found!.card, answers });
      if (day.archive) markPlayedHere(day.n);
      countEvent("ripple_finish");
      setPlay(out);
      setPhase("end");
      next({ kind: "replay" });
    } finally {
      setBusy(false);
    }
  }

  // What the map shows for the map question once answered.
  const mapResult = results.find((r) => day.forward[r.index].kind === "map");
  const mapAnswerId = useMemo(() => (mapResult ? answerIdFromName(mapResult.answer) : null), [mapResult]);
  const missIds = phase === "forward" && q.kind === "map" && tapped && tapped !== mapAnswerId && result ? [tapped] : [];
  // Your hits flash gold in the end replay: the map answer, when your tap scored.
  const goldIds = mapAnswerId && mapResult && (phase === "end" ? mapResult.points > 0 : phase === "forward" && !!result && q.kind === "map") ? [mapAnswerId] : [];

  useEffect(() => {
    if (liveRef.current && phase === "detective") liveRef.current.textContent = `Clue ${shown}: ${day.clues[shown - 1].text}`;
  }, [shown, phase, day.clues]);

  return (
    <div className="ripple-game">
      {day.preview && <p className="ripple-preview" role="note">{NOT_SAVED.preview}</p>}
      {day.archive && !day.played && (
        <p className="ripple-preview" role="note">
          A past day: it plays once, for no points.
        </p>
      )}
      <div className="ripple-stage">
        <RippleCanvas
          event={phase === "detective" ? null : { lat: day.event_lat, lon: day.event_lon }}
          lit={lit}
          gold={goldIds}
          miss={missIds}
          cue={cue}
          onTap={phase === "forward" && q.kind === "map" && !result ? setTapped : undefined}
          label={
            phase === "detective"
              ? `World map. Lit up: ${clues.map((c) => c.country_name ?? "around the world").join(", ")}.`
              : "World map with the event's ripples."
          }
        />
      </div>
      <p className="visually-hidden" aria-live="polite" ref={liveRef} />

      {phase === "detective" && (
        <section className="ripple-panel" aria-labelledby="ripple-detective">
          <h2 className="ripple-step pixel-display" id="ripple-detective">
            Find the event
          </h2>
          <p className="ripple-worth">Worth {detectiveWorth(shown, wrong.length)} points now.</p>
          <ol className="ripple-clues">
            {clues.map((c, i) => (
              <li key={i}>
                <span className="ripple-clue-label pixel-display">Clue {i + 1}</span>
                <span className="ripple-clue-where">{c.country_name ?? "Around the world"}</span>
                <span className="ripple-clue-text">{c.text}</span>
                <a className="ripple-source" href={c.source} target="_blank" rel="noopener noreferrer">
                  Source<span className="visually-hidden"> for clue {i + 1} (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ol>
          <ul className="ripple-cards">
            {day.cards.map((text, i) => {
              const out = wrong.includes(i);
              return (
                <li key={i}>
                  <button type="button" className={`ripple-card ${out ? "is-wrong" : ""}`} disabled={out || busy} onClick={() => pick(i)} aria-label={out ? `${text}: not it` : text}>
                    <span>{text}</span>
                    {out && <SinkBall />}
                  </button>
                </li>
              );
            })}
          </ul>
          {shown < 5 && (
            <button type="button" className="btn btn-secondary" onClick={moreClue}>
              Next clue
            </button>
          )}
        </section>
      )}

      {found && phase !== "end" && (
        <section className="ripple-panel ripple-found" aria-labelledby="ripple-found">
          <h2 className="ripple-step pixel-display" id="ripple-found">
            Found it
          </h2>
          <p className="ripple-event">{found.guess.event}</p>
          <p className="section-text">{found.guess.reveal}</p>
          <a className="ripple-source" href={found.guess.event_source ?? "#"} target="_blank" rel="noopener noreferrer">
            Source
          </a>
          {phase === "found" && (
            <button type="button" className="btn btn-primary" onClick={() => setPhase("forward")}>
              Forecast what happened next
            </button>
          )}
        </section>
      )}

      {phase === "forward" && (
        <section className="ripple-panel" aria-labelledby="ripple-forward">
          <h2 className="ripple-step pixel-display" id="ripple-forward">
            Ripple {fwd + 1} of 3
          </h2>
          <p className="ripple-question">{q.question}</p>
          {q.kind === "map" && (
            <p className="section-text">
              {tapped ? `Your pick: ${countryName(tapped)}` : "Tap a country on the map."}
            </p>
          )}
          {q.kind === "updown" && (
            <div className="ripple-updown" role="group" aria-label="Up or down">
              {(["up", "down"] as const).map((d) => (
                <button key={d} type="button" className={`btn ${direction === d ? "btn-primary" : "btn-secondary"}`} aria-pressed={direction === d} disabled={!!result} onClick={() => setDirection(d)}>
                  {d === "up" ? "Up" : "Down"}
                </button>
              ))}
            </div>
          )}
          {q.kind === "range" && (
            <RangeSlab
              label={q.question}
              unit={q.unit ?? ""}
              domain={[q.min ?? 0, q.max ?? 100]}
              value={range}
              onChange={setRange}
              disabled={!!result}
              result={result ? parseFloat(result.answer) : null}
            />
          )}
          {!result ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || (q.kind === "map" ? !tapped : q.kind === "updown" ? !direction : !range)}
              onClick={lockIn}
            >
              Lock in
            </button>
          ) : (
            <div className="ripple-result">
              <p className="ripple-points pixel-display">+{result.points}</p>
              <p className="section-text">{result.explain}</p>
              <a className="ripple-source" href={result.source} target="_blank" rel="noopener noreferrer">
                Source
              </a>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={nextQuestion}>
                {fwd < 2 ? "Next ripple" : "See your day"}
              </button>
            </div>
          )}
        </section>
      )}

      {phase === "end" && play && <RippleEnd day={day} play={play} onOpenAuth={onOpenAuth} />}
    </div>
  );
}

// The server names the map answer; the map needs its code.
function answerIdFromName(name: string): string | null {
  return COUNTRIES.find(([, n]) => n === name)?.[0] ?? null;
}

function RippleEnd({ day, play, onOpenAuth }: { day: RippleDay; play: RipplePlay; onOpenAuth: () => void }) {
  const [count, setCount] = useState(() => (prefersReducedMotion() ? play.total : 0));
  const [stats, setStats] = useState<RippleStats | null>(null);
  const [copied, setCopied] = useState(false);
  const [imaged, setImaged] = useState<string | null>(null);
  const text = shareText(day.number ?? day.n, play.clues_shown, play.forward, play.total);
  async function shareImage() {
    countEvent("share_ripple");
    const how = await shareCardImage(
      {
        kicker: "Stackly Ripple",
        title: `#${day.number ?? day.n}`,
        big: String(play.total),
        bigOf: " / 500",
        lines: [`Found in ${play.clues_shown === 1 ? "1 clue" : `${play.clues_shown} clues`}`, "Can you find it in fewer?"],
        marks: play.forward.map((p) => (p >= 100 ? "hit" : p > 0 ? "near" : "miss")),
      },
      `stackly-ripple-${day.number ?? day.n}.png`,
      text
    );
    setImaged(how === "shared" ? "Shared" : how === "saved" ? "Image saved" : null);
  }

  // The total counts up once (under 4 seconds), and a tap skips it.
  useEffect(() => {
    if (count >= play.total) return;
    const start = performance.now();
    const dur = Math.min(2200, 600 + play.total * 3);
    let raf = 0;
    let lastTick = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const v = Math.round(play.total * (1 - (1 - t) ** 3));
      setCount(v);
      if (now - lastTick > 120) {
        SOUND.tick();
        lastTick = now;
      }
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchRippleStats(day.n).then(setStats).catch(() => setStats(null));
  }, [day.n]);

  return (
    <section className="ripple-panel ripple-end" aria-labelledby="ripple-end">
      <h2 className="ripple-step pixel-display" id="ripple-end">
        Your day
      </h2>
      <button type="button" className="ripple-total pixel-display" onClick={() => setCount(play.total)} aria-label={`${play.total} of 500 points`}>
        {count}
        <span className="ripple-total-of"> / 500</span>
      </button>
      <dl className="ripple-breakdown">
        <div>
          <dt>Finding the event</dt>
          <dd>
            {play.detective} ({play.clues_shown === 1 ? "1 clue" : `${play.clues_shown} clues`}
            {play.wrong_cards ? `, ${play.wrong_cards} wrong` : ""})
          </dd>
        </div>
        {play.forward.map((p, i) => (
          <div key={i}>
            <dt>Ripple {i + 1}</dt>
            <dd>{p}</dd>
          </div>
        ))}
      </dl>
      {play.saved && play.archive && <p className="section-text">Saved. Past days score no points.</p>}
      {play.saved && !play.archive && play.points_balance !== null && (
        <p className="section-text">Saved. You have {play.points_balance} points.</p>
      )}
      {!play.saved && play.not_saved_reason && (
        <p className="section-text">
          {NOT_SAVED[play.not_saved_reason] ?? ""}{" "}
          {play.not_saved_reason === "signed_out" && (
            <button type="button" className="link-button" onClick={onOpenAuth}>
              Sign in
            </button>
          )}
        </p>
      )}
      <div className="ripple-share">
        <pre className="ripple-share-text">{text}</pre>
        <button
          type="button"
          className="btn btn-secondary btn-compact"
          onClick={() => {
            countEvent("share_ripple");
            navigator.clipboard?.writeText(text).then(() => setCopied(true)).catch(() => {});
          }}
        >
          {copied ? "Copied" : "Copy for sharing"}
        </button>
        <button type="button" className="btn btn-primary btn-compact" onClick={shareImage}>
          {imaged ?? "Share as a picture"}
        </button>
      </div>
      {stats && (
        <div className="ripple-stats">
          <h3 className="section-title">How everyone did</h3>
          <p className="section-text">
            {stats.players} players. Average {stats.average} points.
          </p>
          <ul className="ripple-found-bars">
            {stats.found_on_clue.map((n, i) => (
              <li key={i}>
                <span>Clue {i + 1}</span>
                <span className="ripple-bar" style={{ width: `${(n / Math.max(1, stats.players)) * 100}%` }} />
                <span>{n}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="ripple-when">
        New Ripple at midnight, India time.{day.date ? ` This was the Ripple for ${formatDay(day.date, false)}.` : ""}
      </p>
    </section>
  );
}
