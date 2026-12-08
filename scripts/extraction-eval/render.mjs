// Renders the synthetic documents to ./fixtures/: <id>.png (what a scan is) and
// <id>.txt (what a PDF's text layer would give). The two "photo" ones are
// tilted, blurred and greyed. Needs Chrome; run only when fixtures.mjs changes.
//   node scripts/extraction-eval/render.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { FIXTURES } from "./fixtures.mjs";

const out = fileURLToPath(new URL("./fixtures/", import.meta.url));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 884, height: 400 } });
for (const f of FIXTURES) {
  await page.setContent(f.html);
  writeFileSync(`${out}${f.id}.txt`, (await page.innerText("body")).trim() + "\n");
  if (f.degraded) await page.addStyleTag({ content: "html{background:#777}body{transform:rotate(-2.2deg);filter:blur(0.7px) grayscale(1) contrast(0.8) brightness(0.92)}" });
  await page.screenshot({ path: `${out}${f.id}.png`, fullPage: true });
  console.log(f.id);
}
await browser.close();
