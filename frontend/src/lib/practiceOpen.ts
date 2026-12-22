import { useEffect, useState } from "react";

// Whether any practice quarter is approved (phase 22): App.tsx asks
// /api/practice/open and keeps the answer in localStorage, so the tab and
// Home's Practice section know it from the first paint of the next visit.
const KEY = "stackly-practice-open";
export const PRACTICE_OPEN_EVENT = "stackly:practice-open";

export function practiceOpenNow(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function usePracticeOpen(): boolean {
  const [open, setOpen] = useState(practiceOpenNow);
  useEffect(() => {
    const on = () => setOpen(practiceOpenNow());
    window.addEventListener(PRACTICE_OPEN_EVENT, on);
    return () => window.removeEventListener(PRACTICE_OPEN_EVENT, on);
  }, []);
  return open;
}
