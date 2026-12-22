// Usage (with `npx vite --port 5199` running): node scripts/skyline/make-stills.mjs
// Writes public/skyline/stills/*.png. Needs PW_CHROMIUM (a headless shell with SwiftShader).
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 640, height: 640 } });
p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.goto("http://localhost:5199/scripts/skyline/stills.html");
await p.waitForFunction(() => window.done, null, { timeout: 120000 });
const shots = await p.evaluate(() => window.shots);
for (const s of shots) writeFileSync(`public/skyline/stills/${s.name}`, Buffer.from(s.data.split(",")[1], "base64"));
console.log(shots.length, "stills");
await b.close();
