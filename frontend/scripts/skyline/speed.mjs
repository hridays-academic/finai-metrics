// Phase 27: a whole day on the real page, five 100s. For each part: pictures of the world drawn a second, and the longest wait.
// node scripts/skyline/speed.mjs <base> [sizes]   GL=metal for the GPU; otherwise SwiftShader with the CPU slowed 2x (the weak stand-in).
import { chromium } from "playwright";
const [base = "http://127.0.0.1:5173", sizes = "390x844,1440x900"] = process.argv.slice(2);
const metal = process.env.GL === "metal";
const ANSWERS = (process.env.ANSWERS ?? "dhobi|money back guarantee|dishwash bar|make soda ash|leather").split("|");
const args = metal ? ["--use-gl=angle", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args });
const probe = () => {
  const at = (window.__at = []);
  for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
    const clear = C.prototype.clear;
    C.prototype.clear = function (m) {
      const t = performance.now();
      if (t - (at[at.length - 1] ?? -9) > 6) at.push(t);
      return clear.call(this, m);
    };
  }
};
for (const sz of sizes.split(",")) {
  const [width, height] = sz.split("x").map(Number);
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: width < 700 ? 3 : 2 });
  await ctx.addInitScript(() => { localStorage.setItem("stackly_guide_seen", "1"); localStorage.setItem("stackly-mode", "light"); });
  await ctx.addInitScript(probe);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("ERR", e.message));
  if (!metal) await (await ctx.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: 2 });
  // The same small sum every time: if this grows, the machine is busy or hot, and the numbers below it are too low.
  const yardstick = () => p.evaluate(() => { const s = performance.now(); let x = 0; for (let i = 0; i < 6e7; i++) x = (x * 31 + i) | 0; return Math.round(performance.now() - s) + (x === 7 ? 1 : 0); });
  const during = async (fn) => {
    const from = await p.evaluate(() => performance.now());
    await fn();
    return p.evaluate((a) => {
      const f = window.__at.filter((t) => t >= a);
      const gaps = f.slice(1).map((t, i) => t - f[i]);
      if (window.__line) return Array.from({ length: Math.ceil((f[f.length - 1] - a) / 500) }, (_, k) => 2 * f.filter((t) => t >= a + k * 500 && t < a + k * 500 + 500).length).join(" ");
      return `${Math.round(((f.length - 1) / (f[f.length - 1] - f[0])) * 1000)} fps, longest ${Math.round(Math.max(...gaps))} ms`;
    }, from);
  };
  await p.goto(`${base}/#/`);
  await p.waitForTimeout(7000);
  console.log(sz, "yardstick", await yardstick(), "ms");
  console.log(sz, "home", await during(() => p.waitForTimeout(3000)));
  await p.goto(`${base}/#/skyline?day=1`);
  await p.waitForTimeout(6000);
  const drag = async () => {
    const x = width * 0.4;
    await p.mouse.move(x, height * 0.3);
    await p.mouse.down();
    for (let i = 0; i < 40; i++) { await p.mouse.move(x + Math.sin(i / 5) * width * 0.2, height * 0.3); await p.waitForTimeout(40); }
    await p.mouse.up();
  };
  console.log(sz, "turning the camera", await during(drag));
  await p.click(".sky-intro .btn-play");
  for (const [i, a] of ANSWERS.entries()) {
    await p.waitForSelector(".sky-turn .btn-play");
    await p.waitForTimeout(700);
    await p.click(".sky-turn .btn-play");
    await p.waitForSelector(".sky-answer");
    const typing = await during(async () => { await p.type(".sky-answer", a, { delay: 90 }); await p.waitForTimeout(700); });
    const result = await during(async () => { await p.keyboard.press("Enter"); await p.waitForSelector(".sky-result", { state: "attached" }); await p.waitForTimeout(6300); });
    const score = await p.evaluate(() => document.querySelector(".sky-result").innerText.match(/\d+/)?.[0]);
    console.log(sz, `turn ${i + 1} typing: ${typing}; the ${score}: ${result}`);
    await p.evaluate(() => document.querySelector(".answer-bar-continue").click());
  }
  await p.waitForSelector(".sky-who-button", { timeout: 20000 });
  await p.waitForTimeout(1500);
  if (process.env.LINE) await p.evaluate(() => (window.__line = true)); // pictures a second, half second by half second
  console.log(sz, "reveal", await during(async () => { await p.click(".sky-who-button"); await p.waitForTimeout(7000); }));
  console.log(sz, "yardstick after", await yardstick(), "ms");
  await ctx.close();
}
await b.close();
