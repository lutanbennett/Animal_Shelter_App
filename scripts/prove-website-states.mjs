// Drive one shelter's website through its three states on DEV and read each result back (#wbopn,
// docs/decisions/2026-12-01-website-three-states-on-dev.md). Dev only; it presses things, so it uses playwright-core.
//
//   1. `next dev` on --port N (DEV_SHELTER_ID set; PUBLIC_SITE unset, so the deployment floor is "open" and stands aside).
//   2. node scripts/prove-website-states.mjs --port N
//
// What it does, as a product administrator (dev-signin admin --aal2) in the console at /platform:
//   creates a shelter, adds it a web address, then presses Open, Switch off and Lock, reloading the console after each.
// What a visitor gets is read through the WORKER'S OWN host lookup (worker/shelter.mjs withShelter, against the dev
// database): the visitor's request carries only its Host; withShelter turns that into x-shelter-id and x-public-site
// exactly as on Cloudflare, and the copy is sent to `next dev`. So host -> shelter_hosts row -> shelters.public_site ->
// the page is all real; what it does NOT cover is Cloudflare routing the hostname to the Worker (that is DNS + a route).
// It removes the address and the shelter at the end (remove-shelter.mjs's rule: nothing else may point at it).
import { resolveShelterSite } from "../worker/shelter.mjs";
import { loadEnv } from "./lib/env.mjs";
import { signedInPage } from "./lib/driven-session.mjs";
import { exitWith } from "./lib/exit.mjs";

const port = process.argv[process.argv.indexOf("--port") + 1];
if (!process.argv.includes("--port") || !/^\d+$/.test(port ?? "")) {
  console.error("Usage: node scripts/prove-website-states.mjs --port <your dev port>");
  await exitWith(2);
}
const env = loadEnv("test");
const base = `http://localhost:${port}`;
const supa = (env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/$/, "");
const svc = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
const workerEnv = { SUPABASE_URL: supa, SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY };
const tag = Date.now().toString(36).slice(-5);
const key = `wlp-${tag}`;
const name = `Website lock proof ${tag}`;
const host = `${key}.proof.invalid`;
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) failed++; };

// A signed-out visitor arriving on `host`, through the Worker's lookup. Each call skips the Worker's one-minute
// cache by asking "later" than the last (the cache is what makes a change take "within a minute" on Cloudflare).
let clock = Date.now();
async function visit(path, signedIn) {
  clock += 120_000;
  // The same lookup withShelter makes (worker/shelter.mjs); the header-building below is withShelter's own, archived case included.
  const r = await resolveShelterSite(workerEnv, host, fetch, clock);
  const headers = {};
  if (r.id) headers["x-shelter-id"] = r.id;
  if (r.site) headers["x-public-site"] = r.site;
  if (r.archived) headers["x-public-site"] = "off";
  // Signed in: through the browser context, so a refreshed session cookie lands back in the browser (a separate fetch would
  // rotate the refresh token out from under it and sign the console out).
  const res = signedIn
    ? await signedIn.get(`${base}${path}`, { headers, maxRedirects: 0 })
    : await fetch(`${base}${path}`, { headers, redirect: "manual" });
  const status = signedIn ? res.status() : res.status;
  const location = (signedIn ? res.headers()["location"] : res.headers.get("location")) ?? "";
  const body = status === 200 ? await res.text() : "";
  return { site: headers["x-public-site"] ?? null, shelter: headers["x-shelter-id"] ?? null, status, location, body };
}

const isSite = (v) => v.status === 200 && !/construction/i.test(v.body) && /<title>/.test(v.body);
const isBuilding = (v) => v.status === 200 && /construction/i.test(v.body);
const toLogin = (v) => v.status === 307 && v.location.startsWith("/login");

async function rest(path, init = {}) {
  const r = await fetch(`${supa}/rest/v1/${path}`, { ...init, headers: { ...svc, "content-type": "application/json", ...(init.headers ?? {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`${path}: ${r.status} ${t}`);
  return t ? JSON.parse(t) : null;
}
const ownSite = async () => (await rest(`shelters?key=eq.${key}&select=id,public_site`))[0];

// A login of this port's own (not the shared dev-signin-admin, which another stream's sign-in can sign out mid-run),
// holding one harmless card, made a product administrator for this run only and removed from the list at the end.
const LOGIN = ["--cards", "view_residents", "--aal2", "--port", port, "--label", "wlp"];
const { browser, context, page } = await signedInPage({ args: LOGIN, base });
const users = await (await fetch(`${supa}/auth/v1/admin/users?per_page=1000`, { headers: svc })).json();
const me = (users.users ?? []).find((u) => /^dev-signin-.*wlp.*@example\.invalid$/.test(u.email ?? ""));
if (!me) throw new Error("could not find this run's dev-signin login");
await rest("product_admins", { method: "POST", body: JSON.stringify({ user_id: me.id, note: "prove-website-states.mjs, removed at the end" }), headers: { prefer: "resolution=ignore-duplicates" } });

let shelterId = null;
try {
  // 1. Onboard: create the shelter in the console.
  await page.goto(`${base}/platform`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Add a shelter" }).click();
  const form = page.locator("form").filter({ has: page.getByRole("heading", { name: "Create a shelter", exact: true }) });
  await form.getByLabel("Short name", { exact: true }).fill(key);
  await form.getByLabel("Shelter name", { exact: true }).fill(name);
  await form.getByRole("button", { name: "Create shelter" }).click();
  for (let i = 0; i < 20 && !shelterId; i++) { await page.waitForTimeout(1000); shelterId = (await ownSite())?.id ?? null; }
  const born = await ownSite();
  check(!!born, `console created shelter ${key}`);
  check(born?.public_site === "locked", `it was born locked (read back: ${born?.public_site})`);

  // 2. Map it a web address, in the console's Website tab.
  const openCard = async () => {
    await page.goto(`${base}/platform`, { waitUntil: "networkidle" });
    await page.getByRole("article").filter({ hasText: name }).getByRole("button", { name: "Settings" }).click();
  };
  await openCard();
  await page.getByRole("tab", { name: "Website" }).or(page.getByRole("button", { name: "Website", exact: true })).first().click();
  await page.getByLabel("Web address", { exact: true }).fill(host);
  await page.getByRole("button", { name: "Add address" }).click();
  let mapped = [];
  for (let i = 0; i < 20 && !mapped.length; i++) { await page.waitForTimeout(1000); mapped = await rest(`shelter_hosts?host=eq.${host}&select=shelter_id`); }
  check(mapped[0]?.shelter_id === shelterId, `console mapped ${host} to it`);

  // 3. Each state: read what a signed-out visitor (and, for off, a signed-in one) gets on that host.
  const readStates = async (state) => {
    const home = await visit("/"), adopt = await visit("/adopt"), staff = await visit("/", context.request);
    console.log(`      ${state}: worker sent x-public-site=${home.site}; / ${home.status}; /adopt ${adopt.status} ${adopt.location}; signed-in / ${staff.status} ${staff.location}`);
    check(home.shelter === shelterId, `${state}: the host resolves to this shelter`);
    return { home, adopt, staff };
  };
  let v = await readStates("locked");
  check(isBuilding(v.home) && toLogin(v.adopt), "locked: a visitor gets the construction page and website pages send them to sign in");
  check(isSite(v.staff), "locked: a signed-in login still sees the website");

  const press = async (label, want) => {
    await openCard();
    await page.getByText("Public website", { exact: true }).first().waitFor({ timeout: 2000 }).catch(() => {});
    for (const t of ["Contact", "Website"]) {
      if (await page.getByRole("button", { name: label }).count()) break;
      await page.getByRole("tab", { name: t }).or(page.getByRole("button", { name: t, exact: true })).first().click().catch(() => {});
    }
    await page.getByRole("button", { name: label }).click();
    let got = null;
    for (let i = 0; i < 20 && got !== want; i++) { await page.waitForTimeout(1000); got = (await ownSite()).public_site; }
    check(got === want, `pressed "${label}": the shelter reads ${got}`);
    // Reload the console and read its own words back, not only the row.
    await openCard();
    const words = { open: "Public website: open to visitors", off: "Public website: switched off", locked: "Public website: under construction" }[want];
    const panel = await page.locator("body").innerText();
    check(panel.includes(words), `after reload the console reads "${words}"`);
  };

  await press("Open the website", "open");
  v = await readStates("open");
  check(isSite(v.home) && v.adopt.status === 200, "open: a signed-out visitor sees the website");

  await press("Switch the website off", "off");
  v = await readStates("off");
  check(isBuilding(v.home) && toLogin(v.adopt), "off: a visitor gets what locked gives them");
  check(!isSite(v.staff), "off: a signed-in login is NOT shown the website either");

  await press("Lock the website", "locked");
  v = await readStates("locked again");
  check(isBuilding(v.home), "locked again: back to the construction page");
} catch (err) {
  console.error(`FAIL  ${err?.message ?? err}`);
  failed++;
  await page.screenshot({ path: `${process.env.TEMP ?? "."}/wlp-fail.png` }).catch(() => {});
} finally {
  await browser.close();
  await rest(`product_admins?user_id=eq.${me.id}`, { method: "DELETE" }).catch((e) => console.error(e.message));
  // Clean up: the address, then the shelter (shelter_hosts is ON DELETE RESTRICT). Nothing else points at it.
  if (shelterId) {
    await rest(`shelter_hosts?host=eq.${host}`, { method: "DELETE" }).catch((e) => console.error(e.message));
    await rest(`shelters?id=eq.${shelterId}`, { method: "DELETE" }).catch((e) => console.error(`cleanup: ${e.message}`));
    console.log(`cleaned up: ${(await rest(`shelters?key=eq.${key}&select=id`)).length === 0 ? "shelter and address removed" : "SHELTER STILL PRESENT"}`);
  }
}
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
await exitWith(failed ? 1 : 0);
