import { chromium } from "playwright";
const [base, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=metal"] });
for (const look of ["paper", "arcade"]) for (const hash of ["#/", "#/skyline?day=1"]) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.addInitScript(() => localStorage.setItem("stackly_guide_seen", "1"));
  await p.goto(`${base}/?look=${look}${hash}`);
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${out}/${look}-${hash.includes("sky") ? "skyline" : "home"}.png` });
  await p.close();
}
await b.close();
