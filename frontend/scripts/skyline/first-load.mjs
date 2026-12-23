// Phase 30: what a first visit downloads and when it shows something. A fresh profile each time, a visible window.
// node scripts/skyline/first-load.mjs <base> [times] [hash]
import { chromium } from "playwright";
const [base, times = "3", hash = "/#/skyline?day=1"] = process.argv.slice(2);
for (let i = 0; i < Number(times); i++) {
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, headless: false, args: ["--use-angle=metal"] });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 })).newPage();
  await p.addInitScript(() => {
    localStorage.setItem("stackly_guide_seen", "1");
    const w = (window.__t = {});
    const seen = () => {
      const s = document.querySelector(".world-still");
      if (s?.complete && s.naturalWidth && !w.still) w.still = Math.round(performance.now());
      if (document.querySelector(".sky-intro .btn-play") && !w.play) w.play = Math.round(performance.now());
      if (document.querySelector(".world-back.is-3d") && !w.live) w.live = Math.round(performance.now());
      if (!w.live) requestAnimationFrame(seen);
    };
    requestAnimationFrame(seen);
  });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Network.enable");
  const url = new Map(), size = new Map();
  const start = Date.now();
  let atLive = 0, sum = 0;
  cdp.on("Network.responseReceived", (e) => url.set(e.requestId, e.response.url));
  cdp.on("Network.loadingFinished", (e) => { sum += e.encodedDataLength; size.set(url.get(e.requestId), [e.encodedDataLength, Date.now() - start]); });
  await p.goto(base + hash);
  await p.waitForSelector(".world-back.is-3d", { timeout: 30000 });
  atLive = sum;
  await p.waitForTimeout(6000);
  console.log(`visit ${i + 1}: picture ${await p.evaluate(() => JSON.stringify(window.__t))} ms, ${(atLive / 1e6).toFixed(2)} MB by the live world, ${(sum / 1e6).toFixed(2)} MB after 6 s more`);
  if (!i) for (const [u, [n, t]] of [...size].sort((a, c) => c[1][0] - a[1][0]).slice(0, 14)) console.log(`   ${(n / 1e3).toFixed(0).padStart(6)} kB at ${String(t).padStart(5)} ms  ${u.replace(base, "").slice(0, 90)}`);
  await b.close();
}
