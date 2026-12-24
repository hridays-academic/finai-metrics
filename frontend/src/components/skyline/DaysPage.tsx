import { useState } from "react";
import { forgetRun } from "../../lib/skyline";
import { DayList, PlacePicker } from "./TestTools";

// #/days, previews only (phase 35): a link to every day, so a test never
// starts with a hunt for the right address. Opening one starts it afresh, in
// its own place or in the one picked here (phase 36).
export default function DaysPage() {
  const [at, setAt] = useState<string | null>(null);
  return (
    <div className="page sky-days">
      <h1 className="section-title">Every day</h1>
      <p className="section-text">Preview only. Pick a day to play it from the start. Nothing is saved.</p>
      <PlacePicker at={at} onPlace={setAt} />
      <DayList at={at} onDay={(n) => openFresh(n, at)} />
    </div>
  );
}

function openFresh(n: number, at: string | null): void {
  forgetRun(n);
  window.location.hash = `#/skyline?day=${n}${at ? `&place=${at}` : ""}`;
}
