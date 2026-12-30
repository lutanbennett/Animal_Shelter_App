#!/usr/bin/env node
/**
 * #fchat t3, driven on dev against a running `next dev`: node scripts/prove-files-sentence.mjs --port <port>
 * A login holding ONLY the browse card gets an empty list for "show me the resident photos", with no hint of what it is
 * missing; an Admin asking the same gets files (so the sentence itself does find some). Reads only.
 */
import { signedInPage } from "./lib/driven-session.mjs";
import { exitWith } from "./lib/exit.mjs";

const port = process.argv[process.argv.indexOf("--port") + 1];
if (!process.argv.includes("--port") || !port) throw new Error("give --port <the dev server's port>");
const base = `http://localhost:${port}`;
const SENTENCE = "show me the resident photos";

async function ask(who) {
  const { browser, page } = await signedInPage({ args: [...who, "--port", port], base });
  try {
    await page.goto(`${base}/management/files`);
    await page.locator('input[name="ask"]').fill(SENTENCE);
    await page.locator('input[name="ask"]').press("Enter");
    await page.waitForURL(/said=/, { timeout: 90000 });
    await page.locator('main p[role="status"]').first().waitFor({ timeout: 90000 });
    return { url: new URL(page.url()).search, text: await page.locator("main").innerText(), files: await page.locator('main li a[target="_blank"]').count() };
  } finally {
    await browser.close();
  }
}

const browse = await ask(["--cards", "browse_files"]);
const admin = await ask(["admin"]);
console.log(`browse card only: ${browse.url}  files drawn: ${browse.files}`);
console.log(`admin:            ${admin.url}  files drawn: ${admin.files}`);
const problems = [];
if (!browse.url.includes("type=resident")) problems.push("the sentence did not set Belongs to = Resident");
if (browse.files !== 0 || !/(^|\n)0 files/.test(browse.text)) problems.push("the browse-only login did not get an empty list");
if (/not understood|permission|access|card/i.test(browse.text.split("Looking for something")[0])) problems.push("the page hints at what was withheld");
if (!admin.files) problems.push("the control found no files, so the empty list proves nothing");
console.log(problems.length ? `FAIL: ${problems.join("; ")}` : "PASS: empty list for the browse card, files for Admin");
await exitWith(problems.length ? 1 : 0);
