import { forgetRun } from "../../lib/skyline";
import { DayList } from "./TestTools";

// #/days, previews only (phase 35): a link to every day, so a test never
// starts with a hunt for the right address. Opening one starts it afresh.
export default function DaysPage() {
  return (
    <div className="page sky-days">
      <h1 className="section-title">Every day</h1>
      <p className="section-text">Preview only. Pick a day to play it from the start. Nothing is saved.</p>
      <DayList onDay={openFresh} />
    </div>
  );
}

function openFresh(n: number): void {
  forgetRun(n);
  window.location.hash = `#/skyline?day=${n}`;
}
