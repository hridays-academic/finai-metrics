import { useEffect, useId, useRef, useState } from "react";
import { fetchSkylinePreviewDays, fetchSkylinePreviewPlaces, type SkylineDay, type SkylinePlace, type SkylinePreviewDay } from "../../lib/api";
import { getMotion, setMotion } from "../../lib/prefs";
import { getFlightSpeed, getSeat, setFlightSpeed, setSeat } from "../../lib/rise";
import { setClockOverride } from "../../lib/skyClock";
import { BUILDING_LOW, BUILDING_NAMES, buildingFor, forcedStills, LEVEL_MAX, LEVEL_MOVE, placeTitle, setForcedStills } from "../../lib/skyline";
import { placeParam } from "../../lib/router";
import type { StageHandle } from "./Stage";
import { STAGE_NAMES } from "./voxels";

// The test tools (previews only, never production). The days come first, as a
// plain list; everything else is in closed sections under it. The panel is a
// fixed box that scrolls inside itself, so it fits any window (phase 35).

const TOOL_HOURS: [number, string][] = [[3, "3:00"], [6.25, "6:15"], [6.5, "6:30"], [6.75, "6:45"], [10, "10:00"], [14, "14:00"], [18.25, "18:15"], [18.5, "18:30"], [18.75, "18:45"], [21, "21:00"]];

/** What this device was given: a screenshot of this line says why a picture looks as it does. */
function Report({ of }: { of: () => string }) {
  const [line, setLine] = useState(of);
  useEffect(() => {
    const id = window.setInterval(() => setLine(of()), 1000);
    return () => window.clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <p className="sky-tools-report">{line}</p>;
}


/** Every day by its first question, or by its company for the days about one. Also the whole of #/days. */
export function DayList({ now, at, onDay }: { now?: number; at?: string | null; onDay?: (n: number) => void }) {
  const [days, setDays] = useState<SkylinePreviewDay[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    fetchSkylinePreviewDays().then((d) => !gone && setDays(d)).catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, []);
  if (failed) return <p className="sky-tools-title">The list of days didn't load. Close this and try again.</p>;
  return (
    <ol className="sky-day-list" aria-busy={!days}>
      {(days ?? []).map((d) => (
        <li key={d.n}>
          <a
            href={`#/skyline?day=${d.n}${at ? `&place=${at}` : ""}`}
            aria-current={d.n === now ? "true" : undefined}
            onClick={(e) => {
              if (!onDay || e.metaKey || e.ctrlKey) return;
              e.preventDefault();
              onDay(d.n);
            }}
          >
            <b>Day {d.n}</b>
            <span>
              {d.place && <em>{at ? "Another place" : placeTitle(d.place.name)}</em>}
              {d.label}
            </span>
            {d.n === now && <i>Open now</i>}
          </a>
        </li>
      ))}
    </ol>
  );
}

/** Any day in any place: "the day's own", or one of those made so far. */
export function PlacePicker({ at, onPlace }: { at: string | null; onPlace: (id: string | null) => void }) {
  const [places, setPlaces] = useState<SkylinePlace[]>([]);
  useEffect(() => {
    let gone = false;
    fetchSkylinePreviewPlaces().then((p) => !gone && setPlaces(p)).catch(() => {});
    return () => {
      gone = true;
    };
  }, []);
  return (
    <div className="sky-tools-row" role="group" aria-label="Place">
      <span>Place</span>
      {[{ id: null, name: "The day's own" }, ...places].map((p) => (
        <button key={p.id} type="button" className={`chip ${at === p.id ? "active" : ""}`} aria-pressed={at === p.id} onClick={() => onPlace(p.id)}>
          {placeTitle(p.name)}
        </button>
      ))}
    </div>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="sky-tools-part">
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  );
}

interface Props {
  day: SkylineDay;
  /** Opens a day from its intro, whether or not it was played. */
  onDay: (n: number) => void;
  /** The same day in another place, or (null) in its own. */
  onPlace?: (id: string | null) => void;
  onJump: (stage: number, right: boolean) => void;
  stage: React.RefObject<StageHandle> | null;
  onLevel?: (level: number) => void;
  onPlay?: (tier: number, play: (quiet: () => void) => Promise<void> | undefined) => void;
}

export default function TestTools({ day, onDay, onPlace, onJump, stage, onLevel, onPlay }: Props) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const shut = useRef<HTMLButtonElement>(null);
  const title = useId();
  const close = () => {
    setOpen(false);
    toggle.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!open) return;
    shut.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);
  // Any building, any set of upgrades, any result on any question.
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
    <div className={`sky-tools ${open ? "is-open" : ""}`} onClick={(e) => e.stopPropagation()}>
      <button ref={toggle} type="button" className="sky-tools-toggle glass-layer" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="sky-tools-word">Test tools</span>
      </button>
      {open && (
        <section className="sky-tools-panel glass-layer" aria-labelledby={title}>
          <header className="sky-tools-top">
            <h2 id={title}>Test tools</h2>
            <button ref={shut} type="button" className="btn btn-secondary" onClick={close}>
              Close
            </button>
          </header>
          <div className="sky-tools-scroll">
            <p className="sky-tools-title">Preview only. Nothing here is saved.</p>
            {onPlace && <PlacePicker at={placeParam()} onPlace={onPlace} />}
            <DayList now={day.n} at={placeParam()} onDay={onDay} />
            {stage && (
              <Part title="Building and upgrades">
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
              </Part>
            )}
            {stage && (
              <Part title="Play a result">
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
                    close();
                    scene(level, null);
                    const to = Math.min(LEVEL_MAX, level + LEVEL_MOVE[tier]);
                    onPlay?.(tier, (quiet) => stage.current?.result?.(q, tier, to, quiet));
                    setLevel(to);
                    onLevel?.(to);
                  }}
                >
                  {[100, 85, 50, 25, 0][tier]}
                </button>
              ))}
            </div>
            <div className="sky-tools-row">
              <span>Seat (100 and 85)</span>
              {([["behind", "Behind the plane"], ["inside", "In the plane"]] as const).map(([s, label]) => (
                <button key={s} type="button" className={`chip ${seat === s ? "active" : ""}`} aria-pressed={seat === s} onClick={() => (setSeat(s), setSeatShown(s))}>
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
              </Part>
            )}
            <Part title="Time of day">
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
            </Part>
            <Part title="Jump to a question">
            <div className="sky-tools-row">
              <span>Versions</span>
              <button type="button" className={`chip ${right ? "active" : ""}`} aria-pressed={right} onClick={() => setRight(true)}>
                Right (grand)
              </button>
              <button type="button" className={`chip ${!right ? "active" : ""}`} aria-pressed={!right} onClick={() => setRight(false)}>
                Wrong (plain)
              </button>
            </div>
            <div className="sky-tools-row">
              <span>Jump to</span>
              {STAGE_NAMES.map((s, i) => (
                <button key={s} type="button" className="chip" onClick={() => (close(), onJump(i, right))}>
                  {s}
                </button>
              ))}
            </div>
            </Part>
            <Part title="Motion and pictures">
            <div className="sky-tools-row">
              <button
                type="button"
                className={`chip ${reduced ? "active" : ""}`}
                aria-pressed={reduced}
                onClick={() => {
                  setMotion(reduced ? "full" : "reduced");
                  setReduced(!reduced);
                  onDay(day.n);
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
                  onDay(day.n);
                }}
              >
                Still pictures
              </button>
            </div>
            </Part>
            {stage && (
              <Part title="About this device">
                <Report of={() => stage.current?.report?.() ?? ""} />
              </Part>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
