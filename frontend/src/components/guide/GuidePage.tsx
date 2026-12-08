import { COPY_V2 } from "../../lib/features";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import SiteFooter from "../SiteFooter";
import { HeroWaves } from "../league/CardArt";
import {
  arriveAt, BALL_MAX_SPEED, coverAt, currentPage, dropPose, FLING_S, GESTURE_GAP_MS, GLIDE_STIFFNESS, GuideTimeline, pageScroll, riseAt, Spring,
  STORY_LENGTH, storyBus, storyScroll, storyTime, tiltAt, timelineStops, wheelPixels, wheelStep,
} from "./guideMotion";
import { fetchPracticeCases, finishGuideStep } from "../../lib/api";
import { getAuthToken } from "../../lib/auth";
import { refreshLeaguePass } from "../../hooks/useLeaguePass";
import { recordUsage } from "../../lib/reports";
import GuideCompanyCard, { type GuideCompany } from "./GuideCompanyCard";
import { firstSentence, type GuideLayout, GuideLayoutContext } from "./guideLayout";
import {
  CluesObject, DropObject, LazyObject, MarginObject, QuartersObject, QuizObject, RevenueObject, ScoreObject, SectorObject,
  YourTurnObject,
} from "./guideObjects";

// The guide, #/learn (v3, 2026-11-19, Hriday: it must look like the same
// product as Home). Ten full-screen pages that stack as you scroll, like the
// services pages of kigo.studio (motion only): every page is sticky in ONE
// container. The next page rises, tilted -7deg, and straightens as its top
// reaches the top; the page underneath shrinks to 0.96 and darkens to 35%.
// Since round 4 of phase 13 the guide drives the scroll position itself from
// one heavy timeline (see the controller below), transform and opacity only;
// the dwell spacers stay in the markup with no height.
// Reduced motion: the pages simply scroll and fade in. The last page is not sticky: it scrolls on like a normal page, so
// it can be taller than the screen (its practice tiles on phones).
// Look: Home's own parts. The page background with Home's hero wave lines,
// Home's headline as the title (last word gold), the facts in the guide
// strip's panel, Home's body text, Home's slider object and the site's
// buttons. Real-company pages show a small version of that company's tile.

interface Fact {
  num: string;
  line: string;
}

interface Page {
  // The title in Home's headline style: the words before the gold one, and the gold word.
  title: [string, string];
  facts: Fact[];
  text: string;
  // Phase 17 (A56): the page in 40 words or fewer, shown with COPY_V2.
  textV2?: string;
  // A real company whose numbers the page uses: its small card sits beside them.
  company?: GuideCompany;
  // "clues" is filled in by GuidePage (it needs the Research link).
  object: ReactNode | "clues";
  // The layout pass (2026-11-24): Home's hero composition, per object.
  layout: GuideLayout;
}

// Wording approved by Hriday 2026-11-19 (vault: Areas/Guide v2 wording (for
// approval), "v3 restyle"; page 10's title "First forecast").
const PAGES: Page[] = [
  {
    title: ["Quarterly", "results"],
    facts: [
      { num: "4", line: "results each year" },
      { num: "45", line: "days at most to report them" },
      { num: "3", line: "numbers you forecast for each" },
    ],
    text:
      "A company's financial year is divided into four quarters of three months. After each quarter, the company publishes its results: how much it sold and how much profit it made. Companies listed in India must report within 45 days, or within 60 days after the last quarter of the year. You forecast three numbers before results day.",
    // A56 (7 Dec audit): 40 words at most. COPY_V2, DRAFT.
    textV2: "A company's year has four quarters of three months. After each, it publishes results: what it sold and what it kept as profit. Listed Indian companies report within 45 days (60 after the year's last quarter). You forecast three numbers.",
    object: <QuartersObject />,
    layout: "picker",
  },
  {
    title: ["Revenue", "growth"],
    company: "maruti",
    facts: [
      { num: "₹53,356 cr", line: "Maruti Suzuki's sales, Jul to Sep 2026" },
      { num: "₹42,344 cr", line: "the same months a year earlier" },
      { num: "26%", line: "revenue growth" },
    ],
    text:
      "Revenue is the money a company receives from its sales, before any costs. Revenue growth compares a quarter with the same quarter a year earlier: (this year − last year) ÷ last year. Maruti Suzuki's revenue rose from ₹42,344 crore to ₹53,356 crore, so it grew 26%. One crore is 1,00,00,000 rupees.",
    // A56 (7 Dec audit): 40 words at most. COPY_V2, DRAFT.
    textV2: "Revenue is the money a company takes in from sales, before costs. Growth compares a quarter with the same quarter a year earlier. Maruti Suzuki's revenue rose from ₹42,344 crore to ₹53,356 crore: 26% growth. One crore is 1,00,00,000 rupees.",
    object: <RevenueObject />,
    layout: "split",
  },
  {
    title: ["Operating", "margin"],
    company: "marico",
    facts: [
      { num: "₹100", line: "of sales" },
      { num: "₹18", line: "left over at Marico" },
      { num: "18.2%", line: "Marico's operating margin" },
    ],
    text:
      "Operating margin is the share of sales left after paying for materials, staff and other running costs. From July to September 2026, Marico had about ₹18 left from every ₹100 of sales, so its operating margin was 18.2%. A higher margin means more of each sale is left over.",
    // A56 (7 Dec audit): 40 words at most. COPY_V2, DRAFT.
    textV2: "Operating margin is the share of sales left after materials, staff and other running costs. From July to September 2026, Marico kept about ₹18 of every ₹100 of sales: a margin of 18.2%. Higher means more is left.",
    object: <MarginObject />,
    layout: "split",
  },
  {
    title: ["Sector", "number"],
    facts: [
      { num: "4", line: "sectors in the league" },
      { num: "1", line: "extra number for each company" },
      { num: "12", line: "sales reports a year from car and tractor makers" },
    ],
    text:
      "Each sector has one number that says the most about its quarter, and you forecast it as well. Not every company publishes this number, so some companies have only two numbers to forecast.",
    object: <SectorObject />,
    layout: "picker",
  },
  {
    title: ["Your", "range"],
    facts: [
      { num: "80%", line: "how confident your range should be" },
      { num: "8 of 10", line: "results should fall inside it" },
      { num: "2", line: "points lost for each point of width" },
    ],
    text:
      "No one knows the exact number before results day, so you give a range: a low and a high. Aim for a range that would contain the actual result 8 times out of 10. A narrow range misses often. A wide range rarely misses, but width reduces your score.",
    // A56 (7 Dec audit): 40 words at most. COPY_V2, DRAFT.
    textV2: "No one knows the number before results day, so you give a range: a low and a high. Aim to catch the result 8 times out of 10. Narrow ranges miss often; wide ones rarely miss, but width costs points.",
    object: <DropObject />,
    layout: "split",
  },
  {
    title: ["How you", "score"],
    company: "marico",
    facts: [
      { num: "100", line: "points to start" },
      { num: "−2", line: "for each point of width" },
      { num: "−20", line: "for each point you miss by" },
    ],
    text:
      "Each number you forecast starts at 100 points. Each percentage point of your range's width costs 2 points. If the result falls outside your range, each point you missed by costs 20 more. Scores cannot go below 0. Here the result is Marico's actual operating margin: 18.2%.",
    // A56 (7 Dec audit): 40 words at most. COPY_V2, DRAFT.
    textV2: "Each number starts at 100 points. Each percentage point of width costs 2. If the result lands outside, each point you missed by costs 20 more. Scores never go below 0. Here the result is Marico's operating margin: 18.2%.",
    object: <ScoreObject />,
    layout: "split",
  },
  {
    title: ["The lazy", "guess"],
    company: "maruti",
    facts: [
      { num: "+10", line: "bonus points" },
      { num: "13.1%", line: "Maruti Suzuki's growth a year before" },
      { num: "26%", line: "its actual growth" },
    ],
    text:
      "The lazy guess assumes the number will be the same as last year. If the middle of your range is closer to the result than the lazy guess, you earn 10 bonus points. If it is equally close, there is no bonus. For Maruti Suzuki, the lazy guess was 13.1%; its revenue actually grew 26%.",
    // A56 (7 Dec audit): 40 words at most. COPY_V2, DRAFT.
    textV2: "The lazy guess says nothing changes from last year. If your range's middle lands closer to the result than the lazy guess, you earn 10 bonus points; a tie earns none. For Maruti Suzuki it was 13.1%; revenue grew 26%.",
    object: <LazyObject />,
    layout: "split",
  },
  {
    title: ["Where to", "look"],
    facts: [
      { num: "1 year", line: "back: the same season" },
      { num: "1 quarter", line: "back: the latest results" },
      { num: "4", line: "sources worth checking" },
    ],
    text:
      "Good forecasts start from facts. Begin with the same quarter last year, because seasonal patterns repeat: festivals, monsoons and harvests come round every year. Then look at what has changed since.",
    object: "clues",
    layout: "picker",
  },
  {
    title: ["Check", "yourself"],
    facts: [
      { num: "3", line: "questions" },
      { num: "0", line: "points at stake" },
      { num: "+10", line: "bonus for beating the lazy guess" },
    ],
    text: "Three questions to check your understanding. Choose an answer to see the working.",
    object: <QuizObject />,
    layout: "stage",
  },
  {
    title: ["First", "forecast"],
    facts: [
      { num: "7", line: "practice companies" },
      { num: "3", line: "numbers to forecast for each" },
      { num: "80%", line: "the confidence to aim for" },
    ],
    text:
      "Start with a practice company. Its results are already published, so you see your score immediately. Mystery mode hides the company's name, so you forecast from the numbers alone. When a company opens for forecasts, you can forecast it in the league.",
    // A56 (7 Dec audit): 40 words at most. COPY_V2, DRAFT.
    textV2: "Start with a practice company. Its results are out, so you see your score at once. Mystery mode hides the name, so you forecast from the numbers alone. When a company opens, forecast it in the league.",
    object: <YourTurnObject />,
    layout: "stage",
  },
];

export const PAGE_COUNT = PAGES.length;

// The page a visitor reached, 1-based, kept in this browser only. Cleared on
// the first and last pages (nothing to come back to).
const GUIDE_PAGE_KEY = "stackly_guide_page";
export function readGuidePage(): number | null {
  try {
    const v = Number(localStorage.getItem(GUIDE_PAGE_KEY));
    return Number.isInteger(v) && v >= 2 && v < PAGE_COUNT ? v : null;
  } catch {
    return null;
  }
}
function saveGuidePage(index: number) {
  try {
    if (index === 0) return;
    if (index >= PAGE_COUNT - 1) localStorage.removeItem(GUIDE_PAGE_KEY);
    else localStorage.setItem(GUIDE_PAGE_KEY, String(index + 1));
  } catch {
    // storage unavailable: nothing to resume
  }
}

function scroller(): HTMLElement | null {
  return document.querySelector(".app-shell-content");
}

// A guide ball (.g2-ball) mid-drop: its skin lifted and squashed about its
// foot, its shadow wider and fainter the higher it is. null: at rest.
function dropBall(ball: HTMLElement, pose: { y: number; sx: number; sy: number } | null) {
  const skin = ball.querySelector<HTMLElement>(".g2-ball-skin");
  const shadow = ball.querySelector<HTMLElement>(".g2-ball-shadow");
  if (!pose || (pose.y < 0.05 && Math.abs(pose.sy - 1) < 1e-3)) {
    if (skin) skin.style.transform = "";
    if (shadow) shadow.style.transform = shadow.style.opacity = "";
    return;
  }
  if (skin) skin.style.transform = `translate3d(0, ${(-pose.y).toFixed(2)}px, 0) scale(${pose.sx.toFixed(4)}, ${pose.sy.toFixed(4)})`;
  if (shadow) {
    const k = 1 - Math.min(1, pose.y / 64);
    shadow.style.transform = `scale(${(1.25 - 0.25 * k).toFixed(3)}, ${(0.8 + 0.2 * k).toFixed(3)})`;
    shadow.style.opacity = (0.2 + 0.8 * k).toFixed(3);
  }
}

const INTERACTIVE = "input, textarea, select, button, a, [role='slider'], [contenteditable='true']";

export default function GuidePage({ onOpenResearch }: { onOpenResearch?: () => void }) {
  const [still] = useState(prefersReducedMotion);
  const [practiceCount, setPracticeCount] = useState<number | null>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLParagraphElement>(null);
  const dotsRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPracticeCases(true)
      .then((c) => !cancelled && setPracticeCount(c.length))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Phones: when a page doesn't fit, first hide the prompt (the button says
  // it), then put the made-up note on one line under the slider's scale.
  // Measured again when a readout grows. Offsets, not rects, so a tilted page
  // measures true; against the bottom padding, which Chrome's scrollHeight
  // ignores for a flex child.
  useLayoutEffect(() => {
    const stack = stackRef.current;
    if (!stack) return;
    const tighten = (inner: HTMLElement) => {
      // Drop the facts panel (kept for screen readers), then the prompt
      // (the control says it), then move the made-up note under the scale.
      const steps = ["is-tight-facts", "is-tight-a", "is-tight-b"];
      inner.classList.remove(...steps);
      const phone = window.matchMedia?.("(max-width: 640px)").matches ?? false;
      if (!phone || inner.clientHeight === 0 || inner.closest(".is-last")) return;
      const pad = parseFloat(getComputedStyle(inner).paddingBottom);
      const over = () =>
        Math.max(...[...inner.querySelectorAll<HTMLElement>(":scope > *, :scope > .g3-copy > *")].map((c) => c.offsetTop + c.offsetHeight)) -
        (inner.clientHeight - pad);
      for (const step of steps) if (over() > 0) inner.classList.add(step);
    };
    const fitAll = () => stack.querySelectorAll<HTMLElement>(".g3-inner").forEach(tighten);
    fitAll();
    document.fonts?.ready.then(fitAll).catch(() => {});
    window.addEventListener("resize", fitAll);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver((entries) => {
        for (const e of entries) {
          const inner = (e.target as HTMLElement).closest<HTMLElement>(".g3-inner");
          if (inner) tighten(inner);
        }
      });
      stack.querySelectorAll(".g2-side, .g2-bottom").forEach((el) => ro?.observe(el));
    }
    return () => {
      window.removeEventListener("resize", fitAll);
      ro?.disconnect();
    };
  }, []);
  const [current, setCurrent] = useState(0);
  const pageRefs = useRef<(HTMLElement | null)[]>([]);
  const sheetRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dimRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const spacerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const currentRef = useRef(0);
  // Where a visitor left off (G6). Read once; saved as they move.
  const [resumeAt, setResumeAt] = useState<number | null>(readGuidePage);
  useEffect(() => {
    if (current > 0) setResumeAt(null);
    saveGuidePage(current);
    // Phase 2 counts (totals only): the guide was opened, and reached its last page.
    recordUsage(current >= PAGE_COUNT - 1 ? "guide_finished" : "guide_started", "learn");
    if (current >= PAGE_COUNT - 1) recordUsage("guide_started", "learn");
    // Phase 16: reaching the last page is a one-time step towards the League
    // pass (20 XP, once; the server saves nothing for anyone who may not save).
    if (current >= PAGE_COUNT - 1 && getAuthToken()) {
      finishGuideStep()
        .then(() => refreshLeaguePass())
        .catch(() => {});
    }
  }, [current]);

  // Each page's resting scroll position: its top at the top of the visible area.
  function restingTop(i: number): number | null {
    const box = scroller();
    const page = pageRefs.current[i];
    if (!box || !page) return null;
    const boxTop = box.getBoundingClientRect().top;
    // The last page isn't sticky; it rests where the others stick.
    const first = pageRefs.current[0] ?? page;
    const stickTop = parseFloat(getComputedStyle(first).top) || 0;
    // Page i's natural top is the bottom of the spacer before it (spacers
    // never stick, so their position is real).
    const before = i === 0 ? page.parentElement : spacerRefs.current[i - 1];
    if (!before) return null;
    const natural = i === 0 ? before.getBoundingClientRect().top : before.getBoundingClientRect().bottom;
    return box.scrollTop + natural - boxTop - stickTop;
  }

  // Phase 13, round 4: one heavy timeline. The guide no longer lets the
  // browser scroll its pages. Wheel, trackpad, touch, keys and taps move a
  // target along one timeline (page 1's story, then a unit per page change,
  // pageScroll() of scrolling each); one critically damped spring
  // follows it, and everything is drawn from the spring's value in the same
  // frame: the scroll position, each page's rise and tilt, the page under it,
  // page 1's ball, cards and text, and each object's arrival. Nothing is read
  // from the layout while it moves (sizes are measured on resize), nothing
  // re-renders React until it rests, and nothing runs once it has stopped.
  // Past page 10 (its end and the footer) the page scrolls as normal.
  const controlRef = useRef<{ goToPage: (k: number) => void } | null>(null);
  useEffect(() => {
    const box = scroller();
    const root = rootRef.current;
    if (!box || !root || still) return;
    const N = PAGES.length;
    const timeline = new GuideTimeline(timelineStops(N));
    const FIRST = timeline.first;
    const LAST = timeline.last;
    const spring = new Spring(0, GLIDE_STIFFNESS);
    // H: a page's height; stride: the scroll from one page's rest to the
    // next (a page and its short spacer, so the next page's tilted corner is
    // out of sight while one rests).
    let H = 1;
    let stride = 1;
    let base = 0;
    let endTop = 0;
    const measure = () => {
      const first = pageRefs.current[0];
      if (!first) return;
      H = first.offsetHeight || 1;
      stride = H + (spacerRefs.current[0]?.offsetHeight ?? 0);
      base = restingTop(0) ?? 0;
      endTop = base + (N - 1) * stride;
    };
    const unit = () => pageScroll(H);
    const scrollFor = (x: number) => base + stride * Math.min(N - 1, Math.max(0, x - STORY_LENGTH));
    const xFor = (top: number, now: number) =>
      top <= base + 0.5 ? Math.min(now, STORY_LENGTH) : Math.min(LAST, STORY_LENGTH + (top - base) / stride);
    const visible = () => root.getClientRects().length > 0;

    // What was last drawn, so an unchanged part costs nothing.
    let written = box.scrollTop;
    let shownPage = -1;
    let lastT = -1;
    let lastResting = true;
    const drawn = new Map<number, string>();
    const lastArrive = new Map<number, number>();
    const stages = new Map<number, HTMLElement | null>();
    const counter = counterRef.current;

    const render = (x: number, resting: boolean, writeScroll = true) => {
      if (writeScroll) {
        const top = scrollFor(x);
        if (Math.abs(top - written) > 0.05) {
          box.scrollTop = top;
          written = top;
        }
      }
      const t = storyTime(x);
      if (t !== lastT || resting !== lastResting) {
        lastT = t;
        lastResting = resting;
        storyBus.emit(0, t, resting);
      }
      const rise = PAGES.map((_, k) => (k === 0 ? 1 : riseAt(x, k)));
      rise.forEach((p, k) => {
        const sheet = sheetRefs.current[k];
        if (!sheet) return;
        const next = rise[k + 1] ?? 0;
        const { scale, dim } = coverAt(next);
        const tilt = tiltAt(p);
        const parts = [];
        if (tilt !== 0) parts.push(`rotate(${tilt.toFixed(3)}deg)`);
        if (scale !== 1) parts.push(`scale(${scale.toFixed(4)})`);
        const key = `${parts.join(" ")}|${dim.toFixed(3)}`;
        if (drawn.get(k) !== key) {
          drawn.set(k, key);
          sheet.style.transform = parts.join(" ");
          const shade = dimRefs.current[k];
          if (shade) shade.style.opacity = dim ? dim.toFixed(3) : "0";
          // Only the page rising and the page it covers are in motion.
          sheet.style.willChange = (p > 0 && p < 1) || (next > 0 && next < 1) ? "transform" : "";
        }
        if (k > 0) arrive(k, sheet, p);
      });
      const c = currentPage(rise);
      if (c !== shownPage) {
        shownPage = c;
        if (counter) counter.textContent = `${c + 1} / ${N}`;
        const dots = dotsRef.current;
        if (dots) [...dots.children].forEach((d, i) => d.setAttribute("class", i === c ? "is-current" : i < c ? "is-done" : ""));
      }
      // React hears about the page only once everything has come to rest.
      if (resting && c !== currentRef.current) {
        currentRef.current = c;
        setCurrent(c);
      }
    };

    // The object's settle and its balls' drop, drawn straight in the DOM.
    const DROP = 64; // px a ball falls from as its page arrives
    function arrive(i: number, sheet: HTMLElement, p: number) {
      const { y, scale, a } = arriveAt(p);
      if (lastArrive.get(i) === a) return;
      lastArrive.set(i, a);
      if (!stages.has(i)) stages.set(i, sheet.querySelector<HTMLElement>(".g3-stage"));
      const stage = stages.get(i);
      const balls = sheet.querySelectorAll<HTMLElement>(".g2-ball");
      if (a >= 1) {
        if (stage) stage.style.transform = stage.style.willChange = "";
        balls.forEach((b) => dropBall(b, null));
        return;
      }
      if (stage) {
        stage.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        stage.style.willChange = a > 0 ? "transform" : "";
      }
      const pose = dropPose(a, DROP);
      balls.forEach((b) => dropBall(b, pose));
    }

    let frame = 0;
    let lastTime = 0;
    let paced = false; // the last move came from scrolling (not keys or a tap)
    const paint = (now: number) => {
      frame = 0;
      const dt = lastTime ? (now - lastTime) / 1000 : 1 / 60;
      lastTime = now;
      // Page 1's ball, after scrolling: no faster than BALL_MAX_SPEED. The
      // spring chases a point at most `room` ahead of itself (its top speed
      // is then omega * room / 2), so it speeds up and slows down smoothly; a
      // hard speed cap left kinks. The limit eases off just before page 2.
      let aim = timeline.target;
      if (paced && spring.value < STORY_LENGTH) {
        const ease = Math.min(1, Math.max(0, (spring.value - (STORY_LENGTH - 0.5)) / 0.5));
        const room = ((2 * BALL_MAX_SPEED) / Math.sqrt(GLIDE_STIFFNESS)) / Math.max(1e-3, 1 - ease * ease * (3 - 2 * ease));
        aim = spring.value + Math.max(-room, Math.min(room, aim - spring.value));
      }
      spring.step(aim, dt);
      // Within a third of a pixel and all but still: the last hair is invisible.
      const resting = spring.settled(timeline.target, 0.33 / unit());
      if (resting) spring.jump(timeline.target);
      spring.value = Math.min(LAST, Math.max(FIRST, spring.value));
      render(spring.value, resting);
      if (!resting) frame = requestAnimationFrame(paint);
      else lastTime = 0;
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
    };
    const atRest = () => !frame;

    // Past page 10's top (its end, the footer) the page scrolls natively; so
    // does anything above page 1, if there is any.
    const free = (top: number) => top > endTop + 1 || top < base - 1;
    let freeAt = -Infinity; // when the browser last scrolled natively from there
    const leaving = (d: number) =>
      atRest() && ((d > 0 && spring.value >= LAST - 1e-6) || (d < 0 && spring.value <= FIRST + 1e-6 && base > 1));

    // Wheel and trackpad: pixels, normalised; a pause ends the gesture.
    let lastWheel = -Infinity;
    let wheelEnd = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return; // pinch zoom
      const raw = wheelPixels(e.deltaY, e.deltaMode, H);
      if (!raw || Math.abs(e.deltaX) > Math.abs(raw)) return;
      const now = performance.now();
      const d = wheelStep(raw, now - lastWheel);
      if (free(box.scrollTop) || leaving(d)) {
        freeAt = now;
        return;
      }
      e.preventDefault();
      paced = true;
      if (now - lastWheel > GESTURE_GAP_MS) timeline.begin();
      lastWheel = now;
      timeline.move(d / unit());
      window.clearTimeout(wheelEnd);
      wheelEnd = window.setTimeout(() => {
        timeline.release();
        kick();
      }, GESTURE_GAP_MS);
      kick();
    };

    // Touch: the finger's travel, the same pixels as a wheel, plus a short
    // carry for a flick. A touch that starts on something the browser
    // wouldn't scroll from (the slabs, the sliders) is left to it, unchanged.
    let touch: { x0: number; y0: number; y: number; mode: "new" | "mine" | "native"; trail: { y: number; t: number }[] } | null = null;
    const ownGesture = (el: EventTarget | null) => {
      for (let n = el instanceof Element ? el : null; n && n !== root; n = n.parentElement) {
        if (n.matches("[role='slider'], input, textarea, select")) return true;
        if (/none|pan-x/.test(getComputedStyle(n).touchAction)) return true;
      }
      return false;
    };
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || ownGesture(e.target)) {
        touch = null;
        return;
      }
      const f = e.touches[0];
      touch = { x0: f.clientX, y0: f.clientY, y: f.clientY, mode: "new", trail: [{ y: f.clientY, t: e.timeStamp }] };
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!touch || e.touches.length !== 1) return;
      const f = e.touches[0];
      if (touch.mode === "new") {
        const dx = f.clientX - touch.x0;
        const dy = touch.y0 - f.clientY;
        touch.mode = Math.abs(dx) > Math.abs(dy) || free(box.scrollTop) || leaving(dy) ? "native" : "mine";
        if (touch.mode === "mine") {
          timeline.begin();
          paced = true;
        }
      }
      if (touch.mode === "native") {
        freeAt = performance.now();
        return;
      }
      if (e.cancelable) e.preventDefault();
      timeline.move((touch.y - f.clientY) / unit());
      touch.y = f.clientY;
      touch.trail.push({ y: f.clientY, t: e.timeStamp });
      while (touch.trail.length > 2 && e.timeStamp - touch.trail[0].t > 100) touch.trail.shift();
      kick();
    };
    const onTouchEnd = (e: TouchEvent) => {
      const t = touch;
      touch = null;
      if (!t || t.mode !== "mine") return;
      const a = t.trail[0];
      const b = t.trail[t.trail.length - 1];
      // Still moving when lifted: a flick carries on a little.
      if (e.type === "touchend" && b.t - a.t > 0 && e.timeStamp - b.t < 100) {
        const speed = ((a.y - b.y) / (b.t - a.t)) * 1000;
        timeline.move((speed * FLING_S) / unit());
      }
      timeline.release();
      kick();
    };

    // Scrolls the guide didn't make: the scrollbar, find in page, focus, a
    // restored position. Followed exactly; but one that carries in from the
    // free part (a wheel or a flick on page 10) is taken over, so it lands
    // on a page instead of flying through several.
    let lastOwn = { top: box.scrollTop, t: performance.now() };
    const onScroll = () => {
      const top = box.scrollTop;
      if (Math.abs(top - written) < 1.5) return;
      const now = performance.now();
      const speed = ((top - lastOwn.top) / stride / Math.max(1, now - lastOwn.t)) * 1000;
      lastOwn = { top, t: now };
      written = top;
      if (!visible()) return;
      if (free(top)) {
        stop();
        const edge = top > endTop ? LAST : FIRST;
        spring.jump(edge);
        timeline.goTo(edge);
        render(edge, true, false);
        return;
      }
      const x = xFor(top, spring.value);
      if (now - freeAt < 1200 && (spring.value === LAST || spring.value === FIRST)) {
        const edge = spring.value;
        freeAt = -Infinity;
        timeline.goTo(edge);
        timeline.begin();
        timeline.move(x - edge + speed * FLING_S);
        timeline.release();
        spring.jump(x);
        spring.velocity = Math.max(-3, Math.min(3, speed));
        kick();
        return;
      }
      stop();
      spring.jump(x);
      timeline.goTo(x);
      render(x, true, false);
    };

    // Keys: arrows to the next stop (page 1's cards, then pages); Space and
    // Page Down/Up to the next page. Each is one ~1.2 s glide.
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.(INTERACTIVE)) return;
      const k = e.key;
      const n = k === "ArrowDown" || k === "PageDown" || (k === " " && !e.shiftKey) ? 1 : k === "ArrowUp" || k === "PageUp" || (k === " " && e.shiftKey) ? -1 : 0;
      if (!n || !visible() || free(box.scrollTop) || leaving(n)) return;
      e.preventDefault();
      paced = false;
      timeline.step(n, !k.startsWith("Arrow"));
      kick();
    };

    controlRef.current = {
      goToPage: (k) => {
        paced = false;
        timeline.goTo(k === 0 ? FIRST : STORY_LENGTH + k);
        kick();
      },
    };
    const offSeek = storyBus.onSeek(0, (t) => {
      paced = false;
      timeline.goTo(storyScroll(t) * STORY_LENGTH);
      kick();
    });

    const onResize = () => {
      measure();
      written = -Infinity; // draw the scroll position again
      render(spring.value, atRest());
    };
    measure();
    const start = xFor(box.scrollTop, 0);
    spring.jump(start);
    timeline.goTo(start);
    render(start, true, false);
    document.fonts?.ready.then(onResize).catch(() => {});

    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("touchstart", onTouchStart, { passive: true });
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    root.addEventListener("touchend", onTouchEnd);
    root.addEventListener("touchcancel", onTouchEnd);
    box.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("keydown", onKey);
    return () => {
      stop();
      window.clearTimeout(wheelEnd);
      offSeek();
      controlRef.current = null;
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("touchstart", onTouchStart);
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("touchend", onTouchEnd);
      root.removeEventListener("touchcancel", onTouchEnd);
      box.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  // Reduced motion: the page simply scrolls; the counter follows it.
  useEffect(() => {
    const box = scroller();
    if (!box || !still) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const mid = box.getBoundingClientRect().top + box.clientHeight / 2;
      let c = 0;
      pageRefs.current.forEach((p, i) => {
        if (p && p.getBoundingClientRect().top <= mid) c = i;
      });
      if (c !== currentRef.current) {
        currentRef.current = c;
        setCurrent(c);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      box.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [still]);

  // Reduced motion: no rising or tilting; each page simply fades in the first
  // time it comes into view.
  useEffect(() => {
    if (!still || typeof IntersectionObserver === "undefined") return;
    const pages = pageRefs.current.filter((p): p is HTMLElement => !!p).slice(1);
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.remove("is-waiting");
          io.unobserve(e.target);
        }),
      { threshold: 0.12 }
    );
    pages.forEach((p) => {
      p.classList.add("is-waiting");
      io.observe(p);
    });
    return () => {
      io.disconnect();
      pages.forEach((p) => p.classList.remove("is-waiting"));
    };
  }, [still]);

  // Reduced motion: Space / Page Down jumps to the next page; Shift+Space /
  // Page Up to the previous one. (With motion, the timeline above has the keys.)
  useEffect(() => {
    if (!still) return;
    const onKey = (e: KeyboardEvent) => {
      const forward = (e.key === " " && !e.shiftKey) || e.key === "PageDown";
      const back = (e.key === " " && e.shiftKey) || e.key === "PageUp";
      if (!forward && !back) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.(INTERACTIVE)) return;
      const box = scroller();
      if (!box || !rootRef.current?.getClientRects().length) return;
      const here = box.scrollTop;
      const tops = PAGES.map((_, i) => restingTop(i));
      let goTo: number | null = null;
      if (forward) {
        goTo = tops.find((t) => t !== null && t > here + 2) ?? null;
      } else {
        const earlier = tops.filter((t): t is number => t !== null && t < here - 2);
        goTo = earlier.length ? earlier[earlier.length - 1] : null;
      }
      if (goTo === null) return;
      e.preventDefault();
      box.scrollTo({ top: goTo, behavior: "auto" });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [still]);

  return (
    <div className="guide2-page" ref={rootRef}>
      <h1 className="visually-hidden">How to play</h1>
      <div className={`g2-stack ${still ? "is-still" : ""}`} ref={stackRef}>
        {PAGES.map((page, i) => (
          <LayoutSection
            key={page.title.join(" ")}
            page={
              page.object === "clues"
                ? { ...page, object: <CluesObject onOpenResearch={onOpenResearch} /> }
                : i === PAGES.length - 1 && practiceCount
                  ? { ...page, facts: [{ num: String(practiceCount), line: "practice companies" }, ...page.facts.slice(1)] }
                  : page
            }
            index={i}
            sectionRef={(el) => {
              pageRefs.current[i] = el;
            }}
            sheetRef={(el) => {
              sheetRefs.current[i] = el;
            }}
            dimRef={(el) => {
              dimRefs.current[i] = el;
            }}
            spacerRef={(el) => {
              spacerRefs.current[i] = el;
            }}
          />
        ))}
      </div>
      {resumeAt !== null && current === 0 && (
        <div className="g2-resume">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              if (controlRef.current) return controlRef.current.goToPage(resumeAt - 1);
              const top = restingTop(resumeAt - 1);
              const box = scroller();
              if (top !== null && box) box.scrollTo({ top, behavior: "auto" });
            }}
          >
            Continue from page {resumeAt}
          </button>
        </div>
      )}
      {/* A55 (7 Dec audit): progress dots at the top, not a tiny counter at the bottom. */}
      <ol className="g2-dots" aria-hidden="true" ref={dotsRef}>
        {PAGES.map((_, i) => (
          <li key={i} className={i === current ? "is-current" : i < current ? "is-done" : ""} />
        ))}
      </ol>
      <p className="g2-counter" aria-hidden="true" ref={counterRef}>
        {`${current + 1} / ${PAGES.length}`}
      </p>
      <div className="page guide2-foot">
        <SiteFooter />
      </div>
    </div>
  );
}

interface SectionProps {
  page: Page;
  index: number;
  sectionRef: (el: HTMLElement | null) => void;
  sheetRef: (el: HTMLDivElement | null) => void;
  dimRef: (el: HTMLSpanElement | null) => void;
  spacerRef: (el: HTMLDivElement | null) => void;
}

// The layout pass (2026-11-24): Home's hero composition. Desktop: title,
// paragraph and facts on the left; the object at Home's scale on the right
// with its readout panel under it; the block centred in the screen. Phones:
// title, object (with the company card as its label), readout, paragraph,
// facts. Words as approved; only the first sentence changes colour.
// Phase 13: a title breaks only between words. If its longest word is wider
// than the column at the title's own size, the whole title shrinks just
// enough to fit (measured in the real font; again on resize and once fonts load).
function useFitTitle(words: string[]) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0;";
    const fit = () => {
      el.style.fontSize = "";
      const room = el.clientWidth;
      if (!room) return;
      el.appendChild(probe);
      let widest = 0;
      for (const w of words) {
        probe.textContent = w;
        widest = Math.max(widest, probe.offsetWidth);
      }
      probe.remove();
      if (widest > room) {
        const size = parseFloat(getComputedStyle(el).fontSize);
        el.style.fontSize = `${Math.floor(size * (room / widest) * 0.98)}px`;
      }
    };
    fit();
    document.fonts?.ready.then(fit).catch(() => {});
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(el.parentElement ?? el);
    window.addEventListener("resize", fit);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", fit);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words.join(" ")]);
  return ref;
}

function LayoutSection({ page, index, sectionRef, sheetRef, dimRef, spacerRef }: SectionProps) {
  const id = `g2-title-${index + 1}`;
  const titleRef = useFitTitle(page.title.join(" ").split(/\s+/));
  const last = index === PAGE_COUNT - 1;
  const layout = page.layout;
  const [lead, rest] = firstSentence(COPY_V2 && page.textV2 ? page.textV2 : page.text);
  return (
    <>
      <section className={`g2-page ${last ? "is-last" : ""}`} aria-labelledby={id} ref={sectionRef}>
        <div className="g2-sheet g3-sheet" ref={sheetRef}>
          <HeroWaves />
          <span className="g2-progress" style={{ ["--share" as string]: (index + 1) / PAGE_COUNT }} aria-hidden="true" />
          <div className={`g3-inner is-${layout}`}>
            <p className="visually-hidden">
              Page {index + 1} of {PAGE_COUNT}
            </p>
            <div className="g3-copy">
              <h2 className="hero-title g3-title" id={id} ref={titleRef}>
                {page.title[0]} <span className="hero-title-gold">{page.title[1]}</span>
              </h2>
              <p className="g3-para">
                <span className="g3-lead">{lead}</span>
                {rest && ` ${rest}`}
              </p>
              <ul className="g2-facts g3-facts strip-panel">
                {page.facts.map((f) => (
                  <li key={f.line}>
                    <span className="g2-fact-num">{f.num}</span> <span className="g2-fact-line">{f.line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="g3-stage">
              {page.company && <GuideCompanyCard company={page.company} className="g3-company" />}
              <GuideLayoutContext.Provider value={layout}>{page.object as ReactNode}</GuideLayoutContext.Provider>
            </div>
          </div>
          <span className="g2-dim" ref={dimRef} aria-hidden="true" />
        </div>
      </section>
      {!last && <div className="g2-dwell" ref={spacerRef} aria-hidden="true" />}
    </>
  );
}
