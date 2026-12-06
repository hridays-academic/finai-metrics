import { useRef } from "react";
import { createPortal } from "react-dom";
import type { LeaguePass } from "../../lib/api";
import { useSheet } from "../../hooks/useSheet";
import { TileMaterial } from "./CardArt";

// Phase 16 (decided by Hriday, 5 Dec; vault: Areas/Engagement plan): live
// league forecasting opens at Level 2. Every line here was approved by Hriday
// on 6 Dec (decisions note).

export const PASS_WORDS = {
  chip: "League pass at Level 2",
  boxTitle: "Live forecasting opens at Level 2",
  boxLede: "Two steps get you there today:",
  steps: {
    guide_finished: "Finish the guide",
    first_practice: "Play one Practice quarter",
  },
  stepGuideCta: "Open the guide",
  stepPracticeCta: "Play a Practice quarter",
  boxNote: "The research below is open to everyone.",
  momentKicker: "League pass",
  momentTitle: "League pass",
  momentText: "You can now forecast live companies before they report. Your ranges are scored when results are out.",
  momentClass: "Your teacher gave your class the League pass.",
  momentCta: "See open companies",
  momentContinue: "Continue",
} as const;

// On a live company tile: the pass as a prize (gold, never greyed out).
export function PassChip() {
  return (
    <span className="pass-chip">
      <span className="pass-chip-ball" aria-hidden="true" />
      {PASS_WORDS.chip}
    </span>
  );
}

// The company page below Level 2: the form waits, the research stays.
export function PassSteps({ pass }: { pass: LeaguePass }) {
  const next = pass.steps.find((s) => !s.done);
  return (
    <div className="pass-steps" role="region" aria-labelledby="pass-steps-title">
      <PassCardArt level={pass.level} compact />
      <div className="pass-steps-body">
        <h3 className="pass-steps-title" id="pass-steps-title">
          {PASS_WORDS.boxTitle}
        </h3>
        <p className="section-text">{PASS_WORDS.boxLede}</p>
        <ul className="pass-step-list">
          {pass.steps.map((s) => (
            <li key={s.key} className={s.done ? "is-done" : ""}>
              <span className="pass-step-mark" aria-hidden="true">
                {s.done ? "✓" : ""}
              </span>
              <span className="pass-step-name">
                {PASS_WORDS.steps[s.key]}
                {s.done && <span className="visually-hidden"> (done)</span>}
              </span>
              <span className="pass-step-xp">+{s.xp} XP</span>
            </li>
          ))}
        </ul>
        {next && (
          <a className="btn btn-primary btn-arrow" href={next.key === "guide_finished" ? "#/learn" : "#/practice"}>
            {next.key === "guide_finished" ? PASS_WORDS.stepGuideCta : PASS_WORDS.stepPracticeCta}
            <span className="btn-arrow-icon" aria-hidden="true" />
          </a>
        )}
        <p className="pass-steps-note">{PASS_WORDS.boxNote}</p>
      </div>
    </div>
  );
}

// The pass card itself: the card material, a gold ball resting on a slab.
function PassCardArt({ level, handle, compact = false }: { level: number; handle?: string | null; compact?: boolean }) {
  return (
    <div className={`pass-card sector-tile difficulty-medium ${compact ? "is-compact" : ""}`} aria-hidden="true">
      <TileMaterial />
      {/* The moment's title already says "League pass"; the name shows once. */}
      {compact && <span className="pass-card-kicker">{PASS_WORDS.momentKicker}</span>}
      <span className="pass-card-stage">
        <span className="pass-card-ball" />
        <span className="pass-card-slab" />
      </span>
      <span className="pass-card-foot">
        <span>Level {Math.max(level, 2)}</span>
        {handle && <span>{handle}</span>}
      </span>
    </div>
  );
}

// The one-time unlock moment (on Home, the first visit after the pass):
// the card rises, the gold ball drops onto it. It plays because of an action
// (reaching Level 2 or a class unlock), never loops, and Escape or Continue
// skips it. Under reduced motion it is a still card (CSS).
export function PassMoment({ pass, handle, onClose }: { pass: LeaguePass; handle: string | null; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useSheet(ref, onClose);
  return createPortal(
    <div className="pass-moment" role="dialog" aria-modal="true" aria-labelledby="pass-moment-title" ref={ref} tabIndex={-1}>
      <div className="pass-moment-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="pass-moment-body">
        <PassCardArt level={pass.level} handle={handle} />
        <div className="pass-moment-text">
          <h2 className="pass-moment-title" id="pass-moment-title">
            {PASS_WORDS.momentTitle}
          </h2>
          <p className="section-text">{pass.from_class && pass.level < 2 ? PASS_WORDS.momentClass : PASS_WORDS.momentText}</p>
          {pass.from_class && pass.level < 2 && <p className="section-text">{PASS_WORDS.momentText}</p>}
          <div className="pass-moment-actions">
            <button
              type="button"
              className="btn btn-primary btn-arrow"
              onClick={() => {
                onClose();
                document.getElementById("open-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              {PASS_WORDS.momentCta}
              <span className="btn-arrow-icon" aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-tertiary" onClick={onClose}>
              {PASS_WORDS.momentContinue}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
