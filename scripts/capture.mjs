// Saves real screenshots of the two live projects. Run on a machine with internet:
//   npx playwright install chromium   (once)
//   npm run capture          (Node 22.18+ reads the TypeScript data file directly)
import { chromium } from "playwright";
import { projects } from "../content/projects.ts";

const browser = await chromium.launch();
for (const p of projects) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const res = await page.goto(p.url, { waitUntil: "networkidle", timeout: 90000 });
    if (!res?.ok()) throw new Error(`HTTP ${res?.status()}`);
    await page.waitForTimeout(3000); // let 3D models and fonts settle
    await page.screenshot({ path: `public${p.image.src}`, type: "jpeg", quality: 85 });
    console.log(`saved public${p.image.src} — check it looks right`);
  } catch (e) {
    console.error(`could not capture ${p.text.en.name}: ${e.message}`);
    process.exitCode = 1;
  }
  await page.close();
}
await browser.close();
