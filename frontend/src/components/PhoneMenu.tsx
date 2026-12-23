import { useEffect, useRef, useState } from "react";
import { getSound, setSound } from "../lib/prefs";
import { SKY_SOUND } from "../lib/skySound";
import type { UserPublic } from "../lib/types";

// Phase 32: on a phone the top bar is the logo and one menu button. Signing
// in, Practice, sound, the sky and Settings live in it, so nothing sits over
// the building. DRAFT labels.
interface Props {
  user: UserPublic | null;
  practice: boolean;
  shop: boolean;
  skyLabel: string;
  onSky: () => void;
  onOpenAuth: () => void;
  onOpenSettings: () => void;
}

export default function PhoneMenu({ user, practice, shop, skyLabel, onSky, onOpenAuth, onOpenSettings }: Props) {
  const [open, setOpen] = useState(false);
  const [sound, setShown] = useState(getSound);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    setShown(getSound());
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      btn.current?.focus();
    };
    const gone = () => setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    window.addEventListener("hashchange", gone);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
      window.removeEventListener("hashchange", gone);
    };
  }, [open]);
  const then = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  return (
    <div className="phone-menu" ref={box}>
      <button ref={btn} type="button" className="icon-button phone-menu-button" aria-label="Menu" aria-expanded={open} aria-controls="phone-menu" onClick={() => setOpen(!open)}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 6.5h16M4 12h16M4 17.5h16" />}
        </svg>
      </button>
      {open && (
        <div className="phone-menu-list" id="phone-menu">
          <button type="button" onClick={then(onOpenAuth)}>
            {user ? "Your account" : "Sign in"}
          </button>
          {user && shop && (
            <a href="#/shop" onClick={() => setOpen(false)}>
              Shop
            </a>
          )}
          {practice && (
            <a href="#/practice" onClick={() => setOpen(false)}>
              Practice
            </a>
          )}
          <button
            type="button"
            aria-pressed={sound}
            onClick={() => {
              setSound(!sound);
              setShown(!sound);
              if (!sound) {
                SKY_SOUND.ready();
                SKY_SOUND.send();
              }
            }}
          >
            {sound ? "Sound: on" : "Sound: off"}
          </button>
          <button type="button" onClick={onSky}>
            {skyLabel}
          </button>
          <button type="button" onClick={then(onOpenSettings)}>
            Settings
          </button>
        </div>
      )}
    </div>
  );
}
