// exit-ok: no fetch is open when the script ends; it closes the browser first.
// Time the residents list (#rsslo t1): the page server-side, the page in a browser, and the two database reads behind it.
//
//   node scripts/measure-residents-list.mjs --port 3012                 # dev: page (server + client) and queries
//   node scripts/measure-residents-list.mjs --env production --queries-only   # production: the queries only (read-only)
//
// Options: --rounds N (default 5), --role <role> (default management), --allow-busy, --queries-only, --env <name>.
// What it times, each as one row per round, variants INTERLEAVED, with the baseline (page) bracketed at both ends:
//   page-server  GET /residents with the session cookie: response time with no render in a browser (ttfb = headers, total = body).
//   page-client  a real browser load of /residents: DOMContentLoaded, load, and time until the table is on screen.
//   q-page       resident_list_view, the page's own columns, range 0-49, count=exact (service role, so RLS is NOT included).
//   q-count      the same view, head-only count=exact: the cost of the exact count by itself.
// A figure with no machine load beside it is not a reading (CLAUDE.md, 'Measuring the public site'): CPU % and the number of
// other `next build` / `gates` processes are sampled before every figure, and the run REFUSES to start while one builds
// (--allow-busy overrides, and every row is then marked busy). `next dev` compiles on first hit: round 0 is a discarded warm-up.
import { execFileSync } from "node:child_process";
import { loadEnv, parseEnvArg } from "./lib/env.mjs";
import { scriptShelterHeaders } from "./lib/shelter-env.mjs";
import { exitWith } from "./lib/exit.mjs";

const { name: envName, rest: args } = parseEnvArg(process.argv.slice(2));
const val = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const has = (n) => args.includes(n);
const port = val("--port", "3000");
const rounds = Number(val("--rounds", "5"));
const role = val("--role", "management");
const queriesOnly = has("--queries-only");
const base = `http://localhost:${port}`;

function load() {
  try {
    const out = execFileSync("powershell", ["-NoProfile", "-Command",
      "(Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average; Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ForEach-Object { $_.CommandLine }"], { encoding: "utf8" }).split(/\r?\n/);
    // This dev server's own PostCSS workers live under .next/dev/build: not a build. gates.mjs and next build are.
    const builds = out.slice(1).filter((l) => l && !/\.next[\\/]dev/.test(l) && /gates\.mjs|next(\.cmd)?"? build|next-build|build-worker/.test(l)).length;
    return { cpu: Number(out[0]), builds };
  } catch { return { cpu: NaN, builds: NaN }; }
}
const ms = (t) => Math.round(t);
const rows = [];
function record(round, variant, value, extra = "") {
  const l = load();
  if (l.builds > 0 && !has("--allow-busy")) throw new Error(`a build started during the run (round ${round}, ${variant}): the figures so far are not a reading; run again when quiet`);
  rows.push({ round, variant, ms: ms(value), cpu: l.cpu, builds: l.builds, extra });
  console.log(`r${round} ${variant.padEnd(12)} ${String(ms(value)).padStart(6)} ms  cpu=${l.cpu}% builds-running=${l.builds} ${extra}`);
}

const first = load();
console.log(`machine load at start: cpu=${first.cpu}% builds/gates running=${first.builds}`);
if (first.builds > 0 && !has("--allow-busy")) {
  console.error("A build or gates run is going on this PC; a timing taken now is not a reading. Wait, or pass --allow-busy.");
  process.exit(2); // before any fetch or browser is opened, so there is no teardown to wait for
}

const env = loadEnv(envName ?? "test");
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
const hdr = { apikey: key, Authorization: `Bearer ${key}`, ...scriptShelterHeaders(env, envName ?? "test"), Prefer: "count=exact" };
async function q(kind) {
  const t = performance.now();
  const sel = "resident_id,name,current_status,zone_name,enclosure_id,zone_id";
  const res = await fetch(`${url}/rest/v1/resident_list_view?select=${sel}&order=name${kind === "page" ? "&limit=50" : "&limit=1"}`, {
    method: kind === "page" ? "GET" : "HEAD", headers: hdr,
  });
  const total = res.headers.get("content-range");
  if (kind === "page") await res.arrayBuffer();
  return { t: performance.now() - t, total, ok: res.ok };
}

let page, browser, context;
if (!queriesOnly) {
  const { signedInPage } = await import("./lib/driven-session.mjs");
  ({ browser, context, page } = await signedInPage({ args: [role, "--port", port], base }));
}
async function pageServer() {
  const t = performance.now();
  const res = await context.request.get(`${base}/residents`);
  const ttfbish = performance.now() - t;
  const body = await res.text();
  return { t: performance.now() - t, ttfbish, bytes: body.length, status: res.status() };
}
async function pageClient() {
  const t = performance.now();
  await page.goto(`${base}/residents`, { waitUntil: "commit" });
  await page.waitForLoadState("domcontentloaded");
  const dcl = performance.now() - t;
  await page.locator("table tbody tr").first().waitFor({ timeout: 60000 }).catch(() => {});
  const shown = performance.now() - t;
  await page.waitForLoadState("load");
  const loaded = performance.now() - t;
  const rowsOnScreen = await page.locator("table tbody tr").count();
  return { dcl, shown, loaded, rowsOnScreen, url: page.url() };
}

try {
  // Round 0: warm-up (dev compiles the route on the first hit); discarded.
  if (!queriesOnly) { await pageServer(); await pageClient(); }
  await q("page"); await q("count");
  console.log("--- warm-up done (discarded); measuring ---");
  for (let r = 1; r <= rounds + 1; r++) {
    // Baseline = the page-server request, taken first in round 1 and last in the final (rounds+1) pass: the bracket.
    const order = r === 1 ? ["server", "qpage", "qcount", "client"] : r === rounds + 1 ? ["qcount", "client", "qpage", "server"] : (r % 2 ? ["qpage", "client", "server", "qcount"] : ["client", "qcount", "server", "qpage"]);
    if (r === rounds + 1) console.log("--- closing baseline pass ---");
    for (const v of order) {
      if (v === "server" && !queriesOnly) { const x = await pageServer(); record(r, "page-server", x.t, `status=${x.status} bytes=${x.bytes}`); }
      if (v === "client" && !queriesOnly) { const x = await pageClient(); record(r, "page-dcl", x.dcl); record(r, "page-shown", x.shown, `rows=${x.rowsOnScreen} ${x.url.includes("/login") ? "REDIRECTED-TO-LOGIN" : ""}`); record(r, "page-load", x.loaded); }
      if (v === "qpage") { const x = await q("page"); record(r, "q-page", x.t, `range=${x.total} ok=${x.ok}`); }
      if (v === "qcount") { const x = await q("count"); record(r, "q-count", x.t, `range=${x.total} ok=${x.ok}`); }
    }
  }
} catch (e) {
  console.error(String(e.message ?? e));
  process.exitCode = 3;
} finally {
  if (browser) await browser.close();
}
if (process.exitCode === 3) process.exit(3);

const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
console.log("\nsummary (median of the middle rounds; baseline = first and last pass of page-server):");
for (const v of [...new Set(rows.map((r) => r.variant))]) {
  const all = rows.filter((r) => r.variant === v).map((r) => r.ms);
  const mid = rows.filter((r) => r.variant === v && r.round > 1 && r.round <= rounds).map((r) => r.ms);
  console.log(`${v.padEnd(12)} median=${med(mid.length ? mid : all)} ms  min=${Math.min(...all)} max=${Math.max(...all)}  n=${all.length}`);
}
const bl = rows.filter((r) => r.variant === "page-server" && (r.round === 1 || r.round === rounds + 1)).map((r) => r.ms);
if (bl.length === 2) console.log(`baseline bracket: start ${bl[0]} ms, end ${bl[1]} ms (${Math.abs(bl[0] - bl[1]) > 0.25 * Math.min(...bl) ? "DISAGREE: drift, not a reading" : "agree"})`);
const maxCpu = Math.max(...rows.map((r) => r.cpu)), anyBuild = rows.some((r) => r.builds > 0);
console.log(`machine load during run: max cpu=${maxCpu}%, any build seen=${anyBuild}`);
await exitWith(0);
