import { useCallback, useEffect, useState } from "react";
import { fetchLeaguePass, type LeaguePass } from "../lib/api";

// Phase 16: the League pass state for the signed-in student (services/
// progress.py pass_state). The server decides; this only reads it. Anything
// that can change it (a Practice quarter, the guide's last page, a class
// unlock) calls refreshLeaguePass(), and every mounted hook refetches.

const EVENT = "stackly:league-pass";

export function refreshLeaguePass(): void {
  window.dispatchEvent(new Event(EVENT));
}

export function useLeaguePass(signedIn: boolean | number): { pass: LeaguePass | null; reload: () => void } {
  const [pass, setPass] = useState<LeaguePass | null>(null);
  const reload = useCallback(() => {
    if (!signedIn) return setPass(null);
    fetchLeaguePass()
      .then(setPass)
      .catch(() => setPass(null));
  }, [signedIn]);
  useEffect(() => {
    reload();
    window.addEventListener(EVENT, reload);
    return () => window.removeEventListener(EVENT, reload);
  }, [reload]);
  return { pass, reload };
}

// Signed out, or signed in without the pass: live tiles show the pass as a
// prize. While the state loads, nothing changes. `required` is the server's
// switch (league config, 7 Dec): while the live league is open to everyone
// there is no prize to show.
export function showsPassPrize(signedIn: boolean, pass: LeaguePass | null, required: boolean): boolean {
  if (!required) return false;
  return !signedIn || (pass !== null && !pass.has_pass);
}
