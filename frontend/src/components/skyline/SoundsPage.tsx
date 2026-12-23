import { useEffect, useRef, useState } from "react";
import { DEFAULT_SET, playSound, readySounds, SOUND_SETS, soundSet, wearSet, type SoundName, type SoundSet } from "../../lib/skySound";
import { RISE } from "../../lib/rise";

// #/sounds, previews only (phase 28): three choices for each of Skyline's
// eight sounds, and a whole turn played with each set, so Hriday can pick by
// ear. Not part of the site; every line here is DRAFT.

const wait = (ms: number) => new Promise((ok) => window.setTimeout(ok, ms));

/** When the bell and the coins come after a result starts, in ms: the rise's own times. */
const HUNDRED = { bell: RISE[0].up * 1000, coin: (RISE[0].up + RISE[0].fill + RISE[0].hold + RISE[0].down * 0.9) * 1000 };

const ROWS: { label: string; name: SoundName; note: string }[] = [
  { label: "Key tap", name: "tap", note: "Each letter you type." },
  { label: "Send", name: "send", note: "Your answer goes in." },
  { label: "Not accepted", name: "no", note: "Try another. It costs nothing." },
  { label: "25", name: "25", note: "One low note." },
  { label: "50", name: "50", note: "The same note, one step higher." },
  { label: "85", name: "85", note: "Two steps higher." },
  { label: "100", name: "100", note: "It climbs, goes quiet, then one bell." },
  { label: "Coins settle", name: "coin", note: "The pile, after a result." },
];

export default function SoundsPage() {
  const [worn, setWorn] = useState<SoundSet>(soundSet);
  const [now, setNow] = useState<string | null>(null);
  const run = useRef(0);
  useEffect(() => {
    const stop = run;
    return () => {
      stop.current++;
    };
  }, []);
  const load = () => SOUND_SETS.forEach((s) => readySounds(s.id));

  async function one(set: SoundSet, name: SoundName) {
    const mine = ++run.current;
    load();
    void playSound(set, name);
    if (name !== "100") return;
    await wait(HUNDRED.bell);
    if (run.current === mine) void playSound(set, "bell");
  }

  /** A whole turn: typing, a wrong try, sending, the result and the coins. */
  async function turn(set: SoundSet, result: "25" | "50" | "85" | "100") {
    const mine = ++run.current;
    load();
    setNow(`${set}-${result}`);
    const at = async (ms: number, name: SoundName) => {
      await wait(ms);
      if (run.current === mine) void playSound(set, name);
    };
    for (const gap of [350, 140, 170, 120, 190]) await at(gap, "tap");
    await at(420, "no");
    for (const gap of [700, 150, 120, 180, 130, 160]) await at(gap, "tap");
    await at(400, "send");
    await at(550, result);
    if (result === "100") {
      await at(HUNDRED.bell, "bell");
      await at(HUNDRED.coin - HUNDRED.bell, "coin");
    } else {
      const r = RISE[result === "85" ? 1 : result === "50" ? 2 : 3];
      await at(Math.max(700, (r.up + r.hold + r.down * 0.9) * 1000), "coin");
    }
    await wait(500);
    if (run.current === mine) setNow(null);
  }

  return (
    <div className="page sounds-page">
      <section className="section">
        <h1 className="section-title">Pick the sounds</h1>
        <p className="section-text">Three sets of the same eight sounds, all real recordings. Tap one to hear it, or play a whole turn. The game on this preview uses the set you choose here, for this tab.</p>
        <div className="sounds-grid" role="table" aria-label="The three sets of sounds">
          <div className="sounds-row is-head" role="row">
            <span role="columnheader">Sound</span>
            {SOUND_SETS.map((s) => (
              <span key={s.id} role="columnheader">
                {s.name}
              </span>
            ))}
          </div>
          {ROWS.map((r) => (
            <div className="sounds-row" role="row" key={r.name}>
              <span role="rowheader">
                <b>{r.label}</b>
                <small>{r.note}</small>
              </span>
              {SOUND_SETS.map((s) => (
                <span role="cell" key={s.id}>
                  <button type="button" className="btn btn-secondary btn-compact" onClick={() => void one(s.id, r.name)} aria-label={`${r.label}, ${s.name}`}>
                    Play
                  </button>
                </span>
              ))}
            </div>
          ))}
          {(["25", "50", "85", "100"] as const).map((r) => (
            <div className="sounds-row" role="row" key={`turn-${r}`}>
              <span role="rowheader">
                <b>A whole turn, {r}</b>
                <small>Typing, a wrong try, sending, the result.</small>
              </span>
              {SOUND_SETS.map((s) => (
                <span role="cell" key={s.id}>
                  <button type="button" className={`btn btn-secondary btn-compact ${now === `${s.id}-${r}` ? "is-playing" : ""}`} onClick={() => void turn(s.id, r)} aria-label={`A whole turn with a ${r}, ${s.name}`}>
                    {now === `${s.id}-${r}` ? "Playing" : "Play"}
                  </button>
                </span>
              ))}
            </div>
          ))}
          <div className="sounds-row" role="row">
            <span role="rowheader">
              <b>Use in the game</b>
              <small>On this preview, in this tab.</small>
            </span>
            {SOUND_SETS.map((s) => (
              <span role="cell" key={s.id}>
                <button
                  type="button"
                  className={`btn btn-compact ${worn === s.id ? "btn-primary" : "btn-secondary"}`}
                  aria-pressed={worn === s.id}
                  onClick={() => {
                    wearSet(s.id);
                    setWorn(s.id);
                  }}
                >
                  {worn === s.id ? "Chosen" : "Use"}
                </button>
              </span>
            ))}
          </div>
        </div>
        <p className="section-text">
          {SOUND_SETS.find((s) => s.id === DEFAULT_SET)?.name} is the first guess. Turn sound on with the speaker button in the game.
        </p>
        <a className="btn btn-primary" href="#/skyline?day=1">
          Play Skyline
        </a>
      </section>
    </div>
  );
}
