// Time every page a login holding EXACTLY ONE card can open, and each page's filters, worst first (#bslow t2). READ ONLY.
//
//   node scripts/time-pages.mjs [--base http://localhost:<port>] [--cards a,b] [--pages /a,/b] [--rounds 2] [--filters 6] [--cards-per-page N] [--out file.json]
//   node scripts/time-pages.mjs --base https://test.lannacare.org           the test site (it shares dev's database and logins)
//   node scripts/time-pages.mjs --base <url> --cookies <file.json>          any site, with ONE existing session instead of card logins
//   node scripts/time-pages.mjs --size phone ...                          phone size (390x844, touch, mobile); default pc (1024x768) (#pgspd t2)
//   node scripts/time-pages.mjs --from <file.json>                          print the tables again from a saved run
//
// --pages /a,/b times only those addresses ([id] patterns as the coverage check prints them; include the list page that
// links to an [id] page, or there is no example to open). In Git Bash prefix the command with MSYS_NO_PATHCONV=1.
// --cards-per-page N stops loading a page once N one-card logins have timed it (a page many cards open is otherwise loaded
// once per card); the default is every card. --top N shortens the tables.
//
// What it does, per card: asks scripts/check-menu-coverage.mjs --card=<key> which pages that card alone may open (the page
// list is NOT rebuilt here), signs in through scripts/dev-signin.mjs --cards <key> (a throwaway login holding only that card,
// dev project only), and loads each page in headless Chrome with the browser cache off. A page with [id] in its address is
// given a real id by reading the links on the pages already visited; with none to be found it is listed as "no example".
// The first time a page is seen it also times that page's FILTERS (Lutan, 2026-12-26): every search box, drop-down and
// filter link that works through the address bar is loaded as its own address, up to --filters per page. A filter that
// only works inside the browser without changing the address is not seen by this tool.
//
// Figures, each in milliseconds from the moment the address is asked for:
//   first byte   the server started answering          server done   the whole page had arrived (streaming finished)
//   usable       loaded and the network went quiet (browser cache off, so a first visit, the slow case)
//   settled NO = the network never went quiet within 15 s of loading (usually pictures still arriving); "usable" is then a floor.
// and: pictures on the page and how many had not finished, the three slowest things each page fetched (in the saved file),
// first paint  something is on screen (FCP)     main content  the largest thing drawn (LCP, PerformanceObserver, buffered)
// tap          response to a press (INP: the slowest interaction, from the event-timing observer)
// jump         layout shift (CLS; 0 is none)
// Targets (good / poor): first byte 800 / 1800 ms, first paint 1800 / 3000, main content 2500 / 4000, tap 200 / 500, jump 0.1 / 0.25.
// A figure over good is marked *, over poor **; pages are ranked by how many figures are poor, then over good, then usable.
// HTML KB (the page itself, unpacked), all KB (everything sent over the wire), DOM nodes and table rows drawn.
// Database rows read by the server are NOT measured: nothing reports them to a browser, and adding that would change the app.
//
// READ ONLY: it only asks for addresses (GET). Any other request the page itself tries to send to the site is BLOCKED and
// counted, so a page that saves on load cannot save. It fills in nothing. To measure a tap it presses ONE control per page
// that saves nothing (a menu, a tab, a disclosure, a filter opener: SAFE below); anything that still tried to send would be
// refused by the same block. A page with nothing safe to press reads 'not measured', never a pass.
// Each login first proves the block: a POST to the site from the page must fail, or the run stops.
// With --cookies it creates nothing anywhere. Without it, dev-signin makes throwaway roles and logins on the DEV project
// (removed again at the end unless --keep-logins); dev-signin itself refuses any other project.
//
// Machine load moves every figure (CLAUDE.md, "Measuring the public site"): CPU % and running builds are sampled per card,
// the run refuses to start while a build runs (--allow-busy overrides), and samples taken while one ran are marked and
// left out of the ranking. `next dev` compiles a page on first visit, so on localhost each page's first sample is dropped.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launchBrowser, sessionCookies } from "./lib/driven-session.mjs";
import { exitWith } from "./lib/exit.mjs";

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const opt = (f, d = null) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const root = process.cwd();
const node = (script, args) => execFileSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", join(root, script), ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN; };
const TARGETS = { "first byte ms": [800, 1800], "first paint ms": [1800, 3000], "main content ms": [2500, 4000], "tap ms": [200, 500], jump: [0.1, 0.25] };
const grade = (k, v) => { const t = TARGETS[k]; return !t || !Number.isFinite(v) ? 0 : v > t[1] ? 2 : v > t[0] ? 1 : 0; };
const mark = (k, v) => (typeof v === "number" ? (Number.isFinite(v) ? v + ["", " *", " **"][grade(k, v)] : "not measured") : v);
const kb = (n) => (Number.isFinite(n) ? Math.round(n / 1024) : NaN);

function load() {
  if (process.platform !== "win32") return { cpu: NaN, builds: NaN };
  try {
    const out = execFileSync("powershell", ["-NoProfile", "-Command",
      "(Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average; Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ForEach-Object { $_.CommandLine }"], { encoding: "utf8" }).split(/\r?\n/);
    // A dev server's own PostCSS workers live under .next/dev/build: not a build. gates.mjs and next build are.
    const builds = out.slice(1).filter((l) => l && !/\.next[\\/]dev/.test(l) && /gates\.mjs|next(\.cmd)?"? build|next-build|build-worker/.test(l)).length;
    return { cpu: Number(out[0]), builds };
  } catch { return { cpu: NaN, builds: NaN }; }
}

/** The tables. `samples` is the saved run; nothing here touches a site. */
function report({ meta, samples, problems, blockedKinds = {} }) {
  const local = /\/\/(localhost|127\.0\.0\.1)/.test(meta.base);
  const seen = new Set();
  const usable = samples.filter((s) => {
    if (s.outcome !== "ok" || (s.busy && !meta.keepBusy)) return false;
    if (!local) return true;
    const first = !seen.has(s.key); seen.add(s.key); return !first; // next dev: the first visit is the compile
  });
  const by = new Map();
  for (const s of usable) (by.get(s.key) ?? by.set(s.key, []).get(s.key)).push(s);
  const rows = [...by].map(([key, list]) => {
    const worst = list.reduce((a, b) => (b.usable > a.usable ? b : a));
    return {
      page: key, "usable ms": median(list.map((s) => s.usable)), "server done ms": median(list.map((s) => s.serverDone)),
      "first byte ms": median(list.map((s) => s.ttfb)), "worst ms": worst.usable, "first paint ms": median(list.map((s) => s.paint ?? NaN)), "main content ms": median(list.map((s) => s.lcp ?? NaN)), "tap ms": median(list.map((s) => s.inp ?? NaN).filter(Number.isFinite)), "tap pressed": list.find((s) => s.pressed)?.pressed ?? (list[0].filter ? "-" : "nothing safe"), jump: median(list.map((s) => s.shift ?? NaN)), "HTML KB": kb(median(list.map((s) => s.htmlBytes))),
      "all KB": kb(median(list.map((s) => s.wireBytes))), "DOM nodes": median(list.map((s) => s.domNodes)), rows: median(list.map((s) => s.tableRows)),
      "pictures (unfinished)": `${median(list.map((s) => s.images ?? 0))} (${median(list.map((s) => s.imagesUnfinished ?? 0))})`, settled: list.every((s) => s.settled) ? "yes" : "NO",
      samples: list.length, cards: new Set(list.map((s) => s.card)).size, "worst card": worst.card, kind: list[0].filter ? "filter" : "page",
    };
  }).map((r) => { const g = Object.keys(TARGETS).map((k) => grade(k, r[k])); return { ...r, poor: g.filter((x) => x === 2).length, over: g.filter((x) => x === 1).length }; })
    .sort((a, b) => b.poor - a.poor || b.over - a.over || b["usable ms"] - a["usable ms"]);
  const show = (r) => { const { kind, poor, over, ...o } = r; for (const k of Object.keys(TARGETS)) o[k] = mark(k, o[k]); return o; };
  const top = Number(opt("--top", "0")) || rows.length;
  console.log(`\n=== ${meta.base}  size ${meta.size ?? "pc"}  (${meta.started})  ${local ? "next dev or a local server; first visit of each page dropped" : "deployed site"}`);
  console.log(`machine load: cpu ${meta.cpuMin}-${meta.cpuMax}% over ${meta.loadSamples} samples; build seen on this PC during run: ${meta.anyBuild ? (meta.keepBusy ? (local ? "YES, and --allow-busy kept those samples: NOT a clean reading" : "YES; the server is another machine, so first byte and server done stand, but usable includes this PC's browser and is inflated") : "YES (those samples are left out)") : "no"}`);
  console.log(`\n--- Pages, worst first (median of its samples) ---`);
  console.log("(* over the good target, ** over the poor one; 'not measured' is not a pass)");
  console.table(rows.filter((r) => r.kind === "page").slice(0, top).map(show));
  console.log(`--- Filters and searches, worst first (page ?filter) ---`);
  console.table(rows.filter((r) => r.kind === "filter").slice(0, top).map(show));
  const bad = samples.filter((s) => s.outcome !== "ok");
  const tally = new Map();
  for (const s of bad) { const k = `${s.outcome}  ${s.key}`; (tally.get(k) ?? tally.set(k, new Set()).get(k)).add(s.card); }
  console.log(`--- Could not be opened, and why: ${tally.size} (timeouts and the offline page are FINDINGS; a redirect is the app sending the login elsewhere) ---`);
  for (const [k, cards] of [...tally].sort()) console.log(`  ${k}   [${cards.size} card(s): ${[...cards].slice(0, 4).join(", ")}${cards.size > 4 ? ", ..." : ""}]`);
  if (problems.length) { console.log(`--- Could not be run: ${problems.length} ---`); for (const p of problems) console.log("  " + p); }
  const blocked = samples.reduce((n, s) => n + (s.blocked ?? 0), 0);
  for (const [k, n] of Object.entries(blockedKinds).sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(`  blocked ${String(n).padStart(5)} x  ${k}`);
  console.log(`\n${samples.length} loads, ${usable.length} ranked, ${samples.filter((s) => s.busy).length} taken while a build ran. Requests other than GET that pages tried to send and this tool blocked: ${blocked}.`);
}

if (opt("--from")) { report(JSON.parse(readFileSync(opt("--from"), "utf8"))); await exitWith(0); }

const port = (() => { try { return readFileSync(join(root, ".port"), "utf8").trim(); } catch { return "3000"; } })();
const base = (opt("--base") ?? `http://localhost:${port}`).replace(/\/$/, "");
const rounds = Number(opt("--rounds", "2"));
const size = opt("--size", "pc");
const SIZES = { pc: { viewport: { width: 1024, height: 768 } }, phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } };
if (!SIZES[size]) { console.error(`--size must be phone or pc, not ${size}`); await exitWith(2); }
const maxFilters = Number(opt("--filters", "6"));
const timeout = Number(opt("--timeout", "60000"));
const label = opt("--label", `tp${port}`);
const cookieFile = opt("--cookies");
const out = opt("--out", join(tmpdir(), `time-pages-${new Date().toISOString().replace(/[:.]/g, "-")}.json`));

const first = load();
console.log(`machine load at start: cpu=${first.cpu}% builds/gates running=${first.builds}`);
const remote = !/\/\/(localhost|127\.0\.0\.1)/.test(base);
const keepBusy = has("--allow-busy") || remote; // a remote server does not share this PC's load; its samples are kept and labelled
if (first.builds > 0 && !keepBusy) {
  console.error("A build or gates run is going on this PC; a timing taken now is not a reading. Wait, or pass --allow-busy.");
  await exitWith(2);
}

/** The pages one card alone may open, from the coverage check's own answer. */
function pagesOf(card) {
  // The check prints the card's block and then carries on to its full report and that report's exit code (1 while any page
  // is unaccepted), so a non-zero exit is not a failure here: read what it printed, up to the full report.
  let text;
  try { text = node("scripts/check-menu-coverage.mjs", [`--card=${card}`]); } catch (e) { text = String(e.stdout ?? ""); if (!text.includes("=== " + card)) throw e; }
  return [...text.split("--- Per card")[0].matchAll(/^\s+(?:ok\s+|NOT REACHED\s+)(\/\S*)/gm)].map((m) => m[1]);
}
const { CARD_KEYS } = await (await import("./lib/load-cards.mjs")).loadCards(root);
const cards = opt("--cards") ? opt("--cards").split(",").map((c) => c.trim()).filter(Boolean) : CARD_KEYS;
const plan = []; // { card, pages }
const problems = [];
if (cookieFile) {
  // One existing session: every page any card opens, asked of that session. Nothing is created anywhere.
  const all = new Set();
  for (const c of CARD_KEYS) for (const p of pagesOf(c)) all.add(p);
  plan.push({ card: "(the session given)", pages: [...all].sort() });
} else for (const card of cards) {
  try { plan.push({ card, pages: pagesOf(card).sort() }); } catch (e) { problems.push(`${card}: page list failed: ${String(e.message).split("\n")[0]}`); }
}
const only = opt("--pages")?.split(",").map((p) => p.trim()).filter(Boolean);
if (only) {
  for (const p of plan) p.pages = p.pages.filter((x) => only.includes(x));
  for (const x of only) if (!plan.some((p) => p.pages.includes(x))) problems.push(`${x}: none of the chosen logins opens it`);
}
console.log(`${plan.length} login(s), ${plan.reduce((n, p) => n + p.pages.length, 0)} card-and-page pairs, ${rounds} round(s), against ${base}`);

const browser = await launchBrowser();
const samples = [];
const loads = [first];
const linkPool = new Set(); // every same-site path seen in a link, to give [id] pages a real id
const filtersDone = new Set();
const origin = new URL(base).origin;

async function visit(page, cdp, net, card, key, url, filter) {
  net.wire = 0; net.blocked = 0;
  const s = { card, key, url: url.replace(origin, ""), filter, busy: loads.at(-1).builds > 0, cpu: loads.at(-1).cpu };
  const t0 = Date.now();
  try {
    const res = await page.goto(url, { waitUntil: "load", timeout });
    const idle = await page.waitForLoadState("networkidle", { timeout: 15000 }).then(() => true, () => false);
    s.usable = Date.now() - t0 - (idle ? 500 : 0); // networkidle is "quiet for 500 ms"
    s.settled = idle;
    const m = await page.evaluate(() => {
      const n = performance.getEntriesByType("navigation")[0];
      return {
        paint: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? NaN),
        shift: Math.round((window.__shift ?? 0) * 1000) / 1000,
        ttfb: Math.round(n.responseStart), serverDone: Math.round(n.responseEnd), htmlBytes: n.decodedBodySize,
        domNodes: document.getElementsByTagName("*").length, tableRows: document.querySelectorAll("tr").length,
        images: document.images.length, imagesUnfinished: [...document.images].filter((i) => !i.complete).length,
        slowest: performance.getEntriesByType("resource").sort((a, b) => b.duration - a.duration).slice(0, 3).map((e) => Math.round(e.duration) + " ms " + new URL(e.name).pathname.replace(/[0-9A-Za-z_-]{20,}/g, "<id>")),
        lcp: Math.round(window.__lcp ?? NaN),
        offline: /offline for a moment/i.test(document.body?.innerText ?? ""), path: location.pathname,
        links: [...document.querySelectorAll("a[href]")].map((a) => { try { const u = new URL(a.href); return u.origin === location.origin ? u.pathname : null; } catch { return null; } }).filter(Boolean),
      };
    });
    for (const l of m.links) linkPool.add(l);
    delete m.links;
    Object.assign(s, m, { status: res?.status() ?? 0 });
    const want = new URL(url).pathname;
    if (!filter && !m.offline && s.status < 400 && m.path === new URL(url).pathname) Object.assign(s, await tap(page));
    s.outcome = m.offline ? "OFFLINE PAGE (the Worker gave up waiting)" : s.status >= 400 ? `HTTP ${s.status}` : m.path !== want ? `redirected to ${m.path}` : "ok";
  } catch (e) {
    s.usable = Date.now() - t0;
    s.outcome = /Timeout/i.test(e.message) ? `TIMEOUT after ${timeout} ms` : `failed: ${String(e.message).split("\n")[0].slice(0, 80)}`;
  }
  s.wireBytes = net.wire; s.blocked = net.blocked;
  samples.push(s);
  console.log(`  ${String(s.usable).padStart(6)} ms  ${s.outcome === "ok" ? `byte ${s.ttfb} done ${s.serverDone} html ${kb(s.htmlBytes)}KB all ${kb(s.wireBytes)}KB` : s.outcome}  ${s.url}`);
  return s;
}

// Controls that open or switch something and save nothing. A submit button, or anything worded like an action, is never pressed.
const SAFE = 'summary, [role="tab"], button[aria-expanded], button[aria-haspopup], [role="button"][aria-expanded]';
const UNSAFE = /save|delete|remove|submit|send|archive|sign ?out|log ?out|approve|reject|confirm|upload|add|create|print|download|export/i;
/** Press one safe control and read the slowest interaction the page recorded (INP). */
async function tap(page) {
  const handle = await page.evaluateHandle(([safe, unsafe]) => {
    const re = new RegExp(unsafe, "i");
    // A control in the page body first; the header's menu (the same on every page) only when the body has none.
    const all = [...document.querySelectorAll(safe)];
    return [...all.filter((e) => e.closest("main")), ...all.filter((e) => !e.closest("main"))].find((e) => {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || e.closest("[disabled]") || (e.tagName === "BUTTON" && e.form && (e.getAttribute("type") ?? "submit") === "submit")) return false;
      return !re.test((e.textContent ?? "") + " " + (e.getAttribute("aria-label") ?? ""));
    }) ?? null;
  }, [SAFE, UNSAFE.source]);
  const el = handle.asElement();
  if (!el) return { inp: NaN, pressed: null };
  // Labelled by what it is, never by a record's or a person's name (the repository is public).
  const pressed = await el.evaluate((e) => (e.getAttribute("role") || e.tagName.toLowerCase()) + (e.closest("main") ? " in the page" : " in the header"));
  try {
    await el.click({ timeout: 3000 });
    await page.waitForTimeout(600); // event timing reports after the next paint
    const inp = await page.evaluate(() => window.__inp ?? NaN);
    await page.keyboard.press("Escape").catch(() => {});
    return { inp: Math.round(inp), pressed };
  } catch { return { inp: NaN, pressed: pressed + " (press failed)" }; }
}

/** Address-bar filters on the page now showing: GET forms' search boxes and drop-downs, and links to this page with a query. */
const findFilters = (page) => page.evaluate(() => {
  const here = location.pathname, out = [];
  const word = ([...document.querySelectorAll("td, li a, main a, h2, h3")].map((e) => (e.textContent ?? "").match(/[A-Za-z\u0E00-\u0E7F]{4,}/)?.[0]).find(Boolean)) ?? "a";
  for (const f of document.querySelectorAll("form")) {
    // A filter form says so: an explicit GET, or an address to go to. A bare <form> is a client-side edit form, not a filter.
    if (!f.hasAttribute("method") && !f.getAttribute("action")) continue;
    if ((f.getAttribute("method") ?? "get").toLowerCase() !== "get" || f.querySelector('input[name^="$ACTION"]')) continue;
    const action = new URL(f.getAttribute("action") || here, location.href);
    if (action.origin !== location.origin) continue;
    for (const el of f.querySelectorAll("input[name], select[name]")) {
      let v = null;
      if (el.tagName === "SELECT") v = [...el.options].map((o) => o.value).find((x) => x && x !== el.value) ?? null;
      else if (["text", "search", ""].includes((el.getAttribute("type") ?? "").toLowerCase())) v = word;
      if (v !== null) out.push(`${action.pathname}?${new URLSearchParams({ [el.name]: v })}`);
    }
  }
  const keys = new Set();
  for (const a of document.querySelectorAll("a[href]")) {
    let u; try { u = new URL(a.href); } catch { continue; }
    if (u.origin !== location.origin || u.pathname !== here || !u.search || u.search === location.search) continue;
    const k = [...u.searchParams.keys()].sort().join("&");
    if (keys.has(k)) continue;
    keys.add(k); out.push(u.pathname + u.search);
  }
  return [...new Set(out)];
});

function resolve(pattern) {
  if (!pattern.includes("[")) return pattern;
  const re = new RegExp("^" + pattern.split("/").map((seg) => (seg.startsWith("[") ? "[^/]+" : seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("/") + "$");
  // "new" and the like are their own pages, not an id.
  return [...linkPool].find((l) => re.test(l) && !l.split("/").some((seg, i) => pattern.split("/")[i]?.startsWith("[") && /^(new|import|edit|export|print)$/.test(seg))) ?? null;
}

const madeLogins = [];
const blockedKinds = new Map();
const cardsPerPage = Number(opt("--cards-per-page", "0")); // 0 = every card that opens the page
const visitedBy = new Map(); // page -> how many logins have loaded it
for (const { card, pages: allPages } of plan) {
  const pages = cardsPerPage ? allPages.filter((p) => (visitedBy.get(p) ?? 0) < cardsPerPage) : allPages;
  if (!pages.length) { console.log(`\n=== ${card}: skipped, every page it opens already has ${cardsPerPage} login(s) timing it`); continue; }
  for (const p of pages) visitedBy.set(p, (visitedBy.get(p) ?? 0) + 1);
  let cookies;
  try {
    if (cookieFile) cookies = JSON.parse(readFileSync(cookieFile, "utf8")).map((c) => ({ name: c.name, value: c.value, url: base }));
    else { cookies = sessionCookies(node("scripts/dev-signin.mjs", ["--cards", card, "--label", label]), base); madeLogins.push(card); }
  } catch (e) { problems.push(`${card}: sign-in failed: ${String(e.stderr || e.message).trim().split("\n").at(-1).slice(0, 160)}`); continue; }
  loads.push(load());
  console.log(`\n=== ${card}: ${pages.length} pages  (cpu=${loads.at(-1).cpu}% builds=${loads.at(-1).builds})`);
  const context = await browser.newContext(SIZES[size]);
  await context.addCookies([...cookies, { name: "locale", value: "en", url: base }]);
  const net = { wire: 0, blocked: 0 };
  // READ ONLY: nothing but GET/HEAD reaches the site under test.
  await context.route((u) => u.origin === origin, (route) => {
    if (["GET", "HEAD"].includes(route.request().method())) return route.continue();
    net.blocked++; const r = route.request(); const p = new URL(r.url()).pathname; const k = /^\/cdn-cgi\/|^\/[\w-]{100,}$/.test(p) ? "Cloudflare bot-check beacon (not the app)" : r.method() + " " + p + (r.headers()["next-action"] ? " (server action)" : ""); blockedKinds.set(k, (blockedKinds.get(k) ?? 0) + 1); return route.abort();
  });
  await context.addInitScript(() => {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__shift = (window.__shift ?? 0) + e.value; }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) window.__inp = Math.max(window.__inp ?? 0, e.duration); }).observe({ type: "event", durationThreshold: 16, buffered: true });
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  cdp.on("Network.loadingFinished", (e) => { net.wire += e.encodedDataLength; });
  // Prove the block before timing anything: a POST from the page to the site must be refused.
  await page.goto(base + "/robots.txt", { timeout }).catch(() => {});
  const post = await page.evaluate(async (u) => { try { await fetch(u, { method: "POST", body: "x" }); return "SENT"; } catch { return "refused"; } }, base + "/");
  console.log("  block check: a POST to " + base + "/ from the page was " + post);
  if (post !== "refused") { console.error("The block on anything but GET did not hold; stopping."); await browser.close(); await exitWith(3); }
  for (let round = 0; round < rounds; round++) {
    // Plain pages first, so their links are in the pool before an [id] page asks for one.
    for (const pattern of [...pages].sort((a, b) => a.includes("[") - b.includes("[") || a.localeCompare(b))) {
      const path = resolve(pattern);
      if (!path) { if (round === 0) samples.push({ card, key: pattern, outcome: "no example to open (no link to one on the pages visited)" }); continue; }
      const s = await visit(page, cdp, net, card, pattern, base + path, false);
      if (s.outcome !== "ok" || maxFilters < 1) continue;
      // Filters: found once per page, then timed every round under the login that found them.
      const fkey = `${card} ${pattern}`;
      if (round === 0 && !filtersDone.has(pattern)) { filtersDone.add(pattern); filtersDone.add(fkey); s.filters = (await findFilters(page).catch(() => [])).slice(0, maxFilters); }
      const mine = samples.find((x) => x.card === card && x.key === pattern && x.filters)?.filters ?? [];
      if (filtersDone.has(fkey)) for (const f of mine) await visit(page, cdp, net, card, `${pattern} ${f.slice(f.indexOf("?")).replace(/=.*?(&|$)/g, "=…$1")}`, base + f, true);
    }
  }
  await context.close();
  writeFileSync(out, JSON.stringify({ meta: { base, started: new Date().toISOString() }, samples, problems }, null, 1)); // a checkpoint per card
}
await browser.close();

if (!cookieFile && !has("--keep-logins")) {
  console.log(`\nremoving the ${madeLogins.length} throwaway login(s) this run made on dev (label ${label})`);
  for (const card of madeLogins) try { node("scripts/dev-signin.mjs", ["--remove", "--cards", card, "--label", label]); } catch (e) { problems.push(`${card}: login not removed: ${String(e.message).split("\n")[0]}`); }
}
loads.push(load());
const cpus = loads.map((l) => l.cpu).filter(Number.isFinite);
const result = { meta: { base, size, started: new Date().toISOString(), rounds, cpuMin: Math.min(...cpus), cpuMax: Math.max(...cpus), loadSamples: loads.length, keepBusy, anyBuild: loads.some((l) => l.builds > 0) }, samples, problems, blockedKinds: Object.fromEntries(blockedKinds) };
writeFileSync(out, JSON.stringify(result, null, 1));
report(result);
console.log(`\nsaved: ${out}   (print again with --from)`);
await exitWith(0);
