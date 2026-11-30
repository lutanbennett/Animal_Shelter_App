// The SOURCE ARM of check-scheduled-writers (#swout): judge the jobs the Worker dispatches from `scheduled()` in
// worker/index.mjs. They are not cron.job rows, so the database arm cannot see them. No database, no network: reads files.
//
// For each `await runX(` inside scheduled() it finds the function, follows the /api/... route it calls (and that route's
// imports, one level) and asks two questions of that source:
//   1. does it ACT OUTSIDE THE DATABASE (mail, Google, a translation engine, a storage bucket)?
//   2. does it consider `archived_at` (skip a closed shelter)?
// Outside and no archived_at is a PROBLEM, unless the job carries a recorded exemption in the three lines above its dispatch:
//   // writer-outside-db: no-archived-skip — <reason>
// (a retention purge should still purge for a closed shelter: docs/decisions/2026-11-21-closed-shelter-jobs.md).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

export const OUTSIDE = [
  [/\b(sendEmail|sendMail|send_email|EMAIL\.send|\.send\()/, "sends mail"],
  [/googleapis|google\/(drive|calendar)|calendar\/v3|drive-client|shelter-calendar/i, "calls Google (Calendar/Drive)"],
  [/\btranslate\(|pickEngine\(/, "calls a translation engine"],
  [/\.storage\b|removeReportPhotos|listReportPhotos/, "writes/deletes in a storage bucket"],
];
const EXEMPT = /\/\/\s*writer-outside-db:\s*no-archived-skip[ \t]*[—-][ \t]*(\S.*)/;
const BACKSLASH = String.fromCharCode(92);
const read = (root, p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), "utf8") : null);

function fnBody(src, name) {
  const m = new RegExp("(?:async\\s+)?function\\s+" + name + "\\s*\\(").exec(src);
  if (!m) return null;
  let p = m.index + m[0].length, parens = 1;
  while (p < src.length && parens > 0) { if (src[p] === "(") parens++; else if (src[p] === ")") parens--; p++; }
  const open = src.indexOf("{", p);
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(open, i + 1);
  }
  return null;
}

// Files a source reads: its `@/...` and relative imports, one level.
function imports(root, file, src) {
  const out = [];
  for (const m of src.matchAll(/from\s+["']([^"']+)["']/g)) {
    const s = m[1];
    const base = s.startsWith("@/") ? join("src", s.slice(2)) : s.startsWith(".") ? join(dirname(file), s) : null;
    if (!base) continue;
    for (const ext of ["", ".ts", ".tsx", ".mjs", "/index.ts"]) {
      const p = (base + ext).split(BACKSLASH).join("/");
      if (/[.](ts|tsx|mjs)$/.test(p) && read(root, p) !== null) { out.push(p); break; }
    }
  }
  return out;
}

export function readJobs(root = ".") {
  const indexSrc = read(root, "worker/index.mjs");
  if (indexSrc === null) return { jobs: [], problems: ["worker/index.mjs not found"] };
  const sched = fnBody(indexSrc.replace(/^\s*async scheduled\(/m, "function scheduled("), "scheduled") ?? "";
  const lines = indexSrc.split("\n");
  // Where a dispatched run function may live: index.mjs itself and every worker module it imports (a stage moved into its own
  // file, as trial-notice.mjs is, is then judged like the rest rather than reported as not found).
  const sources = { "worker/index.mjs": indexSrc };
  for (const m of indexSrc.matchAll(/from\s+"\.\/([a-z0-9-]+\.mjs)"/g)) sources[`worker/${m[1]}`] = read(root, `worker/${m[1]}`) ?? "";
  const jobs = [];
  for (const m of sched.matchAll(/await\s+(run[A-Za-z]+)\(/g)) {
    const fn = m[1];
    if (jobs.some((j) => j.fn === fn)) continue;
    const at = lines.findIndex((l) => l.includes(m[0]));
    const above = lines.slice(Math.max(0, at - 3), at + 1).join("\n");
    const ex = EXEMPT.exec(above);
    let body = null, from = null;
    for (const [f, s] of Object.entries(sources)) { body = fnBody(s, fn); if (body) { from = f; break; } }
    const files = [from ?? "?"];
    let text = body ?? "";
    const route = /\/api\/([a-z0-9/-]+)/.exec(text);
    if (route) {
      const rf = "src/app/api/" + route[1] + "/route.ts";
      const rs = read(root, rf);
      if (rs !== null) {
        const deps = imports(root, rf, rs);
        files.push(rf, ...deps);
        text += "\n" + rs + deps.map((f) => "\n" + read(root, f)).join("");
      }
    }
    const signals = OUTSIDE.filter(([re]) => re.test(text)).map(([, why]) => why);
    jobs.push({ fn, files, outside: signals.length > 0, signals, archived: /archived_at/.test(text), exempt: ex ? ex[1].trim() : null, found: body !== null });
  }
  return { jobs, problems: [] };
}

export function findProblems(root = ".") {
  const { jobs, problems } = readJobs(root);
  const out = [...problems];
  if (!problems.length && !jobs.length) out.push("no jobs found in worker/index.mjs scheduled(): the reader is blind, not the code clean");
  for (const j of jobs) {
    if (!j.found) out.push(j.fn + ": dispatched from scheduled() but its function was not found; cannot be judged");
    else if (j.outside && !j.archived && !j.exempt) {
      out.push(j.fn + " (" + j.signals.join(", ") + ") never considers archived_at: it would act for a closed shelter. Skip closed shelters, or record why not above its dispatch line (writer-outside-db: no-archived-skip — <reason>)");
    }
  }
  return out;
}

export function describe(j) {
  const kind = j.outside ? "ACTS OUTSIDE THE DATABASE (" + j.signals.join(", ") + ")" : "inside the database only";
  const arch = j.archived ? "skips a closed shelter" : j.exempt ? "EXEMPT, correct not to skip: " + j.exempt : "does not consider archived_at";
  return "  [" + (j.outside ? "OUTSIDE" : "INSIDE") + "] " + j.fn + ": " + kind + "; " + arch;
}

// ---- The PI ARM (#abt3d). The Pi runs jobs from systemd timers and the user crontab, not from scheduled(), so the
// Worker arm above could not see them, and the green read as coverage. Still files only (it rides `npm run lint` in
// CI): scripts/pi/scheduled-jobs.json DECLARES each Pi job; this finds every scripts/pi/*.timer and every cron line
// setup.sh installs and names any job declared and not found, found and not declared, or scheduled differently.
// Each job's script (plus its relative imports, one level) is then judged by the same two questions as a Worker job.
// What it cannot see: whether the Pi has the timer ENABLED or the run SUCCEEDED. That is live state, read on the Pi
// by src/lib/status/pi-jobs.ts (System status tiles), never from CI.
export const PI_DECLARED = "scripts/pi/scheduled-jobs.json";
const PI_OUTSIDE = [...OUTSIDE, [/\brpi-clone\b/, "writes the spare boot disk"]];

function cronLines(src) {
  // A cron line a setup script installs: five schedule fields, then a command running `node <script>`.
  const out = [];
  for (const m of src.matchAll(/["']((?:[0-9*,/-]+\s+){5})[^"'\n]*?node\s+(scripts\/[A-Za-z0-9_./-]+\.m?js)/g)) {
    out.push({ schedule: m[1].trim(), script: m[2] });
  }
  return out;
}

export function readPiJobs(root = ".") {
  const problems = [];
  const raw = read(root, PI_DECLARED);
  let declared = [];
  if (raw === null) problems.push(PI_DECLARED + " not found: the Pi's jobs are undeclared, so none of them is judged");
  else {
    try { declared = JSON.parse(raw).jobs ?? []; } catch (e) { problems.push(PI_DECLARED + " is not valid JSON: " + e.message); }
  }
  const piDir = join(root, "scripts/pi");
  const timers = existsSync(piDir) ? readdirSync(piDir).filter((f) => f.endsWith(".timer")).map((f) => "scripts/pi/" + f) : [];
  for (const t of timers) {
    if (!declared.some((d) => d.timer === t)) problems.push(t + ": a Pi timer that is not declared in " + PI_DECLARED + ", so nothing judges the job it runs");
  }
  const crons = cronLines(read(root, "scripts/pi/setup.sh") ?? "");
  for (const c of crons) {
    if (!declared.some((d) => d.kind === "cron" && d.script === c.script)) problems.push("scripts/pi/setup.sh installs a cron line for " + c.script + " that is not declared in " + PI_DECLARED);
  }
  const jobs = [];
  for (const d of declared) {
    const label = "pi:" + d.key;
    if (d.kind === "timer") {
      const t = read(root, d.timer ?? "");
      if (t === null) { problems.push(label + ": declared, but its timer " + d.timer + " is not in the repo"); continue; }
      const cal = /^OnCalendar=(.+)$/m.exec(t)?.[1].trim();
      if (cal !== d.schedule) problems.push(label + ": declared schedule '" + d.schedule + "' but " + d.timer + " says '" + (cal ?? "no OnCalendar") + "'");
      const s = read(root, d.service ?? "");
      if (s === null) problems.push(label + ": declared, but its service " + d.service + " is not in the repo");
      else if (!s.includes(d.script)) problems.push(label + ": " + d.service + " does not run " + d.script);
    } else if (d.kind === "cron") {
      const c = crons.find((x) => x.script === d.script);
      if (!c) { problems.push(label + ": declared as a cron job, but " + (d.installedBy ?? "scripts/pi/setup.sh") + " installs no cron line for " + d.script); continue; }
      if (c.schedule !== d.schedule) problems.push(label + ": declared schedule '" + d.schedule + "' but the cron line says '" + c.schedule + "'");
    } else { problems.push(label + ": unknown kind '" + d.kind + "' (timer or cron)"); continue; }
    const src = read(root, d.script);
    if (src === null) { jobs.push({ fn: label, files: [d.script], outside: false, signals: [], archived: false, exempt: d.exempt ?? null, found: false }); continue; }
    const deps = imports(root, d.script, src).filter((f) => !f.startsWith("src/") || f.includes("/google/"));
    const text = src + deps.map((f) => "\n" + read(root, f)).join("");
    const signals = PI_OUTSIDE.filter(([re]) => re.test(text)).map(([, why]) => why);
    jobs.push({ fn: label, files: [d.script, ...deps], outside: signals.length > 0, signals, archived: /archived_at/.test(text), exempt: d.exempt ?? null, found: true });
  }
  return { jobs, problems, timers, crons };
}

export function findPiProblems(root = ".") {
  const { jobs, problems } = readPiJobs(root);
  const out = [...problems];
  for (const j of jobs) {
    if (!j.found) out.push(j.fn + ": its script " + j.files[0] + " was not found; cannot be judged");
    else if (j.outside && !j.archived && !j.exempt) {
      out.push(j.fn + " (" + j.signals.join(", ") + ") never considers archived_at: it would act for a closed shelter. Skip closed shelters, or record why not as `exempt` in " + PI_DECLARED);
    }
  }
  return out;
}

// Said on every run, pass or fail, because silence about a class read as coverage (#abt3d).
export const COVERAGE = [
  "covers: the Worker's scheduled() (worker/index.mjs) and the Pi's timers and cron lines (scripts/pi/*.timer, scripts/pi/setup.sh, declared in " + PI_DECLARED + ")",
  "does NOT cover: whether the Pi has a timer enabled or a run succeeded (live state, CI cannot reach the Pi: System status's Drive mirror / Spare boot disk tiles read it on the Pi);",
  "  GitHub Actions schedules (.github/workflows `schedule:`); database cron.job rows (check-scheduled-writers.mjs, the database arm)",
];
