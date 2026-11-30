import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../../hooks/useOnceVisible";
import SiteFooter from "../SiteFooter";
import LiquidCursor from "../LiquidCursor";
import { HeroWaves } from "../league/CardArt";
import { arriveAt, coverAt, currentPage, dropPose, dwellProgress, riseProgress, Spring, storyBus, tiltAt } from "./guideMotion";
import { fetchPracticeCases } from "../../lib/api";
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
// container with a one-screen spacer after it (the dwell, where it sits flat
// to be read and used). The next page rises with the normal scroll, tilted
// -7deg, and straightens as its top reaches the top; the page underneath
// shrinks to 0.96 and darkens to 35%. All of it is scrubbed by the scroll
// position of .app-shell-content (the app's scroller), in one rAF-throttled
// listener, transform and opacity only. Reduced motion: the pages simply
// scroll. The last page is not sticky: it scrolls on like a normal page, so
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

  // Phase 13: the page-to-page motion follows the scroll position through a
  // critically damped spring, so a mouse wheel's steps become one smooth glide
  // and nothing snaps. Touch scrolling is native and untouched. Every page
  // rises this way (round 3); page 1's story follows its pause the same way.
  // As a page arrives, its object rides in a little behind it and settles
  // (arriveAt), and the balls on it drop in with page 1's bounce (dropPose).
  // All of it is a function of the scroll, so scrolling back plays it in reverse.
  useEffect(() => {
    const box = scroller();
    if (!box) return;
    const rise = new Map<number, Spring>(PAGES.map((_, i) => [i, new Spring(0)] as [number, Spring]).slice(1));
    const story = new Spring(0);
    // Each page's last arrival step, so an unchanged page costs nothing.
    const lastArrive = new Map<number, number>();
    let frame = 0;
    let lastTime = 0;
    let first = true;
    const paint = (now: number) => {
      frame = 0;
      const dt = lastTime ? (now - lastTime) / 1000 : 1 / 60;
      lastTime = now;
      const boxTop = box.getBoundingClientRect().top;
      const firstPage = pageRefs.current[0];
      if (!firstPage) return;
      const stickTop = parseFloat(getComputedStyle(firstPage).top) || 0;
      const height = firstPage.offsetHeight;
      const raw = PAGES.map((_, i) => {
        if (i === 0) return 1;
        const spacer = spacerRefs.current[i - 1];
        if (!spacer) return 0;
        const top = spacer.getBoundingClientRect().bottom - boxTop - stickTop;
        return riseProgress(top, height);
      });
      const spacer0 = spacerRefs.current[0];
      const dwell0 = spacer0 ? dwellProgress(spacer0.getBoundingClientRect().top - boxTop - stickTop, height) : 0;
      let moving = false;
      const shown = raw.slice();
      if (!still) {
        if (first) {
          rise.forEach((sp, i) => sp.jump(raw[i]));
          story.jump(dwell0);
        }
        // A settled spring lands exactly on its target, so nothing is left a hair out of place.
        rise.forEach((sp, i) => {
          sp.step(raw[i], dt);
          if (sp.settled(raw[i])) sp.jump(raw[i]);
          else moving = true;
          shown[i] = Math.min(1, Math.max(0, sp.value));
        });
        story.step(dwell0, dt);
        if (story.settled(dwell0)) story.jump(dwell0);
        else moving = true;
        storyBus.emit(0, story.value);
        shown.forEach((p, i) => {
          const sheet = sheetRefs.current[i];
          if (!sheet) return;
          const next = shown[i + 1] ?? 0;
          const { scale, dim } = coverAt(next);
          const tilt = tiltAt(p);
          // A spring-smoothed page is drawn where the spring is, not where the scroll put it.
          const lag = rise.has(i) ? (raw[i] - p) * height : 0;
          const parts = [];
          if (Math.abs(lag) > 0.05) parts.push(`translateY(${lag.toFixed(2)}px)`);
          if (tilt !== 0) parts.push(`rotate(${tilt.toFixed(3)}deg)`);
          if (scale !== 1) parts.push(`scale(${scale.toFixed(4)})`);
          sheet.style.transform = parts.join(" ");
          const shade = dimRefs.current[i];
          if (shade) shade.style.opacity = dim ? dim.toFixed(3) : "0";
          // Only the page rising and the page it covers are in motion.
          const active = (p > 0 && p < 1) || (next > 0 && next < 1) || Math.abs(lag) > 0.05;
          sheet.style.willChange = active ? "transform" : "";
          if (i > 0) arrive(i, sheet, p);
        });
      }
      first = false;
      const c = currentPage(raw);
      if (c !== currentRef.current) {
        currentRef.current = c;
        setCurrent(c);
      }
      // Keep going only while a spring is still catching up: nothing runs when idle.
      if (moving) frame = requestAnimationFrame(paint);
      else lastTime = 0;
    };
    // The object's settle and its balls' drop, drawn straight in the DOM.
    const DROP = 64; // px a ball falls from as its page arrives
    function arrive(i: number, sheet: HTMLElement, p: number) {
      const { y, scale, a } = arriveAt(p);
      if (lastArrive.get(i) === a) return; // unchanged: nothing to draw
      lastArrive.set(i, a);
      const stage = sheet.querySelector<HTMLElement>(".g3-stage");
      const balls = sheet.querySelectorAll<HTMLElement>(".g2-ball");
      if (a >= 1) {
        // Landed: nothing left inline.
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
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    paint(performance.now());
    box.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      box.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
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

  // Space / Page Down: the next page; Shift+Space / Page Up: the previous one.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const forward = (e.key === " " && !e.shiftKey) || e.key === "PageDown";
      const back = (e.key === " " && e.shiftKey) || e.key === "PageUp";
      if (!forward && !back) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.(INTERACTIVE)) return;
      const box = scroller();
      if (!box) return;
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
      box.scrollTo({ top: goTo, behavior: still ? "auto" : "smooth" });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [still]);

  return (
    <div className="guide2-page">
      <LiquidCursor zone=".guide2-page" />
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
              const top = restingTop(resumeAt - 1);
              const box = scroller();
              if (top !== null && box) box.scrollTo({ top, behavior: still ? "auto" : "smooth" });
            }}
          >
            Continue from page {resumeAt}
          </button>
        </div>
      )}
      <p className="g2-counter" aria-hidden="true">
        {current + 1} / {PAGES.length}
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
  const [lead, rest] = firstSentence(page.text);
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
