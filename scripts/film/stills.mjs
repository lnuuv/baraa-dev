// Shoots the pictures of the simple page inside the 3D world itself, so the two versions of the site
// always show the same places. Run the site first, then:
//   npm run build && npm run start -- -p 3123
//   npm run stills                 (or: node scripts/film/stills.mjs http://localhost:3000 city,marj)
// Needs a browser with a real GPU: Microsoft Edge, or set CHANNEL=chrome.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp"; // comes with Next

const [, , origin = "http://localhost:3123", only = ""] = process.argv;

/** name → film label (lib/cinematic/film.ts), offset in timeline units, the picture's size, and the
 * language: where words stand beside the subject, Arabic has its own picture with the room on the right. */
const SHOTS = [
  ["city", "CITY", 0, 1600, 900],
  ["studio", "ROOM_REVEAL", 0.6, 1600, 900],
  ["corridor", "CORRIDOR_WALK", 0.4, 1600, 900],
  ["marj", "MARJ_FOCUS", -0.95, 1600, 900],
  ["agency", "AGENCY_FOCUS", -0.95, 1600, 900],
  ["yours", "YOURS_FOCUS", -0.5, 1600, 900],
  ["yours-ar", "YOURS_FOCUS", -0.5, 1600, 900, "/ar"],
  ["developer", "CHARACTER_PORTRAIT", -1.1, 1600, 900],
  ["developer-ar", "CHARACTER_PORTRAIT", -0.95, 1600, 900, "/ar"],
  ["door", "DOOR_TURN", 0.4, 1600, 900],
  ["portrait", "CHARACTER_PORTRAIT", 0.5, 828, 1035],
];

const wanted = SHOTS.filter(([name]) => !only || only.split(",").includes(name));
mkdirSync("public/stills", { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const key = ([, , , w, h, path = "/"]) => `${w} ${h} ${path}`;
for (const view of new Set(wanted.map(key))) {
  const [w, h, path] = view.split(" ").map((v, i) => (i < 2 ? Number(v) : v));
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.goto(`${origin}${path}?debug&view=film&quality=high`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__film?.world.stage >= 4 && window.__film.world.revealed, null, { timeout: 600000 });
  // the picture only: no words, no controls, no shade
  await page.addStyleTag({ content: "body > *:not(main), .beat, .writing, .reel-skip, .reel-shade, .reel-fade { visibility: hidden !important } .beat *, .writing * { visibility: hidden !important }" });
  for (const [name, label, offset] of wanted.filter((s) => key(s) === view)) {
    await page.evaluate(([l, o]) => window.__film.go(l, o), [label, offset]);
    await page.waitForTimeout(2500);
    const png = await page.screenshot({ type: "png", timeout: 120000 });
    const file = `public/stills/${name}.webp`;
    const { size } = await sharp(png).webp({ quality: 80, effort: 6 }).toFile(file);
    console.log(`${file}  ${Math.round(size / 1024)} KB`);
  }
  await page.close();
}
await browser.close();
