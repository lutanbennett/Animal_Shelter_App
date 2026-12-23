// Three critical write paths driven in a real headless Chrome against the dev server (#wrtst t4,
// docs/decisions/2026-12-23-wrtst-driven-paths.md). Dev project only.
//
//   1. start the dev server on your port   (preview_start "dev", or node scripts/worktree.mjs dev)
//   2. node scripts/drive-critical-paths.mjs --port 3003
//
// Paths: (1) sign in, (2) save a resident, (3) save a bill. Each is proved by SAVING, RELOADING and READING THE VALUE BACK,
// not by the page loading. Rows are named DRIVEN-<stamp> so they are plainly test rows on dev. Exit 1 if any path fails.
import { signedInPage } from "./lib/driven-session.mjs";

const i = process.argv.indexOf("--port");
const port = i > -1 ? process.argv[i + 1] : null;
if (!port) throw new Error("--port <your dev server's port> is required");
const base = `http://localhost:${port}`;
const stamp = Date.now().toString(36).toUpperCase();
const results = [];
const t0 = Date.now();

async function path(name, fn) {
  const s = Date.now();
  try { await fn(); results.push([name, "pass", Date.now() - s]); }
  catch (e) { if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/" + name.replace(/ /g,"-") + ".png" }).catch(() => {}); results.push([name, `FAIL: ${String(e.message).split("\n")[0]}`, Date.now() - s]); }
}
const need = (cond, msg) => { if (!cond) throw new Error(msg); };

const { browser, page } = await signedInPage({ args: ["admin", "--port", port], base });
page.setDefaultTimeout(30000);
try {
  await path("sign in", async () => {
    await page.goto(base + "/my");
    await page.waitForLoadState("networkidle");
    need(!page.url().includes("/login"), `sent to ${page.url()}`);
    await page.goto(base + "/residents"); // a second, card-guarded page, so "signed in" means a page behind the door opens
    need(!page.url().includes("/login"), `sent to ${page.url()}`);
    need(await page.locator("h1").first().isVisible(), "no heading on /residents");
  });

  // dev compiles a page on first visit and a recompile resets a half-filled form: warm every page first
  for (const p of ["/residents/new", "/bills/new"]) { await page.goto(base + p); await page.waitForLoadState("networkidle"); }

  const name = `DRIVEN-${stamp}`;
  await path("save a resident", async () => {
    await page.goto(base + "/residents/new");
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="name"]').fill(name);
    const nextBtn = page.getByRole("button", { name: /^next$/i });
    for (let step = 0; step < 6 && (await nextBtn.count()); step++) {
      for (const s of await page.locator("select[required]:visible").all()) if (!(await s.inputValue())) await s.selectOption({ index: 1 });
      if (await page.locator("#intakeDate:visible").count()) { const [y, m, d] = new Date().toISOString().slice(0, 10).split("-"); await page.locator("#intakeDate").fill(`${d}/${m}/${y}`); }
      await nextBtn.click();
    }
    await page.getByRole("button", { name: /register/i }).click();
    await page.waitForURL(/\/residents\/(?!new)[^/?]+$/, { timeout: 60000 });
    await page.reload();
    await page.waitForLoadState("networkidle");
    need((await page.locator("body").innerText()).includes(name), "resident name not on its page after reload");
    await page.goto(base + "/residents");
    await page.waitForLoadState("networkidle");
    need((await page.locator("body").innerText()).includes(name), "resident not in the list after reload");
  });

  const invoice = `DRIVEN-${stamp}`;
  await path("save a bill", async () => {
    await page.goto(base + "/bills/new");
    await page.waitForLoadState("networkidle");
    await page.locator('select[name="bill-supplier"]').selectOption({ index: 1 });
    await page.locator('input[name="bill-total"]').fill("123");
    await page.locator('input[name="bill-invoice-number"]').fill(invoice);
    await page.locator('select[name="line-type"]').first().selectOption({ label: "Other" }); // a utility type would demand a property
    await page.getByRole("button", { name: /save the bill/i }).click();
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/after-save.png", fullPage: true }).catch(() => {});
    // The save is a server action and takes seconds on a loaded machine: reload and look again, up to 5 times, rather than guess one wait.
    let found = false;
    for (let attempt = 0; attempt < 5 && !found; attempt++) {
      await page.waitForTimeout(6000);
      await page.goto(base + "/bills/list");
      await page.waitForLoadState("networkidle");
      await page.getByPlaceholder(/INV-0042/).fill(invoice);
      await page.getByRole("button", { name: /^find$/i }).click();
      await page.waitForTimeout(4000);
      found = (await page.locator("body").innerText()).includes(invoice);
    }
    need(found, "bill not found by its invoice number after reload");
  });
} finally {
  await browser.close();
}
console.log(`\ndriven paths (${port}), ${Math.round((Date.now() - t0) / 1000)}s total`);
for (const [n, r, ms] of results) console.log(`  ${r === "pass" ? "ok  " : "RED "} ${n} - ${r} (${(ms / 1000).toFixed(1)}s)`);
process.exitCode = results.some(([, r]) => r !== "pass") ? 1 : 0;
