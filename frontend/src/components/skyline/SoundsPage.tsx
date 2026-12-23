import { useEffect, useRef, useState } from "react";
import { DEFAULT_SET, playSound, readySounds, setAudition, SKY_SOUND, SOUND_SETS, soundSet, wearSet, type SoundName, type SoundSet } from "../../lib/skySound";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import { TIER_NAMES } from "../../lib/skyline";
import RiseWord from "./RiseWord";
import WorldBack, { type WorldBackHandle } from "./WorldBack";

// #/sounds, previews only (phase 30): three complete sets, each played over
// the real animation, so Hriday can pick by ear. Not part of the site; every
// line here is DRAFT.

const wait = (ms: number) => new Promise((ok) => window.setTimeout(ok, ms));
const START = { level: 6, features: [null, null, null, null, null], tiers: [] };
const RESULTS = [
  { points: "0", tier: 4, to: 6 },
  { points: "25", tier: 3, to: 7 },
  { points: "50", tier: 2, to: 8 },
  { points: "85", tier: 1, to: 9 },
  { points: "100", tier: 0, to: 11 },
] as const;
const SMALL: { label: string; name: SoundName }[] = [
  { label: "Key", name: "tap" },
  { label: "Send", name: "send" },
  { label: "Not accepted", name: "no" },
  { label: "Brick", name: "brick1" },
  { label: "Coin lands", name: "land1" },
  { label: "Tap a coin", name: "coin" },
  { label: "Tap the plane", name: "engine" },
];

export default function SoundsPage() {
  const [worn, setWorn] = useState<SoundSet>(soundSet);
  const [now, setNow] = useState<string | null>(null);
  const [word, setWord] = useState<{ key: number; tier: number; on: boolean } | null>(null);
  const back = useRef<WorldBackHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  const run = useRef(0);
  const still = prefersReducedMotion();

  useEffect(() => {
    setAudition(true);
    const mine = run;
    return () => {
      mine.current++;
      setAudition(false);
      SKY_SOUND.hush();
    };
  }, []);

  function wear(set: SoundSet) {
    wearSet(set);
    setWorn(set);
  }

  function one(set: SoundSet, name: SoundName) {
    wear(set);
    void playSound(set, name);
  }

  /** The game's own animation, with the game's own calls for sound. */
  async function show(set: SoundSet, r: (typeof RESULTS)[number], typing: boolean) {
    const mine = ++run.current;
    const e = back.current?.engine();
    e?.skip();
    SKY_SOUND.hush();
    wear(set);
    setWord(null);
    setNow(`${set}-${r.points}${typing ? "-turn" : ""}`);
    await readySounds(set);
    if (mine !== run.current) return;
    e?.world(START);
    if (typing) {
      const beat = async (ms: number, sound: () => void) => {
        await wait(ms);
        if (mine === run.current) sound();
      };
      for (const gap of [350, 140, 170, 120, 190]) await beat(gap, SKY_SOUND.tap);
      await beat(420, SKY_SOUND.send);
      await beat(350, SKY_SOUND.no);
      for (const gap of [700, 150, 120, 180, 130, 160]) await beat(gap, SKY_SOUND.tap);
      await beat(400, SKY_SOUND.send);
      await wait(450);
    } else await wait(250);
    if (mine !== run.current) return;
    setWord({ key: mine, tier: r.tier, on: false });
    if (!e || still) {
      SKY_SOUND.still(r.tier);
      await wait(1500);
    } else await e.result(1, r.tier, r.to, () => mine === run.current && setWord({ key: mine, tier: r.tier, on: true }));
    await wait(400);
    if (mine !== run.current) return;
    setWord(null);
    setNow(null);
  }

  return (
    <div className={`sounds-page ${word ? "is-away" : ""}`} onClick={() => word && back.current?.engine()?.skip()}>
      <WorldBack ref={back} state={START} frame={() => stage.current?.getBoundingClientRect() ?? null} aside="left" />
      <div className="sounds-stage" ref={stage} aria-hidden="true" />
      {word && <RiseWord key={word.key} tier={word.tier} now={word.on} still={still} />}
      <div className="sounds-panel g-panel">
        <h1 className="section-title">Pick the sounds</h1>
        <p>Three sets of finished sounds. Each result plays over the real flight. The game on this preview uses the set you choose, for this tab.</p>
        {SOUND_SETS.map((s) => (
          <section key={s.id} className={`sounds-set ${worn === s.id ? "is-worn" : ""}`} aria-label={s.name}>
            <div className="sounds-set-head">
              <h2>{s.name}</h2>
              <button type="button" className={`btn btn-compact ${worn === s.id ? "btn-primary" : "btn-secondary"}`} aria-pressed={worn === s.id} onClick={() => wear(s.id)}>
                {worn === s.id ? "In the game" : "Use in the game"}
              </button>
            </div>
            <p>
              {s.note}
              {s.id === DEFAULT_SET && " My first pick."}
            </p>
            <div className="sounds-row">
              {RESULTS.map((r) => (
                <button key={r.points} type="button" className={`btn btn-secondary btn-compact ${now === `${s.id}-${r.points}` ? "is-playing" : ""}`} aria-label={`${r.points}, ${TIER_NAMES[r.tier]}, ${s.name}`} onClick={() => void show(s.id, r, false)}>
                  {r.points}
                </button>
              ))}
            </div>
            <div className="sounds-small">
              <button type="button" onClick={() => void show(s.id, RESULTS[3], true)}>
                A whole turn
              </button>
              {SMALL.map((n) => (
                <button key={n.name} type="button" aria-label={`${n.label}, ${s.name}`} onClick={() => one(s.id, n.name)}>
                  {n.label}
                </button>
              ))}
            </div>
          </section>
        ))}
        <p className="sounds-credit">Sounds by Kenney (kenney.nl) and recordists on Freesound. All public domain (CC0).</p>
        <a className="btn btn-primary" href="#/skyline?day=1">
          Play Skyline
        </a>
      </div>
    </div>
  );
}
