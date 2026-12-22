import { useState } from "react";
import { getSound, setSound } from "../../lib/prefs";
import { SOUND } from "../../lib/chip";

// Phase 20: the sound switch floats over the Ripple map (clear glass). The
// same setting as Settings > Sound; off by default. Changes at once.
export default function SoundSwitch() {
  const [on, setOn] = useState(getSound);
  return (
    <button
      type="button"
      className="map-control glass-layer is-clear"
      aria-pressed={on}
      aria-label="Sound"
      onClick={() => {
        setSound(!on);
        setOn(!on);
        if (!on) SOUND.tick();
      }}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
        <path d="M2 6h3l4-3v10l-4-3H2z" />
        {on ? <path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6 6 0 0 1 0 9" stroke="currentColor" strokeWidth="1.5" fill="none" /> : <path d="M11 6l4 4M15 6l-4 4" stroke="currentColor" strokeWidth="1.5" />}
      </svg>
      {on ? "Sound on" : "Sound off"}
    </button>
  );
}
