import { getFlightSpeed, getSeat, setFlightSpeed, setSeat } from "../../lib/rise";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  countEvent,
  fetchSkylineDay,
  fetchSkylineStats,
  fetchSkylineStreet,
  fetchSkylineToday,
  fetchSkylineTurn,
  skylineAnswer,
  skylineFinish,
  skylineReady,
  skylineTry,
  type SkylineAnswerIn,
  type SkylineBrief,
  type SkylineDay,
  type SkylineFinishIn,
  type SkylineHouse,
  type SkylinePlay,
  type SkylineReady,
  type SkylineResult,
  type SkylineToday,
  type SkylineTry,
} from "../../lib/api";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { ON_PREVIEW_HOST } from "../../lib/features";
import { BUILDING_LOW, BUILDING_NAMES, buildingFor, clockLeft, LEVEL_MAX, markPlayedHere, MAX_DAY, setForcedStills, shareText, stillUrl, useNoClock, forcedStills } from "../../lib/skyline";
import { formatDay } from "../../lib/leagueFormat";
import { getMotion, getSound, setMotion, setSound } from "../../lib/prefs";
import { toast } from "../../lib/toast";
import { SOUND } from "../../lib/chip";
import { SKY_SOUND } from "../../lib/skySound";
import { CLOCK_EVENT, clockText, setClockOverride, setTurnLive } from "../../lib/skyClock";
import type { UserPublic } from "../../lib/types";
import RangeSlab from "../RangeSlab";
import ErrorState from "../ErrorState";
import SiteFooter from "../SiteFooter";
import ActionButton from "../ActionButton";
import { announcePoints } from "../Header";
import Stage, { type StageHandle } from "./Stage";
import { FirstStill } from "./WorldBack";
import Pieces, { planSentence } from "./Pieces";
import ResultBar from "./ResultBar";
import BestAnswers from "./BestAnswers";
import CompanyCard from "./CompanyCard";
import IdeasCard, { IDEAS_TITLE, IdeasList } from "./IdeasCard";
import RiseWord from "./RiseWord";
import TypedAnswer from "./TypedAnswer";
import TierMark from "./TierMark";
import YearRoll from "./YearRoll";
import { shareSkyline } from "./shareSkyline";
import { STAGE_NAMES, stageAfter, type BuildOpts } from "./voxels";

// #/skyline (phase 22; vault: Areas/Phase 22 prompt). Live the real life of a
// mystery company, from its first stall to a family fortune, and work out
// who it is. Five turns, about three minutes. Every line here is DRAFT.
// Phase 33: the daily game is five everyday questions, each about one idea
// from economics or business ("ideas" below): no company, no years, nothing
// covered. The days about a company are kept and work as before.
//
// #/skyline plays today's approved day; #/skyline?day=2 opens day 2 (on
// production only once approved and dated; on a preview database any day,
// saving nothing).

const CLOCK = 30;

const NOT_SAVED: Record<string, string> = {
  signed_out: "Sign in to keep your points and your building.",
  consent_pending: "Nothing is saved until a parent or guardian agrees.",
  profile_required: "Choose a handle and your age group to keep your points.",
  terms_required: "Agree to the Terms to keep your points.",
  already_played: "You've played this day already, so this one isn't saved.",
  preview: "Preview: this day isn't live, so nothing is saved.",
};

function dayParam(): number | null {
  const m = /[?&]day=(\d+)/.exec(window.location.hash);
  return m ? Number(m[1]) : null;
}

export default function SkylinePage({ user, onOpenAuth }: { user: UserPublic | null; onOpenAuth: () => void }) {
  const [today, setToday] = useState<SkylineToday | null>(null);
  const [day, setDay] = useState<SkylineDay | null>(null);
  const [none, setNone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hash, setHash] = useState(() => window.location.hash);
  const [round, setRound] = useState(0); // the test tools' "replay from the start"
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const asked = dayParam();
    // The day and the 3D code come at the same time as today's number, not after it.
    if (!forcedStills()) void import("../world/engine").catch(() => {});
    const early = asked !== null ? fetchSkylineDay(asked) : null;
    early?.catch(() => {});
    fetchSkylineToday()
      .then((t) => {
        if (cancelled) return;
        setToday(t);
        const n = asked ?? t.n ?? t.preview_n ?? null;
        if (n === null) {
          setDay(null);
          setNone(true);
          return;
        }
        return (early ?? fetchSkylineDay(n)).then((d) => {
          if (cancelled) return;
          setNone(false);
          setDay(d);
        });
      })
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "We couldn't load today's Skyline."));
    return () => {
      cancelled = true;
    };
  }, [user?.id, hash]);

  const tools = !!today?.test_tools && ON_PREVIEW_HOST;
  return (
    <div className="page sky-page">
      {error && <ErrorState message={error} />}
      {none && (
        <section className="section sky-none">
          <h1 className="sky-title">Skyline</h1>
          <p className="section-text">There's no Skyline today yet. A new one starts at midnight, India time.</p>
        </section>
      )}
      {!day && !none && !error && (
        <div className="sky-game" aria-busy="true" aria-label="Loading today's Skyline">
          <FirstStill />
          <div className="sky-stage sky-loading-stage" />
          <div className="sky-panel g-panel">
            <div className="sky-loading" />
          </div>
        </div>
      )}
      {day && <SkylineGame key={`${day.n}:${round}`} day={day} user={user} onOpenAuth={onOpenAuth} tools={tools} onReplay={() => setRound((r) => r + 1)} days={today?.preview_days ?? []} />}
      {(day || none || error) && <SiteFooter />}
    </div>
  );
}

type Step = "intro" | "brief" | "play" | "result" | "moving" | "finishing" | "end";
type Answer = SkylineFinishIn["answers"][number];
/** The turn being played, kept in this tab only: which one, what the server sent, and when its clock runs out. */
interface LiveTurn {
  t: number;
  ready: SkylineReady;
  deadline: number | null;
}
/** The ending: the camera settles and the cloth drops, the company card, then the score. */
type EndPhase = "show" | "card" | "open";

function SkylineGame({ day, user, onOpenAuth, tools, onReplay, days }: { day: SkylineDay; user: UserPublic | null; onOpenAuth: () => void; tools: boolean; onReplay: () => void; days: number[] }) {
  const stage = useRef<StageHandle>(null);
  const noClock = useNoClock();
  // Phase 25: typed days (one question, a typed answer) live in the 3D world.
  const typed = day.kinds.includes("typed");
  const ideas = day.format === "ideas";
  const turns = day.turns;
  // The result is still playing: the camera rises, the panel steps aside, a tap skips it.
  const [effect, setEffect] = useState<{ tier: number; key: number; quiet?: boolean } | null>(null);
  const [step, setStep] = useState<Step>(day.played ? "end" : "intro");
  const [t, setT] = useState(1);
  const [brief, setBrief] = useState<SkylineBrief | null>(null);
  const [ready, setReady] = useState<SkylineReady | null>(null);
  const [pick, setPick] = useState<{ what: string | null; how: string | null }>({ what: null, how: null });
  const [range, setRange] = useState<[number, number] | null>(null);
  const [results, setResults] = useState<SkylineResult[]>([]);
  // Phase 26 (typed days): the hidden level the building shows, 0 to 25. It
  // only goes up; the server says how far each answer moves it.
  const [grown, setGrown] = useState(0);
  const answers = useRef<Answer[]>([]);
  const [left, setLeft] = useState<number | null>(null);
  const deadline = useRef<number | null>(null);
  const [play, setPlay] = useState<SkylinePlay | null>(day.played);
  const [busy, setBusy] = useState(false);
  const [away, setAway] = useState(false);
  const [mode, setMode] = useState<"3d" | "stills">("3d");
  const [ending, setEnding] = useState<EndPhase>("show");
  const live = useRef<HTMLParagraphElement>(null);
  const hiddenAt = useRef<number | null>(null);
  const tiers = results.map((r) => r.tier);
  const year = brief?.year ?? day.start_year;
  const last = typed ? turns - 1 : 5;
  const built = step === "end" ? last : step === "moving" ? t : t - 1;
  const initial = useMemo<BuildOpts>(
    () => (day.played ? stageAfter(day.trade, day.played.tiers, last, 2020) : stageAfter(day.trade, [], 0, day.start_year)),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const say = (text: string) => {
    if (live.current) live.current.textContent = text;
  };
  const levelAfter = (rs: SkylineResult[]) => Math.min(LEVEL_MAX, rs.reduce((a, r) => a + (r.level_move ?? 0), 0));
  const featuresOf = (rs: SkylineResult[]) => [1, 2, 3, 4, 5].map((q) => rs.find((r) => r.t === q)?.tier ?? null);

  // Phase 26: a refresh mid-game keeps the day (this tab only, on this device; nothing is sent).
  // Phase 27: and the turn in play with its clock, so a refresh gives no extra time.
  const runKey = `stackly-skyline-run-${day.n}`;
  const inPlay = useRef<LiveTurn | null>(null);
  const kept = useRef<{ results: SkylineResult[]; grown: number }>({ results: [], grown: 0 });
  const keep = (rs: SkylineResult[], level: number) => {
    if (!typed) return;
    kept.current = { results: rs, grown: level };
    try {
      sessionStorage.setItem(runKey, JSON.stringify({ results: rs, answers: answers.current, grown: level, live: inPlay.current }));
    } catch {
      // no storage here: a refresh starts the day again
    }
  };
  const keepTurn = (turn: LiveTurn | null) => {
    inPlay.current = turn;
    keep(kept.current.results, kept.current.grown);
  };
  useEffect(() => {
    if (!typed || day.played) return;
    let saved: { results: SkylineResult[]; answers: Answer[]; grown: number; live?: LiveTurn | null } | null = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(runKey) ?? "null");
    } catch {
      saved = null;
    }
    const back = saved?.live ?? null;
    if (!saved || (!saved.results?.length && !back)) {
      stage.current?.world?.({ level: 0, features: [null, null, null, null, null], tiers: [] });
      return;
    }
    const rs = saved.results ?? [];
    answers.current = saved.answers ?? [];
    setResults(rs);
    const level = levelAfter(rs);
    setGrown(level);
    stage.current?.world?.({ level, features: featuresOf(rs), tiers: rs.map((r) => r.tier) });
    kept.current = { results: rs, grown: level };
    if (back && back.t === rs.length + 1) {
      // The same turn, the same clock: it kept going during the refresh.
      inPlay.current = back;
      void goTurn(back.t, undefined, back);
    } else if (rs.length >= turns) void finish();
    else void goTurn(rs.length + 1);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Turns ----------

  const goTurn = useCallback(
    async (n: number, pre?: SkylineBrief, back?: LiveTurn) => {
      setT(n);
      stage.current?.retry?.();
      setReady(null);
      setPick({ what: null, how: null });
      setRange(null);
      setLeft(null);
      deadline.current = null;
      setStep("brief");
      if (pre) setBrief(pre);
      else {
        setBrief(null);
        try {
          setBrief(await fetchSkylineTurn(day.n, n));
          if (back) {
            setReady(back.ready);
            deadline.current = back.deadline;
            if (back.deadline !== null) setLeft(Math.max(0, Math.ceil((back.deadline - Date.now()) / 1000)));
            setStep("play");
          }
        } catch {
          toast.error("The next turn didn't load", "Check your connection and try again.", () => void goTurn(n, undefined, back));
        }
      }
    },
    [day.n]
  );

  // The panels' day and night never switch while a turn runs (phase 26).
  useEffect(() => setTurnLive(step === "play"), [step]);
  useEffect(() => () => setTurnLive(false), []);

  function start() {
    countEvent("skyline_start");
    void goTurn(1);
  }

  async function onReady() {
    try {
      const r = await skylineReady(day.n, t, !noClock);
      setReady(r);
      setStep("play");
      if (r.clock) deadline.current = Date.now() + CLOCK * 1000;
      if (typed) keepTurn({ t, ready: r, deadline: deadline.current });
      if (r.clock) {
        setLeft(CLOCK);
        stage.current?.setLamp(1, false);
        say(`${CLOCK} seconds. The pieces are ready.`);
      } else {
        say("The pieces are ready. Take your time.");
      }
    } catch {
      toast.error("That didn't go through", "Nothing was counted. Try again.", () => void onReady());
      return false;
    }
  }

  // The clock: the server holds the start; here the lamp dims, with a number beside it.
  useEffect(() => {
    if (step !== "play" || deadline.current === null) return;
    const id = window.setInterval(() => {
      const ms = clockLeft(deadline.current, locking.current);
      if (ms === null) return;
      const s = Math.max(0, Math.ceil(ms / 1000));
      setLeft((old) => {
        if (old !== s) {
          stage.current?.setLamp(s / CLOCK, s <= 5);
          if (s === 10) say("10 seconds left.");
        }
        return s;
      });
      if (ms <= 0) {
        window.clearInterval(id);
        if (hiddenAt.current !== null) setAway(true);
        void lockIn(true);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Phase 23: during a turn the phone's tab bar steps aside, so the whole
  // turn fits one screen.
  useEffect(() => {
    // On a phone the top bar steps aside too, except while you read the question.
    const on = step === "brief" || step === "play" || step === "result" || step === "moving";
    const root = document.documentElement;
    if (on) root.dataset.skyTurn = step === "brief" ? "ready" : "on";
    else delete root.dataset.skyTurn;
    return () => {
      delete root.dataset.skyTurn;
    };
  }, [step]);

  // Phase 23: bring the turn into view. Ready screen (any size) and the
  // computer's turn: the title sits under the top bar, unless everything
  // already fits. A phone's turn: back to the top, where the whole turn fits
  // one screen. The result on a computer: scrolled into view if it's hidden.
  useEffect(() => {
    if ((step !== "brief" && step !== "play" && step !== "result") || !brief) return;
    const desk = !!window.matchMedia?.("(min-width: 1024px)").matches;
    const box = document.querySelector<HTMLElement>(".app-shell-content");
    const bar = document.querySelector<HTMLElement>(".app-header")?.getBoundingClientRect().bottom ?? 64;
    const smooth = prefersReducedMotion() ? "auto" : "smooth";
    const id = window.requestAnimationFrame(() => {
      if (!box) return;
      if (step === "play" && !desk) {
        if (box.scrollTop > 0) box.scrollTo({ top: 0, behavior: "auto" });
        return;
      }
      if (step === "result") {
        if (!desk) return;
        const el = document.querySelector<HTMLElement>(".sky-result");
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.bottom <= window.innerHeight - 8 && r.top >= bar) return;
        box.scrollBy({ top: Math.min(r.top - bar - 16, r.bottom - window.innerHeight + 24), behavior: smooth });
        return;
      }
      const title = document.getElementById("sky-turn-title");
      const last = document.querySelector<HTMLElement>(step === "brief" ? ".sky-turn .btn-play" : ".sky-lock") ?? title;
      if (!title || !last) return;
      const top = title.getBoundingClientRect().top;
      if (top >= bar + 8 && last.getBoundingClientRect().bottom <= window.innerHeight - 8) return;
      box.scrollBy({ top: top - bar - 16, behavior: step === "play" ? "auto" : smooth });
    });
    return () => window.cancelAnimationFrame(id);
  }, [step, brief?.t]); // eslint-disable-line react-hooks/exhaustive-deps

  // Phase 25: on phones, how much of the screen the keyboard takes, so the
  // question, clock, box and a slice of the building stay above it.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!typed || !vv) return;
    const root = document.documentElement;
    const on = () => {
      if (!root.dataset.kbTest) root.style.setProperty("--kb", `${Math.max(0, Math.round(window.innerHeight - vv.height))}px`);
      // The turn is laid out to fit above the keyboard, so undo the browser's
      // scroll towards the box once the layout has settled.
      window.setTimeout(() => {
        const box = document.querySelector<HTMLElement>(".app-shell-content");
        const phone = !window.matchMedia?.("(min-width: 1024px)").matches;
        if (phone && box && box.scrollTop > 0 && document.querySelector(".sky-game.step-play")) box.scrollTo({ top: 0, behavior: "auto" });
        if (vv.offsetTop > 0) window.scrollTo(0, 0);
      }, 250);
    };
    on();
    vv.addEventListener("resize", on);
    return () => {
      vv.removeEventListener("resize", on);
      if (!root.dataset.kbTest) root.style.removeProperty("--kb");
    };
  }, [typed]);

  // Leaving the app pauses nothing; coming back shows a kind message.
  useEffect(() => {
    const on = () => {
      if (document.hidden) hiddenAt.current = Date.now();
      else hiddenAt.current = null;
    };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  const locking = useRef(false);
  async function lockIn(timeUp = false) {
    if (!ready || locking.current) return false;
    locking.current = true;
    const kind = brief?.kind ?? "move";
    if (kind === "typed") {
      // Time ran out: the turn closes with nothing accepted.
      deadline.current = null;
      try {
        const r = await skylineTry(day.n, t, { clock: ready.clock, game: ready.game });
        if (r.result) scored(r.result, { t, timed_out: true });
        if (timeUp) say(ideas ? "Time." : "Time. The story carries on.");
      } catch {
        toast.error("That didn't go through", "Try again.", () => void lockIn(timeUp));
      } finally {
        locking.current = false;
      }
      return;
    }
    const joined = kind === "move" ? !!(pick.what && pick.how) : !!range;
    const body: SkylineAnswerIn = { clock: ready.clock };
    if (joined && kind === "move") Object.assign(body, { what: pick.what, how: pick.how });
    if (joined && kind === "call") Object.assign(body, { low: range![0], high: range![1] });
    deadline.current = null;
    try {
      const r = await skylineAnswer(day.n, t, body);
      answers.current = [...answers.current.filter((a) => a.t !== t), { ...body, clock: undefined, t, timed_out: r.tier === 4 }];
      setResults((rs) => [...rs.filter((x) => x.t !== t), r]);
      setStep("result");
      stage.current?.setLamp(1, false);
      if (r.tier === 0) SOUND.hit();
      void stage.current?.radiance(r.tier);
      if (timeUp) say(joined ? "Time. Your plan was locked in." : "Time. The story carries on.");
    } catch {
      toast.error("Your answer didn't go through", "Your pick is still here. Try again.", () => void lockIn(timeUp));
      return false;
    } finally {
      locking.current = false;
    }
  }

  // ---------- Typed turns (phase 25) ----------

  function scored(r: SkylineResult, sent: Answer) {
    answers.current = [...answers.current.filter((a) => a.t !== t), sent];
    setResults((rs) => [...rs.filter((x) => x.t !== t), r]);
    setStep("result");
    stage.current?.setLamp(1, false);
    const rs = [...results.filter((x) => x.t !== r.t), r];
    const level = Math.max(grown, levelAfter(rs));
    setEffect({ tier: r.tier, key: Date.now() });
    // The building grows now, as part of the result; Next only moves on.
    void Promise.resolve(stage.current?.result?.(r.t, r.tier, level, quiet)).finally(() => setEffect(null));
    setGrown(level);
    inPlay.current = null;
    keep(rs, level);
  }

  /** The camera is above the clouds: the 100's word begins. */
  const quiet = () => setEffect((e) => e && { ...e, quiet: true });

  async function typedTry(body: SkylineAnswerIn): Promise<SkylineTry | null> {
    if (!ready || locking.current) return null;
    locking.current = true;
    // The clock pauses while an answer is being checked.
    const pausedAt = Date.now();
    try {
      const r = await skylineTry(day.n, t, { ...body, clock: ready.clock, game: ready.game });
      if (r.status === "scored" && r.result) {
        deadline.current = null;
        scored(r.result, { t, text: body.text ?? null, pick: body.pick ?? null, timed_out: r.result.tier === 4 });
      }
      return r;
    } catch {
      toast.error("Your answer didn't go through", "It's still in the box. Try again.");
      return null;
    } finally {
      if (deadline.current !== null) {
        deadline.current += Date.now() - pausedAt;
        if (inPlay.current) keepTurn({ ...inPlay.current, deadline: deadline.current });
      }
      locking.current = false;
    }
  }

  function skipEffects() {
    stage.current?.skip();
    setEffect(null);
  }

  async function next() {
    if (busy) return;
    skipEffects();
    if (typed && t >= turns) {
      void finish();
      return;
    }
    if (typed) {
      setAway(false);
      void goTurn(t + 1);
      return;
    }
    const nextYear = t < turns ? null : year;
    setBusy(true);
    let pre: SkylineBrief | undefined;
    try {
      if (t < turns) pre = await fetchSkylineTurn(day.n, t + 1);
    } catch {
      setBusy(false);
      toast.error("The next turn didn't load", "Check your connection and try again.", () => void next());
      return;
    }
    setBusy(false);
    setStep("moving");
    setAway(false);
    // The upgrade is the moment: on a phone the scene may be scrolled away.
    document.querySelector(".app-shell-content")?.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    const opts = stageAfter(day.trade, tiers, t, pre?.year ?? nextYear ?? year);
    if (pre) setBrief(pre);
    await stage.current?.upgrade(opts, opts.grand);
    if (t < turns) void goTurn(t + 1, pre);
    else void finish();
  }

  async function finish() {
    setStep("finishing");
    setBusy(true);
    try {
      const body: SkylineFinishIn = {
        answers: Array.from({ length: turns }, (_, i) => i + 1).map((n) => answers.current.find((a) => a.t === n) ?? { t: n, timed_out: true }),
      };
      const out = await skylineFinish(day.n, body);
      if (!user) markPlayedHere(day.n);
      countEvent("skyline_finish");
      setPlay(out);
      setStep("end");
      try {
        sessionStorage.removeItem(runKey);
      } catch {
        // nothing kept
      }
      announcePoints(out.points_balance);
      if (out.saved && !out.archive && out.points_balance !== null) toast.success(`Skyline saved: +${out.total} points`, `You have ${out.points_balance} points.`);
    } catch {
      setStep("result");
      toast.error("Your day wasn't saved", "Your answers are still here. Try again.", () => void finish());
    } finally {
      setBusy(false);
    }
  }

  // ---------- Test tools (previews only) ----------

  function jumpTo(stageN: number, right: boolean) {
    const fake: SkylineResult[] = Array.from({ length: stageN }, (_, i) => ({
      t: i + 1, kind: "move", tier: right ? 0 : 3, points: right ? 100 : 25, why: "", plan: null, rare: null, answer: null,
      real: { plan: null, text: "", source: "" },
    }));
    setResults(fake);
    answers.current = fake.map((r) => ({ t: r.t, timed_out: true }));
    stage.current?.show(stageAfter(day.trade, fake.map((r) => r.tier), stageN, year), right);
    if (stageN >= 5) void finish();
    else void goTurn(stageN + 1);
  }

  const result = results.find((r) => r.t === t) ?? null;
  const sentence = ready && brief?.kind === "move" ? planSentence(ready.what, ready.how, pick) : null;
  const placeName = typed ? BUILDING_NAMES[buildingFor(step === "end" && play?.levels?.length ? play.levels[play.levels.length - 1] : grown)] : STAGE_NAMES[Math.min(5, built)];
  const sceneLabel = ideas ? `${placeName}.` : `${placeName} in ${year}.`;

  return (
    <div
      className={`sky-game step-${step} ${step === "result" ? "has-answer-bar" : ""} ${typed ? "is-typed" : ""} ${effect && typed ? "is-aside" : ""} ${step === "end" ? `end-${ending}` : ""}`}
      onClick={step === "moving" || effect ? skipEffects : undefined}
    >
      <Stage ref={stage} initial={initial} label={sceneLabel} onMode={setMode} world={typed} named={ideas}>
        <div className="sky-hud">
          <span className="sky-hud-year glass-layer is-clear">
            {!ideas && <YearRoll year={year} />}
            <span className="sky-hud-stage">{placeName}</span>
          </span>
          <span className="sky-hud-right">
            {typed && step !== "intro" && <SoundIcon />}
            {step !== "play" && <SkyClock />}
          </span>
        </div>
        {!typed && left !== null && step === "play" && (
          <span className={`sky-clock glass-layer is-clear ${left <= 5 ? "is-low" : ""}`} aria-hidden="true">
            {left}
          </span>
        )}
      </Stage>
      {effect && typed && <RiseWord key={effect.key} tier={effect.tier} now={!!effect.quiet} still={prefersReducedMotion() || mode === "stills"} />}
      <p className="visually-hidden" aria-live="polite" ref={live} />

      <div className="sky-panel g-panel">
        {day.preview && !typed && <p className="sky-note" role="note">{NOT_SAVED.preview}</p>}
        {day.archive && !day.played && <p className="sky-note" role="note">A past day: it plays once, for no points.</p>}
        {away && step === "result" && (
          <p className="sky-note" role="status">
            Welcome back. The clock kept going while you were away, so that turn closed.{ideas ? "" : " The story carries on."}
          </p>
        )}

        {step === "intro" && typed && (
          <section className="sky-intro is-short" aria-labelledby="sky-title">
            <h1 className="sky-title" id="sky-title">
              {ideas ? "Five quick questions on business and economics" : day.scene}
            </h1>
            <p className="sky-lede">{ideas ? "Type an answer, see the idea behind it, and watch your building grow." : "Type your ideas and watch the place grow."}</p>
            <button type="button" className="btn btn-primary btn-play" onClick={start} data-main-action>
              Play
            </button>
            {ideas && <HowToPlay noClock={noClock} />}
            {day.preview && <PreviewOnce />}
          </section>
        )}

        {step === "intro" && !typed && (
          <section className="sky-intro" aria-labelledby="sky-title">
            <p className="sky-kicker pixel-display">Skyline{day.number ? ` #${day.number}` : ""}</p>
            <h1 className="sky-title" id="sky-title">
              {day.scene}
            </h1>
            <p className="sky-lede">Live this company's real turning points and grow it from a stall to a family fortune. Work out who it is on the way.</p>
            <ul className="sky-rules">
              <li>Five turns. Three times you make a move, twice you call a number.</li>
              <li>{noClock ? "You're playing without the clock." : "Each turn has 30 seconds once you tap Ready. Reading comes first, with no clock."}</li>
              <li>The sign stays covered until the end, when you find out who it was.</li>
            </ul>
            <div className="sky-tiers" aria-label="How turns score">
              {[0, 1, 2, 3, 4].map((tier) => (
                <TierMark key={tier} tier={tier} compact />
              ))}
            </div>
            <button type="button" className="btn btn-primary btn-play" onClick={start} data-main-action>
              Play
            </button>
          </section>
        )}

        {(step === "brief" || step === "play" || step === "result" || step === "moving") && (
          <section className="sky-turn" aria-labelledby="sky-turn-title">
            <p className="sky-kicker pixel-display">
              {typed ? `Turn ${brief?.t ?? t} of ${turns}` : `Turn ${brief?.t ?? t} of 5 · ${brief?.kind === "call" ? "Call it" : "Make your move"}`}
            </p>
            {!brief ? (
              <div className="sky-turn-skeleton" aria-busy="true" />
            ) : (
              <>
                <h2 className="sky-turn-title" id="sky-turn-title">
                  {brief.title}
                </h2>
                {brief.situation && <p className="sky-situation">{brief.situation}</p>}
                {brief.have && (
                  <p className="sky-have">
                    <span className="sky-result-label">You have</span> {brief.have}
                  </p>
                )}
                {brief.story && <p className="sky-situation">{brief.story}</p>}
                {brief.question && <p className={brief.kind === "typed" ? "sky-question" : "sky-situation"}>{brief.question}</p>}
                {step === "brief" && (
                  <>
                    <ActionButton className="btn btn-primary btn-play" busyLabel="Getting ready..." onAction={onReady} data-main-action>
                      Ready
                    </ActionButton>
                    {!noClock && !typed && <p className="sky-hint">30 seconds start when you tap Ready. Need longer? Settings has Play without the clock.</p>}
                    {!noClock && typed && t === 1 && <p className="sky-hint">You get 30 seconds after Ready. Settings can turn the clock off.</p>}
                    {typed && t === 1 && <p className="sky-hint">{ideas ? "The rarer your answer, the bigger you build." : "Better answers build bigger."}</p>}
                  </>
                )}
                {(step === "play" || step === "result") && ready && brief.kind === "move" && (
                  <Pieces what={ready.what} how={ready.how} pick={pick} onPick={setPick} disabled={step !== "play"} />
                )}
                {(step === "play" || step === "result") && ready && brief.kind === "call" && (
                  <div className="sky-call">
                    <RangeSlab
                      label={brief.question ?? brief.title}
                      unit={ready.suffix ?? (ready.prefix ? "" : ready.unit ?? "")}
                      domain={[ready.min ?? 0, ready.max ?? 100]}
                      step={ready.step ?? 1}
                      value={range}
                      onChange={setRange}
                      disabled={step !== "play"}
                      plain
                    />
                    {ready.unit && !ready.suffix && <p className="sky-hint">In {ready.unit}.</p>}
                  </div>
                )}
                {step === "play" && ready && brief.kind === "typed" && (
                  <TypedAnswer
                    question={brief.question ?? brief.title}
                    left={left}
                    seconds={CLOCK}
                    hint={brief.hint}
                    ideas={ideas}
                    onTry={(text) => typedTry({ text })}
                    onPick={(id) => typedTry({ pick: id })}
                  />
                )}
                {step === "play" && brief.kind !== "typed" && (
                  <ActionButton
                    className="btn btn-primary sky-lock"
                    busyLabel="Locking in..."
                    disabled={brief.kind === "move" ? !(pick.what && pick.how) : !range}
                    onAction={() => lockIn(false)}
                    data-main-action
                  >
                    {brief.kind === "move" ? (sentence ? "Lock in this plan" : "Join a What and a How") : range ? "Lock in this range" : "Set a range"}
                  </ActionButton>
                )}
              </>
            )}
          </section>
        )}

        {step === "result" && result && (
          <ResultBar result={result} continueLabel={t < turns ? (typed ? "Next" : "Grow the business") : typed ? "Finish" : "See who it was"} onContinue={next} busy={busy} />
        )}
        {step === "finishing" && <div className="sky-turn-skeleton" aria-busy="true" aria-label="Saving your day" />}

        {step === "end" && play && <SkylineEnd day={day} play={play} user={user} onOpenAuth={onOpenAuth} stage={stage} mode={mode} phase={ending} onPhase={setEnding} say={say} />}
      </div>

      {tools && <TestTools day={day} days={days} onReplay={onReplay} onJump={jumpTo} stage={typed ? stage : null} onLevel={setGrown} onPlay={(tier, play) => {
        setEffect({ tier, key: Date.now() });
        void Promise.resolve(play(quiet)).finally(() => setEffect(null));
      }} />}
    </div>
  );
}

// ---------- The ending ----------

/** Two short lines about the company, without its name: they sit under it. */
function background(play: SkylinePlay): string[] {
  if (play.background?.length) return play.background;
  const story = play.became.startsWith(`${play.company}. `) ? play.became.slice(play.company.length + 2) : play.became;
  return (story.match(/[^.]+\.(?=\s|$)/g) ?? [story]).slice(0, 2).map((x) => x.trim());
}

function SkylineEnd({ day, play, user, onOpenAuth, stage, mode, phase, onPhase, say }: { day: SkylineDay; play: SkylinePlay; user: UserPublic | null; onOpenAuth: () => void; stage: React.RefObject<StageHandle>; mode: "3d" | "stills"; phase: EndPhase; onPhase: (p: EndPhase) => void; say: (text: string) => void }) {
  const rows = play.tiers.length;
  const typed = day.kinds.includes("typed");
  const ideas = day.format === "ideas" ? (play.ideas ?? []) : null;
  const [step, setStep] = useState(() => (prefersReducedMotion() || day.played ? rows + 1 : 0));
  const [stats, setStats] = useState<{ players: number; average: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [more, setMore] = useState(false);
  const [imaged, setImaged] = useState<string | null>(null);
  const number = day.number ?? day.n;
  const text = shareText(number, play.tiers, play.total, !!ideas);
  const ref = useRef<HTMLElement>(null);
  const from = useRef<DOMRect | null>(null);
  const alive = useRef(true);
  const middle = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<"day" | "best">("day");
  const panel = () => ref.current?.closest<HTMLElement>(".sky-panel") ?? document.querySelector<HTMLElement>(".sky-panel");
  // A day already played, or one of the older formats, opens straight away.
  const open = phase === "open";

  // The finished building slides into your street (signed in: your earlier days).
  useEffect(() => {
    alive.current = true;
    const others = (houses: SkylineHouse[]) => houses.filter((h) => h.n !== day.n).map((h) => stageAfter(h.trade, h.tiers, 5, 2020));
    const lv = play.levels?.length ? play.levels[play.levels.length - 1] : 0;
    if (day.played || !typed) {
      if (typed) stage.current?.world?.({ level: lv, features: play.tiers.map((x) => x), tiers: play.tiers });
      onPhase("open");
      void stage.current?.reveal?.(play.company);
      if (!typed && user) fetchSkylineStreet().then((h) => alive.current && void stage.current?.street(others(h))).catch(() => {});
    } else {
      // The camera settles on the finished building and the cloth drops; then the card.
      stage.current?.place?.("whole");
      const card = () => {
        if (!alive.current) return;
        onPhase("card");
        say(ideas ? `${IDEAS_TITLE}. ${ideas.map((i) => `${i.name}. ${i.meaning}`).join(" ")}` : `Company: ${play.company}. ${background(play).join(" ")}`);
      };
      const least = new Promise((ok) => window.setTimeout(ok, 500));
      void Promise.all([stage.current?.reveal?.(play.company), least]).then(card, card);
    }
    fetchSkylineStats(day.n).then((s) => alive.current && setStats(s)).catch(() => {});
    const world = stage.current;
    return () => {
      alive.current = false;
      world?.place?.("beside");
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The card in the middle: the panel itself, moved there from its place at the side.
  useLayoutEffect(() => {
    const el = panel();
    // (On a phone it stays at the bottom, with the building and its sign above it.)
    if (phase !== "card" || !el || window.innerWidth <= 760) return;
    const r = el.getBoundingClientRect();
    el.style.translate = `${window.innerWidth / 2 - r.left - r.width / 2}px ${window.innerHeight / 2 - r.top - r.height / 2}px`;
    return () => {
      el.style.translate = "";
    };
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  function grow() {
    from.current = panel()?.getBoundingClientRect() ?? null;
    stage.current?.place?.("beside");
    onPhase("open");
  }

  // It slides back to the side and grows downwards into the score.
  useLayoutEffect(() => {
    const el = panel();
    const was = from.current;
    from.current = null;
    if (!open || !el || !was) return;
    document.querySelector(".app-shell-content")?.scrollTo({ top: 0, behavior: "auto" });
    ref.current?.focus({ preventScroll: true });
    if (prefersReducedMotion() || !el.animate) return;
    el.style.translate = "";
    const now = el.getBoundingClientRect();
    const slide = { duration: 620, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)" };
    el.animate([{ translate: `${was.left - now.left}px ${was.top - now.top}px` }, { translate: "0 0" }], slide);
    el.animate([{ height: `${was.height}px`, overflow: "hidden" }, { height: `${now.height}px`, overflow: "hidden" }], slide);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Wordle's pattern: the rows come in one at a time, then the share moment. A tap skips it.
  useEffect(() => {
    if (step > rows || !open) return;
    const id = window.setTimeout(() => setStep((x) => x + 1), step === 0 ? 900 : 380);
    return () => window.clearTimeout(id);
  }, [step, rows, open]);

  async function sharePicture() {
    countEvent("share_skyline");
    const picture = stage.current?.snapshot() ?? stillUrl(play.trade, 5, play.tiers[4] <= 1);
    const how = await shareSkyline({ picture, number, total: play.total, tiers: play.tiers, text });
    setImaged(how === "shared" ? "Shared" : how === "saved" ? "Picture saved" : null);
  }

  if (phase === "show") return null;
  if (phase === "card" && ideas) return <IdeasCard ideas={ideas} onDone={grow} />;
  if (phase === "card") return <CompanyCard name={play.company} lines={background(play)} onDone={grow} />;
  const best = play.best?.length ? play.best : null;
  const toTop = () => middle.current?.scrollTo({ top: 0 });
  return (
    <section ref={ref} tabIndex={-1} className="sky-end" aria-label="Your day" onClick={step <= rows ? () => setStep(rows + 1) : undefined}>
      <div className="sky-end-top">
        <h2 className="sky-reveal" id="sky-end-title">
          {ideas ? play.building : play.company}
        </h2>
        <button type="button" className="sky-total" onClick={() => setStep(rows + 1)} aria-label={`${play.total} of ${MAX_DAY} points`}>
          <span className="sky-total-value">{play.total}</span>
          <span className="sky-total-of"> / {MAX_DAY}</span>
        </button>
      </div>
      {best && (
        <div className="sky-end-tabs" role="tablist" aria-label="Your day" onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          setTab(tab === "day" ? "best" : "day");
          (e.currentTarget.querySelector('[aria-selected="false"]') as HTMLElement | null)?.focus();
        }}>
          {([["day", "Your day"], ["best", "Best answers"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" id={`sky-tab-${id}`} aria-selected={tab === id} aria-controls="sky-end-middle" tabIndex={tab === id ? 0 : -1} onClick={() => (setTab(id), toTop())}>
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="sky-end-middle" id="sky-end-middle" ref={middle} tabIndex={0} {...(best ? { role: "tabpanel", "aria-labelledby": `sky-tab-${tab}` } : {})}>
        {tab === "best" && best ? (
          <BestAnswers best={best} tiers={play.tiers} onTurn={toTop} />
        ) : (
          <>
            <ol className="sky-rows">
              {play.tiers.map((tier, i) => (
                <li key={i} className={`sky-row ${step >= i + 1 ? "is-in" : ""}`}>
                  <span className="sky-row-label">Turn {i + 1}</span>
                  <TierMark tier={tier} />
                </li>
              ))}
            </ol>
            {ideas && <h3 className="sky-ideas-title">{IDEAS_TITLE}</h3>}
            {ideas ? <IdeasList ideas={ideas} /> : <div className="sky-became">
              {(typed ? background(play) : [play.became]).map((l) => (
                <p key={l}>{l}</p>
              ))}
            </div>}
            <button type="button" className="sky-more" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? "Less" : "Details"}
            </button>
            {more && play.turn_sources?.some((s) => s?.[0]) && (
              <p className="sky-sources">
                {play.turn_sources.map((s, i) =>
                  s?.[0] ? (
                    <a key={i} href={s[0]} target="_blank" rel="noopener noreferrer">
                      Source for turn {i + 1}
                      <span className="visually-hidden"> (opens in a new tab)</span>
                    </a>
                  ) : null
                )}
              </p>
            )}
            {more && ideas && <p className="sky-sources">Levels are our estimate of how unusual an answer is.</p>}
            {more && play.sources.length > 0 && <p className="sky-sources">
              Sources:{" "}
              {play.sources.map((s, i) => (
                <span key={s}>
                  {i > 0 && ", "}
                  <a href={s} target="_blank" rel="noopener noreferrer">
                    {new URL(s).hostname.replace(/^www\./, "")}
                  </a>
                </span>
              ))}
            </p>}
            {play.saved && !play.archive && play.points_balance !== null && <p className="section-text">Saved, with your building. You have {play.points_balance} points.</p>}
            {play.saved && play.archive && <p className="section-text">Saved. Past days score no points.</p>}
            {!play.saved && play.not_saved_reason && play.not_saved_reason !== "preview" && (
              <p className="section-text">
                {NOT_SAVED[play.not_saved_reason] ?? ""}{" "}
                {play.not_saved_reason === "signed_out" && (
                  <button type="button" className="link-button" onClick={onOpenAuth}>
                    Sign in
                  </button>
                )}
              </p>
            )}
            {stats && (
              <p className="section-text sky-stats">
                {stats.players} players today. Average {stats.average} points.
              </p>
            )}
            <div className="sky-end-links">
              {user && (
                <a className="btn btn-secondary glass-capsule" href="#/me">
                  See your street
                </a>
              )}
              {play.league_href && (
                <a className="btn btn-tertiary" href={play.league_href}>
                  {play.league_text}
                </a>
              )}
            </div>
            <p className="sky-when">
              A new Skyline starts at midnight, India time.{day.date ? ` This was the Skyline for ${formatDay(day.date, false)}.` : ""}
              {mode === "stills" ? " Showing still pictures on this device." : ""}
            </p>
          </>
        )}
      </div>
      <div className="sky-share-actions sky-end-foot">
        {sharing && (
          <div className="sky-share-menu" id="sky-share-menu">
            <button type="button" onClick={() => (setSharing(false), void sharePicture())}>
              Share the picture
            </button>
            <button
              type="button"
              onClick={() => {
                setSharing(false);
                countEvent("share_skyline");
                navigator.clipboard
                  ?.writeText(text)
                  .then(() => {
                    setCopied(true);
                    toast.success("Copied", "Paste it anywhere to share your day.");
                    window.setTimeout(() => setCopied(false), 1500);
                  })
                  .catch(() => toast.error("Couldn't copy", "Your browser didn't allow it. Share the picture instead."));
              }}
            >
              Copy the squares
            </button>
          </div>
        )}
        <button type="button" className="btn btn-primary btn-compact" aria-expanded={sharing} aria-controls="sky-share-menu" onClick={() => setSharing(!sharing)} data-main-action>
          {copied ? "Copied" : imaged ?? "Share"}
        </button>
      </div>
    </section>
  );
}

/** Phase 33, DRAFT: how a day of ideas works, for anyone who asks. */
function HowToPlay({ noClock }: { noClock: boolean }) {
  return (
    <details className="sky-how">
      <summary>How to play</summary>
      <ul>
        <li>There are five questions. Type one answer to each.</li>
        <li>{noClock ? "You're playing without the clock, so take your time." : "You have 30 seconds after you tap Ready. A wrong answer costs nothing, so try again."}</li>
        <li>Any answer that fits scores. An unusual one scores more: 100, 85, 50 or 25.</li>
        <li>Then you see the idea behind the question, with an example from real life.</li>
      </ul>
    </details>
  );
}

/** Said once a visit, in small text: a preview day saves nothing. */
function PreviewOnce() {
  const [first] = useState(() => {
    try {
      if (sessionStorage.getItem("stackly-preview-said")) return false;
    } catch {
      // no storage: say it
    }
    return true;
  });
  useEffect(() => {
    try {
      sessionStorage.setItem("stackly-preview-said", "1");
    } catch {
      // said again next time
    }
  }, []);
  return first ? (
    <p className="sky-preview" role="note">
      {NOT_SAVED.preview}
    </p>
  ) : null;
}

// The sound button: an icon alone, clear about on and off (the same setting as Settings > Sound).
function SoundIcon() {
  const [on, setOn] = useState(getSound);
  return (
    <button
      type="button"
      className={`sky-icon glass-layer is-clear ${on ? "is-on" : ""}`}
      aria-pressed={on}
      aria-label="Sound"
      title={on ? "Sound on" : "Sound off"}
      onClick={(e) => {
        e.stopPropagation();
        setSound(!on);
        setOn(!on);
        if (!on) {
          SKY_SOUND.ready();
          SKY_SOUND.send();
        }
      }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
        {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
      </svg>
    </button>
  );
}

// ---------- Test tools (previews only, never production) ----------

const TOOL_HOURS: [number, string][] = [[3, "3:00"], [6.25, "6:15"], [6.5, "6:30"], [6.75, "6:45"], [10, "10:00"], [14, "14:00"], [18.25, "18:15"], [18.5, "18:30"], [18.75, "18:45"], [21, "21:00"]];

/** This device's time, in a corner (phase 26). Read here, never sent or stored. */
function SkyClock() {
  const [text, setText] = useState(() => clockText());
  useEffect(() => {
    const update = () => setText(clockText());
    const timer = window.setInterval(update, 15000);
    window.addEventListener(CLOCK_EVENT, update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(CLOCK_EVENT, update);
    };
  }, []);
  return (
    <time className="sky-time glass-layer is-clear" aria-label={`Time on this device: ${text}`}>
      {text}
    </time>
  );
}

/** What this device was given: a screenshot of this line says why a picture looks as it does. */
function Report({ of }: { of: () => string }) {
  const [line, setLine] = useState(of);
  useEffect(() => {
    const id = window.setInterval(() => setLine(of()), 1000);
    return () => window.clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <p className="sky-tools-report">{line}</p>;
}

function TestTools({ day, days, onReplay, onJump, stage, onLevel, onPlay }: { day: SkylineDay; days: number[]; onReplay: () => void; onJump: (stage: number, right: boolean) => void; stage: React.RefObject<StageHandle> | null; onLevel?: (level: number) => void; onPlay?: (tier: number, play: (quiet: () => void) => Promise<void> | undefined) => void }) {
  const [open, setOpen] = useState(false);
  // Phase 26 (typed days): any building, any set of upgrades, any result on any question.
  const [level, setLevel] = useState(0);
  const [ups, setUps] = useState<number | null>(null);
  const [q, setQ] = useState(1);
  const scene = (lv: number, up: number | null) => {
    setLevel(lv);
    setUps(up);
    onLevel?.(lv);
    stage?.current?.world?.({ level: lv, features: [1, 2, 3, 4, 5].map(() => up), tiers: up === null ? [] : [up, up, up, up, up] });
  };
  const [right, setRight] = useState(true);
  const [seat, setSeatShown] = useState(getSeat);
  const [speed, setSpeedShown] = useState(getFlightSpeed);
  const [reduced, setReduced] = useState(getMotion() === "reduced");
  const [stills, setStills] = useState(forcedStills());
  return (
    <div className="sky-tools">
      <button type="button" className="sky-tools-toggle glass-layer" aria-expanded={open} onClick={(e) => (e.stopPropagation(), setOpen(!open))}>
        <span className="sky-tools-word">Test tools</span>
      </button>
      {open && (
        <div className="sky-tools-panel glass-layer" onClick={(e) => e.stopPropagation()}>
          <p className="sky-tools-title">Preview only. Nothing here is saved.</p>
          {stage && <Report of={() => stage.current?.report?.() ?? ""} />}
          <div className="sky-tools-row">
            <span>Day</span>
            {days.map((n) => (
              <a key={n} className={`chip ${n === day.n ? "active" : ""}`} href={`#/skyline?day=${n}`} onClick={() => setOpen(false)}>
                {n}
              </a>
            ))}
          </div>
          <div className="sky-tools-row">
            <button type="button" className="chip" onClick={onReplay}>
              Replay from the start
            </button>
          </div>
          <div className="sky-tools-row">
            <span>Versions</span>
            <button type="button" className={`chip ${right ? "active" : ""}`} aria-pressed={right} onClick={() => setRight(true)}>
              Right (grand)
            </button>
            <button type="button" className={`chip ${!right ? "active" : ""}`} aria-pressed={!right} onClick={() => setRight(false)}>
              Wrong (plain)
            </button>
          </div>
          {stage && (
            <>
              <div className="sky-tools-row">
                <span>Building</span>
                {BUILDING_NAMES.map((name, i) => (
                  <button key={name} type="button" className={`chip ${buildingFor(level) === i ? "active" : ""}`} onClick={() => scene(BUILDING_LOW[i], ups)}>
                    {name}
                  </button>
                ))}
              </div>
              <div className="sky-tools-row">
                <span>Upgrades</span>
                {([[0, "All 100"], [1, "All 85"], [2, "All 50"], [3, "All 25"], [null, "None"]] as const).map(([up, label]) => (
                  <button key={label} type="button" className={`chip ${ups === up ? "active" : ""}`} onClick={() => scene(level, up)}>
                    {label}
                  </button>
                ))}
              </div>
              <div className="sky-tools-row">
                <span>Flight speed</span>
                {[0.75, 1, 1.25].map((k) => (
                  <button key={k} type="button" className={`chip ${speed === k ? "active" : ""}`} aria-pressed={speed === k} onClick={() => (setFlightSpeed(k), setSpeedShown(k))}>
                    {k}x
                  </button>
                ))}
              </div>
              <div className="sky-tools-row">
                <span>Play on question</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className={`chip ${q === n ? "active" : ""}`} onClick={() => setQ(n)}>
                    {n}
                  </button>
                ))}
                {[0, 1, 2, 3, 4].map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    className="chip"
                    onClick={() => {
                      setOpen(false);
                      scene(level, null);
                      const to = Math.min(LEVEL_MAX, level + [5, 3, 1, 0, 0][tier]);
                      onPlay?.(tier, (quiet) => stage.current?.result?.(q, tier, to, quiet));
                      setLevel(to);
                      onLevel?.(to);
                    }}
                  >
                    {[100, 85, 50, 25, 0][tier]}
                  </button>
                ))}
              </div>
            </>
          )}
          {stage && (
            <div className="sky-tools-row">
              <span>Seat (100 and 85)</span>
              {([["behind", "Behind the plane"], ["inside", "In the plane"]] as const).map(([s, label]) => (
                <button key={s} type="button" className={`chip ${seat === s ? "active" : ""}`} aria-pressed={seat === s} onClick={() => (setSeat(s), setSeatShown(s))}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className="sky-tools-row">
            <span>Hour (Auto sky)</span>
            {TOOL_HOURS.map(([h, label]) => (
              <button
                key={label}
                type="button"
                className="chip"
                onClick={() => {
                  try {
                    localStorage.setItem("stackly-mode", "auto");
                  } catch {
                    // storage unavailable: the pretend hour still applies
                  }
                  setClockOverride(h);
                }}
              >
                {label}
              </button>
            ))}
            <button type="button" className="chip" onClick={() => setClockOverride(null)}>
              Real time
            </button>
          </div>
          <div className="sky-tools-row">
            <span>Jump to</span>
            {STAGE_NAMES.map((s, i) => (
              <button key={s} type="button" className="chip" onClick={() => (setOpen(false), onJump(i, right))}>
                {s}
              </button>
            ))}
          </div>
          <div className="sky-tools-row">
            <button
              type="button"
              className={`chip ${reduced ? "active" : ""}`}
              aria-pressed={reduced}
              onClick={() => {
                setMotion(reduced ? "full" : "reduced");
                setReduced(!reduced);
                onReplay();
              }}
            >
              Reduced motion
            </button>
            <button
              type="button"
              className={`chip ${stills ? "active" : ""}`}
              aria-pressed={stills}
              onClick={() => {
                setForcedStills(!stills);
                setStills(!stills);
                onReplay();
              }}
            >
              Still pictures
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
