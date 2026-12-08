// Drives the password-reset link repeatedly on dev and records what happens (#lnkbr,
// docs/decisions/2026-12-09-reset-link-driven.md). Dev project only.
//
//   1. start the dev server on your port        (preview_start "dev", or node scripts/worktree.mjs dev)
//   2. node scripts/drive-reset-link.mjs --port 3010 [--runs 12] [--repeat 3] [--late-minutes 11] [--only a,b] [--json out.json]
//
// WHAT IS REAL: the app's own "Forgot password" form, Supabase's /recover, token, /verify and code exchange, the app's
// callback, one headless Chrome. WHAT IS NOT: the mail. A delivered mail cannot be read from here, so the link is rebuilt
// from the token Supabase stored, with the same verifyLink(), authMail() and renderMail() the Send Email hook route uses.
// Nothing a mail service or mail app does to a message after our code hands it over is measured.
//
// Why 127.0.0.1 and not localhost: dev's redirect allow-list names localhost:3000 only, so a localhost:<other port> link is
// sent to the test site instead. Supabase accepts a loopback IP on any port, with no setting changed.
//
// Dev lets very few auth mails out an hour. Two ways round it, neither changing a setting:
//   --patient   wait and ask again when refused, so the real flow is collected over hours.
//   --api       links from the Admin API (generate_link): no mail, no limit, but NOT the app's flow. They carry no PKCE
//               code, so they only measure Supabase's side (is a link accepted, is it single use, does it age).
//
// Each run makes a throwaway login at a Resend sink address (delivered+...@resend.dev, reaches nobody) and deletes it.
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { loadEnv, projectRef } from "./lib/env.mjs";
import { scriptShelterId, scriptShelterHeaders } from "./lib/shelter-env.mjs";
import { launchBrowser } from "./lib/driven-session.mjs";
import { authMail, verifyLink } from "../src/lib/auth/auth-mail.ts";
import { renderMail } from "../src/lib/mail-layout.ts";

const opt = (name, fallback) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : fallback; };
const port = opt("--port");
if (!port) throw new Error("--port <your dev server's port> is required");
const RUNS = Number(opt("--runs", 12));
const REPEAT = Number(opt("--repeat", 3));
const LATE_MIN = Number(opt("--late-minutes", 0));
const only = opt("--only")?.split(",");
const PATIENT = process.argv.includes("--patient");
const API = process.argv.includes("--api");
const base = `http://127.0.0.1:${port}`;

const env = loadEnv("test");
const ref = projectRef(env);
if (ref !== "qxkmhwybjggxvsfxsxbd") throw new Error(`refusing: ${ref} is not the dev project`);
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const shelter = scriptShelterId(env);
if (!shelter) throw new Error("DEV_SHELTER_ID is not set in .env.local");
const db = createClient(supabaseUrl, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: scriptShelterHeaders(env) } });

async function sql(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query }) });
  const j = await r.json();
  if (!r.ok) throw new Error(`sql ${r.status}: ${j.message}`);
  return j;
}

// completeSignIn() signs out a login with no role, so each one gets a non-Admin role; which one does not matter to a reset.
const { data: roles, error: roleError } = await db.from("roles").select("id").eq("shelter_id", shelter).eq("is_admin", false).limit(1);
if (roleError || !roles?.length) throw new Error(`no role to give the throwaway login: ${roleError?.message ?? "none"}`);

const stamp = Date.now().toString(36);
const made = [];
let n = 0;
async function newLogin() {
  const email = `delivered+lnkbr-${port}-${stamp}-${++n}@resend.dev`;
  const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  made.push(data.user.id);
  const { error: e2 } = await db.from("user_roles").insert({ user_id: data.user.id, role_id: roles[0].id });
  if (e2) throw new Error(`user_roles: ${e2.message}`);
  return { email, id: data.user.id };
}

/** Tokens and codes are cut to eight characters: enough to tell two apart, useless to anyone reading the log. */
const short = (s) => s?.replace(/((?<=[?&#])(?:token|code|access_token|refresh_token)=(?:pkce_)?)([^&#]{8})[^&#]*/g, "$1$2…");

async function askForReset(page, login) {
  for (;;) {
    try {
      return await askOnce(page, login);
    } catch (e) {
      if (!PATIENT || !/rate limit/i.test(e.message)) throw e;
      await new Promise((done) => setTimeout(done, 5 * 60_000));
    }
  }
}

async function askOnce(page, login) {
  page.setDefaultTimeout(120_000); // a first compile on `next dev` can take most of a minute
  const asked = Date.now();
  await page.goto(`${base}/login/forgot`, { waitUntil: "networkidle" });
  await page.fill("#email", login.email);
  await page.locator("form button[type=submit]").click();
  // The form is replaced by the "sent" sentence; an error stays on the form in red.
  await page.waitForFunction(() => !document.querySelector("#email") || document.querySelector("form p.text-danger"), null, { timeout: 60000 });
  if (await page.locator("#email").count()) throw new Error(`reset request refused: ${await page.locator("form p.text-danger").innerText()}`);
  const [row] = await sql(`select token_hash from auth.one_time_tokens where user_id = '${login.id}' and token_type = 'recovery_token'`);
  if (!row) throw new Error("no recovery token stored after the request");
  const link = verifyLink(supabaseUrl, { token_hash: row.token_hash, email_action_type: "recovery", redirect_to: `${base}/auth/callback` });
  const content = authMail("recovery", link);
  const { html } = renderMail({ ...content, shelterName: "CooperJaidee" });
  const verifier = (await page.context().cookies()).some((c) => c.name.endsWith("-code-verifier"));
  return { asked, link, html, verifier };
}

/** Shows the mail in a tab of `context` and returns the button's address and the printed one, as a browser reads them. */
async function openMail(context, html) {
  const page = await context.newPage();
  await page.setContent(html);
  const href = await page.locator("a").first().getAttribute("href");
  const plain = await page.evaluate(() => [...document.querySelectorAll("p")].find((p) => p.textContent.startsWith("If the button"))?.lastChild.textContent);
  return { page, href, plain };
}

async function follow(page, go) {
  const hops = [];
  const seen = (r) => { if (r.request().isNavigationRequest()) hops.push(`${r.status()} ${short(r.url())}`); };
  page.on("response", seen);
  await go();
  await page.waitForURL((u) => /\/(account\/password|login)/.test(u.pathname) || u.host !== new URL(base).host && !u.host.endsWith("supabase.co"), { timeout: 60000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500); // the login page reads an error out of the fragment after it loads
  page.off("response", seen);
  const u = new URL(page.url());
  const ok = u.pathname === "/account/password" && u.searchParams.get("reset") === "1" && (await page.locator("input[type=password]").count()) > 0;
  const said = ok ? null : (await page.locator(".text-danger, [role=alert]:not(#__next-route-announcer__)").allInnerTexts()).join(" | ");
  return { ok, landing: short(page.url()), said, hops };
}

const click = (mail) => follow(mail.page, () => mail.page.locator("a").first().click());

// Each scenario returns one record per link opened. `expect` is what the code is meant to do, so a surprise stands out.
const scenarios = {
  "button-same-browser": { runs: RUNS, expect: true, async run(browser) {
    const context = await browser.newContext();
    const r = await askForReset(await context.newPage(), await newLogin());
    const mail = await openMail(context, r.html);
    const secs = (Date.now() - r.asked) / 1000;
    return [{ ...(await click(mail)), secs, verifier: r.verifier, href: short(mail.href), plain: short(mail.plain), identical: mail.href === mail.plain }];
  } },
  "pasted-address-same-browser": { runs: REPEAT, expect: true, async run(browser) {
    const context = await browser.newContext();
    const r = await askForReset(await context.newPage(), await newLogin());
    const mail = await openMail(context, r.html);
    const page = await context.newPage();
    return [{ ...(await follow(page, () => page.goto(mail.plain))), secs: (Date.now() - r.asked) / 1000, verifier: r.verifier }];
  } },
  "other-browser": { runs: REPEAT, expect: false, async run(browser) {
    const r = await askForReset(await (await browser.newContext()).newPage(), await newLogin());
    return [{ ...(await click(await openMail(await browser.newContext(), r.html))), secs: (Date.now() - r.asked) / 1000 }];
  } },
  "link-fetched-by-a-scanner-first": { runs: REPEAT, expect: false, async run(browser) {
    const context = await browser.newContext();
    const r = await askForReset(await context.newPage(), await newLogin());
    await fetch(r.link, { redirect: "manual" });
    return [{ ...(await click(await openMail(context, r.html))), secs: (Date.now() - r.asked) / 1000 }];
  } },
  "button-pressed-twice": { runs: REPEAT, expect: false, async run(browser) {
    const context = await browser.newContext();
    const r = await askForReset(await context.newPage(), await newLogin());
    const first = await click(await openMail(context, r.html));
    const second = await click(await openMail(context, r.html));
    return [{ ...second, firstOk: first.ok }];
  } },
  "asked-twice-opened-the-older-mail": { runs: REPEAT, expect: false, async run(browser) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const login = await newLogin();
    const older = await askForReset(page, login);
    await page.waitForTimeout(65_000); // Supabase refuses a second mail to one address inside a minute
    const newer = await askForReset(page, login);
    const a = await click(await openMail(context, older.html));
    const b = await click(await openMail(context, newer.html));
    return [{ ...a, thenNewerOk: b.ok, thenNewerSaid: b.said }];
  } },
  "google-button-pressed-in-between": { runs: REPEAT, expect: false, async run(browser) {
    const context = await browser.newContext();
    await context.addCookies([{ name: "locale", value: "en", url: base }]);
    const page = await context.newPage();
    const r = await askForReset(page, await newLogin());
    await page.route(/accounts\.google\.com|\/auth\/v1\/authorize/, (route) => route.abort()); // never reaches Google
    await page.goto(`${base}/login`, { waitUntil: "networkidle" });
    const started = page.waitForRequest(/\/auth\/v1\/authorize/, { timeout: 30000 });
    await page.getByRole("button", { name: /google/i }).click();
    await started;
    return [{ ...(await click(await openMail(context, r.html))), secs: (Date.now() - r.asked) / 1000 }];
  } },
};
if (LATE_MIN) scenarios[`opened-after-${LATE_MIN}-minutes`] = { runs: 1, expect: true, async run(browser) {
  const context = await browser.newContext();
  const r = await askForReset(await context.newPage(), await newLogin());
  await new Promise((done) => setTimeout(done, LATE_MIN * 60_000));
  return [{ ...(await click(await openMail(context, r.html))), secs: (Date.now() - r.asked) / 1000 }];
} };

/** An Admin API link, as the same mail would carry it. Supabase's answer to the link is what is recorded. */
async function apiLink(login) {
  const { data, error } = await db.auth.admin.generateLink({ type: "recovery", email: login.email, options: { redirectTo: `${base}/auth/callback` } });
  if (error) throw error;
  return { asked: Date.now(), link: data.properties.action_link };
}
async function verdict(link) {
  const r = await fetch(link, { redirect: "manual" });
  const to = new URL(r.headers.get("location") ?? "http://none/");
  const f = new URLSearchParams(to.hash.slice(1));
  return { ok: f.has("access_token"), code: f.get("error_code"), landing: short(to.href).slice(0, 160) };
}
const apiScenarios = {
  "api-link-opened-once": { runs: RUNS, expect: true, async run() {
    const r = await apiLink(await newLogin());
    return [{ ...(await verdict(r.link)), secs: (Date.now() - r.asked) / 1000 }];
  } },
  "api-link-opened-twice": { runs: REPEAT, expect: false, async run() {
    const r = await apiLink(await newLogin());
    await verdict(r.link);
    return [await verdict(r.link)];
  } },
  "api-older-link-after-a-newer-one": { runs: REPEAT, expect: false, async run() {
    const login = await newLogin();
    const older = await apiLink(login);
    await apiLink(login);
    return [await verdict(older.link)];
  } },
  "api-link-through-the-app": { runs: REPEAT, expect: false, async run(browser) {
    const r = await apiLink(await newLogin());
    const page = await (await browser.newContext()).newPage();
    page.setDefaultTimeout(120_000);
    return [await follow(page, () => page.goto(r.link))];
  } },
};
if (LATE_MIN) apiScenarios[`api-link-after-${LATE_MIN}-minutes`] = { runs: REPEAT, expect: true, async run() {
  const r = await apiLink(await newLogin());
  await new Promise((done) => setTimeout(done, LATE_MIN * 60_000));
  return [{ ...(await verdict(r.link)), secs: (Date.now() - r.asked) / 1000 }];
} };

const results = [];
const browser = await launchBrowser();
try {
  for (const [name, s] of Object.entries(API ? apiScenarios : scenarios)) {
    if (only && !only.includes(name)) continue;
    for (let i = 1; i <= s.runs; i++) {
      let records;
      try {
        records = await s.run(browser);
      } catch (e) {
        records = [{ ok: null, error: short(e.message.split("\n")[0]) }];
      }
      for (const c of browser.contexts()) await c.close();
      for (const rec of records) {
        results.push({ scenario: name, run: i, expected: s.expect, ...rec });
        if (opt("--json")) writeFileSync(opt("--json"), JSON.stringify(results, null, 2));
        console.log(`${new Date().toISOString()} ${rec.ok === null ? "HARNESS-ERROR" : rec.ok === s.expect ? "as-expected" : "SURPRISE"}  ${name} #${i}  ${JSON.stringify(rec)}`);
      }
    }
  }
} finally {
  await browser.close();
  for (const id of made) {
    await db.from("user_roles").delete().eq("user_id", id);
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) console.log(`could not delete throwaway login ${id}: ${error.message}`);
  }
}

console.log(`\nProject ${ref} (dev). ${made.length} throwaway logins made and removed.`);
for (const name of new Set(results.map((r) => r.scenario))) {
  const mine = results.filter((r) => r.scenario === name);
  console.log(`${name}: ${mine.filter((r) => r.ok === true).length} ${name.startsWith("api-link-through") || !name.startsWith("api-") ? 'reached "choose a new password"' : "accepted by Supabase"}, ${mine.filter((r) => r.ok === false).length} did not, ${mine.filter((r) => r.ok === null).length} harness errors, of ${mine.length}`);
}
if (opt("--json")) writeFileSync(opt("--json"), JSON.stringify(results, null, 2));
process.exitCode = results.some((r) => r.ok === null) ? 1 : 0;
