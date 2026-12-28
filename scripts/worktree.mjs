#!/usr/bin/env node
// One worktree per workstream. Each feature branch gets its own sibling
// folder, its own node_modules/.next, its own dev-server port and its own
// Claude session, so several features can be built at once without ever
// touching the main checkout (which stays on `main`). See CLAUDE.md
// "Workstreams".
//
//   node scripts/worktree.mjs new <feature> [--no-install]
//       ../Animal_Shelter_<feature> on branch claude/<feature> from
//       origin/main, with .env.local copied in, the dev database key (only the
//       SUPABASE_ACCESS_TOKEN line of .env.deploy.test), npm ci run, the next
//       free port recorded in .port and .claude/launch.json aimed at it.
//   node scripts/worktree.mjs dev
//       next dev on this worktree's port (3000 in the main checkout).
//   node scripts/worktree.mjs sync
//       fetch and merge origin/main into this worktree's branch, then push.
//   node scripts/worktree.mjs list
//       every worktree: branch, port, dirty files, ahead/behind main,
//       unpushed commits, whether a process holds the folder; then any
//       husk folders git no longer knows about.
//   node scripts/worktree.mjs streams
//       the hand-over list: per claude/* worktree, its folder, port, branch, whether
//       .brief.md exists, and the model, effort and band read from the brief's first
//       line (<!-- stream: slug=… port=… model=… effort=… band=… migration=… -->).
//       Offline and fast; a brief with no such line still gets a row, dials blank.
//   node scripts/worktree.mjs here [--expect <slug>]
//       a session's step zero: does this folder, its branch and its .brief.md agree, and is the
//       stream already merged? Exits 1 with the reason if not. --expect is the slug the session
//       was opened for (its title). docs/decisions/2026-12-10-folder-brief-mismatch.md
//   node scripts/worktree.mjs launch [--quiet]
//       rewrite this checkout's .claude/launch.json for its .port (the
//       post-merge hook does this after every pull).
//   node scripts/worktree.mjs done <feature> [--force] [--stop-servers]
//       once the PR is merged: remove the folder, delete the branch locally
//       and on origin, prune git's registry, and check all three happened.
//       Refuses if the branch isn't in origin/main or the tree is dirty
//       (--force overrides both; a squash-merged branch passes without it: its
//       merged PR's head must be the branch tip and the merge commit in
//       origin/main; a merged PR plus later commits is refused even with --force),
//       if the branch has commits origin does not
//       (never overridden), or if a process holds the folder (--stop-servers
//       ends the dev servers it can identify there and tries again). Also
//       clears a husk: a leftover folder of that name git has forgotten.
//   node scripts/worktree.mjs clean [--max-gb N] [--dry-run]
//       Turbopack's build cache (.next/cache) and dev cache (.next/dev) only ever
//       grow (Next has an on/off switch for them, no size limit). Remove both in
//       THIS checkout when together they exceed N GB (default 3), printing each
//       folder's size before and the total after. Never .next whole, never
//       anything else; refuses while a next dev/build process is running here.

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, copyFileSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bail, runMain } from "./lib/exit.mjs";
import { isSpareCheckout, isSpareHolder } from "./lib/spare-checkout.mjs";
import { copyDevKey } from "./lib/worktree-env.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..");
const ENV_FILES = [".env.local", ".dev.vars"];
// Keys a new worktree is given. Everything else in those files stays in the main checkout
// (docs/decisions/2026-11-11-worktree-env-narrowing.md has the per-key evidence).
// A key not listed is NOT copied, so add one here when a worktree activity turns out to need it.
const ENV_KEEP = new Set([
  // next dev, dev-signin, apply-migrations, gates, check-planner-preflight
  "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_ACCESS_TOKEN",
  // the shelter `next dev` and the anon scripts send as x-shelter-id (src/lib/supabase/shelter-header.ts, scripts/lib/shelter-env.mjs)
  "DEV_SHELTER_ID",
  // the running server: Drive uploads (src/lib/google/drive.ts) and the form key built into next build
  "GOOGLE_DRIVE_ROOT_FOLDER_ID", "GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN",
  // the shelter Drive connect flow (/admin/google/start): one Google client serves every environment (#rqv5c)
  "GOOGLE_CONNECT_CLIENT_ID", "GOOGLE_CONNECT_CLIENT_SECRET",
  "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY",
  // src/lib/clinics/calendar-sync.ts runs in the dev server; not established that no worktree path reaches it
  "GOOGLE_CALENDAR_ID", "GOOGLE_CALENDAR_REFRESH_TOKEN",
]);
// Needed by every worktree; a copy without one of these fails loudly (see copyEnvFile).
const ENV_REQUIRED = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_ACCESS_TOKEN"];

/** Write the allow-listed lines of src to dest; returns key NAMES only. */
function copyEnvFile(src, dest, file) {
  const kept = [];
  const left = [];
  const out = [];
  for (const line of readFileSync(src, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
    if (!m) {
      if (line.trim().startsWith("#")) out.push(line);
      continue;
    }
    if (ENV_KEEP.has(m[1])) {
      out.push(line);
      kept.push(m[1]);
    } else left.push(m[1]);
  }
  writeFileSync(dest, out.join("\n").replace(/\n*$/, "\n"));
  const missing = file === ".env.local" ? ENV_REQUIRED.filter((k) => !kept.includes(k)) : [];
  return { kept, left, missing };
}
const MAIN_PORT = 3000;
const FIRST_PORT = 3001;
const BRANCH_PREFIX = "claude/";
const FOLDER_PREFIX = "Animal_Shelter_";
const WINDOWS = process.platform === "win32";
// What a finished worktree leaves behind that is safe to delete unasked.
const BUILD_OUTPUT = [".next", ".open-next", ".wrangler", "node_modules"];

function git(args, opts = {}) {
  return execFileSync("git", args, {
    cwd: opts.cwd ?? repo,
    encoding: "utf8",
    stdio: ["ignore", "pipe", opts.quiet ? "ignore" : "inherit"],
  }).trim();
}

/** git that answers null instead of throwing — for probing worktrees that may be broken. */
function tryGit(args, opts = {}) {
  try {
    return git(args, { ...opts, quiet: true });
  } catch {
    return null;
  }
}

function run(cmd, args, cwd) {
  // npm is a .cmd shim on Windows and needs a shell; git does not.
  const r = spawnSync(cmd, args, { cwd, stdio: "inherit", shell: WINDOWS && cmd === "npm" });
  if (r.status !== 0) fail(`${cmd} ${args.join(" ")} exited with ${r.status}`);
}

function fail(msg) {
  console.error(`worktree: ${msg}`);
  bail(1);
}

/**
 * All worktrees as { dir, branch, main, prunable } — the first one is the main checkout.
 * `includeSpare` also returns the desktop app's spare checkouts (either location — see
 * isSpareCheckout): not streams (so never listed or cleaned) but real folders that can
 * hold a port.
 */
function worktrees({ includeSpare = false } = {}) {
  const out = git(["worktree", "list", "--porcelain"]);
  const list = [];
  for (const block of out.split(/\n\n+/)) {
    const dir = block.match(/^worktree (.+)$/m)?.[1];
    if (!dir) continue;
    const branch = block.match(/^branch refs\/heads\/(.+)$/m)?.[1] ?? "(detached)";
    const prunable = /^prunable/m.test(block);
    // The desktop app keeps spare checkouts in its own folders and reuses or reaps them
    // itself; they are not streams and must not be listed or cleaned.
    if (!includeSpare && list.length > 0 && isSpareCheckout(dir)) continue;
    list.push({ dir: path.resolve(dir), branch, main: list.length === 0, prunable });
  }
  return list;
}

function readPort(dir) {
  const f = path.join(dir, ".port");
  if (!existsSync(f)) return null;
  const n = Number.parseInt(readFileSync(f, "utf8").trim(), 10);
  return Number.isFinite(n) ? n : null;
}

// Counts every worktree git knows, spare checkouts included, so a port is never issued twice
// (2026-10-16: a new stream was handed 3008, a live stream's).
function nextFreePort() {
  const used = new Set(worktrees({ includeSpare: true }).map((t) => readPort(t.dir)).filter(Boolean));
  let p = FIRST_PORT;
  while (used.has(p)) p++;
  return p;
}

function featureName(raw) {
  const name = raw?.replace(/^claude\//, "");
  if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) {
    fail(`feature name must be kebab-case (got ${JSON.stringify(raw)})`);
  }
  return name;
}

function folderFor(trees, name) {
  return path.join(path.dirname(trees[0].dir), FOLDER_PREFIX + name);
}

/** Commits on `branch` that no origin ref has — work that dies with the local branch. */
function unpushed(branch) {
  const n = tryGit(["rev-list", "--count", branch, "--not", "--remotes=origin"]);
  return n === null ? null : Number(n);
}

/**
 * Is everything on `branch` in origin/main? Two independent proofs, never one:
 *   merged    - the tip is an ancestor of origin/main.
 *   squashed  - GitHub says a PR from this branch merged, that PR's head commit IS the
 *               branch tip (so nothing was added after it), and its merge commit is an
 *               ancestor of origin/main. PR state alone proves nothing: a branch can keep
 *               growing after its PR merged (claude/bills-inbox: a schema PR merged, the
 *               whole feature was then built on the same branch).
 *   extra     - a PR merged but the tip is not that PR's head: unmerged work.
 *   unmerged  - no proof; includes gh being unavailable.
 */
function mergeProof(branch) {
  const tip = tryGit(["rev-parse", branch]);
  if (tip === null) return { kind: "unmerged", why: "branch not found" };
  if (tryGit(["merge-base", "--is-ancestor", tip, "origin/main"]) !== null) return { kind: "merged" };
  // WORKTREE_TEST_PRS stands in for GitHub's answer so the proof can be exercised without a real PR.
  const r = process.env.WORKTREE_TEST_PRS
    ? { status: 0, stdout: process.env.WORKTREE_TEST_PRS }
    : spawnSync("gh", ["pr", "list", "--head", branch, "--state", "merged", "--json", "number,headRefOid,mergeCommit"], {
        cwd: repo, encoding: "utf8", shell: false,
      });
  if (r.status !== 0) return { kind: "unmerged", why: "could not ask GitHub whether a PR merged" };
  let prs;
  try { prs = JSON.parse(r.stdout || "[]"); } catch { return { kind: "unmerged", why: "unreadable answer from GitHub" }; }
  const landed = (pr) => pr.mergeCommit?.oid && tryGit(["merge-base", "--is-ancestor", pr.mergeCommit.oid, "origin/main"]) !== null;
  const hit = prs.find((pr) => pr.headRefOid === tip && landed(pr));
  if (hit) return { kind: "squashed", pr: hit.number };
  if (prs.length) {
    const n = tryGit(["rev-list", "--count", branch, "--not", "origin/main"]);
    return { kind: "extra", pr: prs.map((p) => "#" + p.number).join(", "), commits: n === null ? "?" : n };
  }
  return { kind: "unmerged", why: "no merged PR" };
}

// ------------------------------------------------------ who holds a folder

// Windows will not rename (or delete) a directory while any process has its
// working directory inside it or a file in it open — which is exactly why
// `done` used to leave husks behind a live Claude session. Renaming the folder
// to a sibling name and straight back is therefore a dependable, side-effect
// free test: it only succeeds when nothing has anything under it open, and
// then there is nobody to notice. It cannot say *who* the holder is; that is
// what liveSessions() and holders() are for. Elsewhere a held directory can
// still be removed, so the question has no answer and the probe returns null.
//
// A single failed rename is not proof of a holder. On 2026-09-25 the probe
// flipped false/true/false within one run of 'done', milliseconds apart, with
// nothing in the folder — git validating .git/worktrees/<name> from the main
// checkout, or an indexer/antivirus handle, briefly holds the directory. A
// session or terminal sitting in the folder holds it for minutes, so the
// probe is repeated over a few hundred ms and only a folder that refuses every
// time counts as held.
function held(dir, { attempts = 4, gapMs = 150 } = {}) {
  if (!WINDOWS || !existsSync(dir)) return null;
  const probe = `${dir}.__worktree-probe`;
  for (let i = 0; i < attempts; i++) {
    if (i > 0) sleep(gapMs);
    try {
      renameSync(dir, probe);
    } catch {
      continue;
    }
    restore(probe, dir);
    return false;
  }
  return true;
}

// The same transient handle that can refuse the first rename can refuse the
// one back, and a worktree left under the probe name is far worse than a slow
// probe — so the way back is retried for a couple of seconds before giving up.
function restore(probe, dir) {
  for (let i = 0; ; i++) {
    try {
      renameSync(probe, dir);
      return;
    } catch (e) {
      if (i >= 20) throw new Error(`could not rename ${probe} back to ${dir} — rename it by hand: ${e.message}`);
      sleep(100);
    }
  }
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Processes running *from* one of `dirs` — an executable inside it, or a
 * node.exe running a script under its node_modules (next dev, wrangler) — as
 * Map<dir, [{pid, name, cmd}]>. Deliberately not "mentions the path": a shell
 * whose command line merely names the folder is somebody's session (a
 * Claude tool call, a terminal), and --stop-servers must never end one.
 */
let holdersUnreadable = false;

/**
 * The process table, parsed so that nothing outside this repo can take it out.
 * A command line holding a raw control character is invalid inside a JSON
 * string and used to throw from JSON.parse, killing 'list' for every stream at
 * once. Control characters are blanked first; a table that still will not
 * parse gives null, never an exception.
 */
function parseProcessTable(text) {
  try {
    // eslint-disable-next-line no-control-regex
    return [].concat(JSON.parse(text.replace(/[\u0000-\u001f\u007f]/g, " ")));
  } catch {
    return null;
  }
}

function holders(dirs) {
  const found = new Map(dirs.map((d) => [d, []]));
  if (!WINDOWS || dirs.length === 0) return found;
  // WORKTREE_PROCESS_TABLE_FILE stands in for the PowerShell call so the
  // failure can be rehearsed with a fixture.
  const fixture = process.env.WORKTREE_PROCESS_TABLE_FILE;
  const r = fixture ? { status: 0, stdout: readFileSync(fixture, "utf8") } : spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      "Get-CimInstance Win32_Process -Property ProcessId,Name,CommandLine,ExecutablePath | " +
        "Select-Object ProcessId,Name,CommandLine,ExecutablePath | ConvertTo-Json -Compress",
    ],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const table = r.status === 0 && r.stdout ? parseProcessTable(r.stdout) : null;
  if (!table) {
    // An empty answer only means "nobody could be named"; held() stays the
    // authority on whether a folder is in use.
    holdersUnreadable = true;
    console.error("warning: could not read the process table; held-by names may be missing");
    return found;
  }
  const norm = (s) => s.replaceAll("/", "\\").toLowerCase();
  for (const p of table) {
    if (p.ProcessId === process.pid) continue;
    const cmd = norm(p.CommandLine ?? "");
    const exe = norm(p.ExecutablePath ?? "");
    for (const d of dirs) {
      const needle = norm(d) + "\\";
      const nodeScript = p.Name?.toLowerCase() === "node.exe" && cmd.includes(needle + "node_modules\\");
      if (exe.startsWith(needle) || nodeScript) {
        found.get(d).push({ pid: p.ProcessId, name: p.Name, cmd: p.CommandLine ?? "" });
      }
    }
  }
  return found;
}

// Claude Code writes ~/.claude/sessions/<pid>.json for each running session,
// with its cwd, name and procStart (the process start time as a Windows
// FILETIME, kept as a string because it overflows a JS number). A file whose
// pid is alive *with that start time* is a live session; anything else is a
// leftover or a reused pid. This is an undocumented format, so it only ever
// adds names: held() stays the authority on whether a folder is in use, and a
// missing or changed format just means "held by something nobody could
// name" — never a confident "no session". Only the .json files are read; the .key
// files beside them are secrets.
function liveSessions() {
  const home = process.env.USERPROFILE ?? process.env.HOME;
  const dir = home && path.join(home, ".claude", "sessions");
  if (!WINDOWS || !dir || !existsSync(dir)) return [];
  const candidates = [];
  for (const f of readdirSync(dir)) {
    if (!/^\d+\.json$/.test(f)) continue;
    try {
      const s = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
      if (s.cwd && s.pid && s.procStart) candidates.push({ pid: Number(s.pid), start: String(s.procStart), cwd: path.resolve(s.cwd), name: s.name ?? "(unnamed)" });
    } catch {
      // unreadable or half-written — skip it
    }
  }
  if (candidates.length === 0) return [];
  // Get-Process with several ids errors (exit 1) if any one has exited, so
  // look each up separately and always exit 0.
  const ids = candidates.map((c) => c.pid).join(",");
  const r = spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `foreach ($i in @(${ids})) { $p = Get-Process -Id $i -ErrorAction SilentlyContinue; ` +
        `if ($p) { "$i $($p.StartTime.ToFileTimeUtc())" } }; exit 0`,
    ],
    { encoding: "utf8" },
  );
  const alive = new Map(
    (r.stdout ?? "").split(/\r?\n/).filter(Boolean).map((l) => l.trim().split(" ")).map(([pid, start]) => [Number(pid), start]),
  );
  return candidates.filter((c) => alive.get(c.pid) === c.start);
}

/** Live sessions whose working directory is `dir` or inside it. */
function sessionsIn(sessions, dir) {
  const d = dir.toLowerCase();
  return sessions.filter((s) => {
    const c = s.cwd.toLowerCase();
    return c === d || c.startsWith(d + path.sep);
  });
}

/**
 * What the non-session holders of a folder are, in words. A `next dev` server is
 * the one holder that is safe to stop: node.exe running a script under the
 * folder's own node_modules\next\. It is a pair — `next dev --port N` and the
 * start-server.js child it spawns — and only the first names the port. If every
 * holder is of that kind the folder is held *only* by a dev server; anything
 * else (wrangler, a stray exe, a node we cannot place) is named as it is,
 * because "cannot tell" is the honest answer and must not read as "safe to stop".
 */
function describeProcs(procs, dir) {
  if (procs.length === 0) return { devServerOnly: false, text: "" };
  // npm's shim launches it as `node_modules\.bin\\..\next\dist\bin\next`, so
  // fold that and doubled backslashes before looking for the next package.
  const flat = (s) => s.replaceAll("/", "\\").replace(/\\+/g, "\\").replace("\\.bin\\..\\", "\\").toLowerCase();
  const nextDir = `${flat(dir)}\\node_modules\\next\\`;
  const isNext = (p) => p.name?.toLowerCase() === "node.exe" && flat(p.cmd).includes(nextDir);
  if (procs.every(isNext)) {
    const port = procs.map((p) => /(?:--port[ =]|\s-p\s+)(\d+)/.exec(p.cmd)?.[1]).find(Boolean);
    return { devServerOnly: true, text: port ? `a dev server on port ${port}` : "a dev server (port not shown)" };
  }
  return { devServerOnly: false, text: procs.map((p) => `${p.name} (pid ${p.pid})`).join(", ") };
}

/** Who holds the folder, by name — empty when nobody could be named. */
function namedHolders(procs, sessions) {
  return [
    ...sessions.map((s) => `Claude session "${s.name}" (pid ${s.pid})`),
    ...procs.map((p) => `${p.name} (pid ${p.pid})`),
  ];
}

/**
 * Sibling Animal_Shelter_* folders that are neither a registered worktree nor a repo of their own.
 *
 * `-worktrees` is excluded, and it is NOT a tidy-up: the desktop app's sibling worktree folder is
 * `<repo>-worktrees`, which begins with FOLDER_PREFIX, holds no `.git` of its own and is no
 * worktree, so it met every condition here and was reported as a husk. `/clean-streams` proposes
 * husks for deletion and `done <name>` removes them, so with a live app-cut session inside it that
 * folder was one confirmation away from being deleted under a running session. It was empty when
 * this was found (2026-12-10), which is the only reason it cost nothing.
 */
function husks(trees) {
  const parent = path.dirname(trees[0].dir);
  const known = new Set(trees.map((t) => t.dir.toLowerCase()));
  return readdirSync(parent, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith(FOLDER_PREFIX) && !isSpareHolder(e.name))
    .map((e) => path.join(parent, e.name))
    .filter((d) => !known.has(d.toLowerCase()) && !existsSync(path.join(d, ".git")));
}

// ------------------------------------------------------ .claude/launch.json

// The browser pane starts dev servers from .claude/launch.json by name, and a
// committed file can only name one port. So the file is per checkout and
// gitignored, and written from .port whenever a worktree is created, synced or
// started.
function writeLaunch(dir, { quiet = false } = {}) {
  let port = readPort(dir);
  // Only the main checkout may run on MAIN_PORT. A worktree with no .port would get a launch.json aimed at 3000,
  // and preview_start would attach it to whatever serves there — the main checkout or another stream's dev
  // server — so it would verify its change against someone else's build.
  if (port === null && path.resolve(dir) !== worktrees()[0].dir) {
    port = nextFreePort();
    writeFileSync(path.join(dir, ".port"), `${port}\n`);
    console.log(`no .port in ${dir}: assigned ${port}`);
  }
  port ??= MAIN_PORT;
  const config = {
    version: "0.0.1",
    configurations: [
      { name: "dev", runtimeExecutable: "npm", runtimeArgs: ["run", "dev", "--", "--port", String(port)], port },
      {
        name: "cf-preview",
        runtimeExecutable: "npx",
        runtimeArgs: ["opennextjs-cloudflare", "preview", "--", "--port", "8787"],
        port: 8787,
      },
    ],
  };
  const file = path.join(dir, ".claude", "launch.json");
  // Branches cut before launch.json was untracked still carry the committed
  // copy; overwriting it would make the tree dirty (and 'done' refuse it).
  // Their first sync removes it from the index, and this runs again then.
  if (tryGit(["ls-files", "--error-unmatch", ".claude/launch.json"], { cwd: dir }) !== null) return;
  mkdirSync(path.join(dir, ".claude"), { recursive: true });
  const text = JSON.stringify(config, null, 2) + "\n";
  if (existsSync(file) && readFileSync(file, "utf8") === text) return;
  writeFileSync(file, text);
  if (!quiet) console.log(`.claude/launch.json: dev on port ${port}`);
}

// --------------------------------------------------------------- folder trust

// Opening a Claude session on a folder for the first time asks whether you
// trust the files in it. The answer is stored per folder path in
// ~/.claude.json, under `projects`, as hasTrustDialogAccepted — which is why
// it is asked once per path and why every new worktree asks again.
//
// A worktree this script just created holds origin/main's files in a folder
// this script chose, so the prompt is answering for files the main checkout
// is already trusted with. Writing the entry here answers it in advance.
//
// The file belongs to the app and other sessions write it too, so this is
// deliberately timid: it only ADDS a missing key (never edits an existing
// entry), matches the shape and 2-space formatting the app itself writes,
// goes through a temp file and a rename so the file is never left
// half-written, and gives up with a note on any error. A stream that is
// otherwise ready must not fail over a convenience. If the app happens to
// rewrite the file from memory in the same moment, the prompt comes back
// once — it is not harmful, just the thing this avoids.
function trustFolder(dir) {
  const file = path.join(os.homedir(), ".claude.json");
  const key = dir.replace(/\\/g, "/");
  try {
    if (!existsSync(file)) return;
    const config = JSON.parse(readFileSync(file, "utf8"));
    if (!config.projects || Object.hasOwn(config.projects, key)) return;
    config.projects[key] = {
      allowedTools: [],
      mcpContextUris: [],
      enabledMcpjsonServers: [],
      disabledMcpjsonServers: [],
      hasTrustDialogAccepted: true,
      hasClaudeMdExternalIncludesApproved: false,
      hasClaudeMdExternalIncludesWarningShown: false,
    };
    const temp = `${file}.worktree-${process.pid}`;
    writeFileSync(temp, JSON.stringify(config, null, 2));
    renameSync(temp, file);
    console.log(`trusted the folder (no "do you trust the files in this folder?" prompt)`);
  } catch (error) {
    console.log(`could not pre-trust the folder (${error.message}) — Claude will ask once`);
  }
}

// ---------------------------------------------------------------- commands

function cmdNew(args) {
  const name = featureName(args[0]);
  const install = !args.includes("--no-install");
  const trees = worktrees();
  const branch = BRANCH_PREFIX + name;
  const dir = folderFor(trees, name);

  if (existsSync(dir)) fail(`${dir} already exists${husks(trees).includes(dir) ? ` — a husk; 'done ${name}' clears it` : ""}`);
  if (trees.some((t) => t.branch === branch)) fail(`${branch} is already checked out`);
  if (git(["branch", "--list", branch])) fail(`${branch} already exists — pick another name or 'done' it first`);

  console.log(`fetching origin/main`);
  git(["fetch", "-q", "origin", "main"]);
  console.log(`creating ${dir} on ${branch}`);
  git(["worktree", "add", "--no-track", "-b", branch, dir, "origin/main"]);

  for (const f of ENV_FILES) {
    const src = path.join(trees[0].dir, f);
    if (existsSync(src)) {
      const r = copyEnvFile(src, path.join(dir, f), f);
      console.log(`copied ${f}: ${r.kept.length} of ${r.kept.length + r.left.length} keys${r.left.length ? ` (left in the main checkout: ${r.left.join(", ")})` : ""}`);
      if (r.missing.length) fail(`${f} in the main checkout lacks ${r.missing.join(", ")}, which every worktree needs. Add it there, then 'done' this worktree and run 'new' again.`);
    }
  }

  console.log(copyDevKey(trees[0].dir, dir));

  const port = nextFreePort();
  writeFileSync(path.join(dir, ".port"), `${port}\n`);
  console.log(`dev-server port ${port} (.port)`);
  writeLaunch(dir);
  trustFolder(dir);

  if (install) {
    console.log(`npm ci`);
    run("npm", ["ci", "--no-audit", "--no-fund"], dir);
    // node_modules/next can exist before the .bin links do, and then every
    // npm script fails with "'next' is not recognized" — check the thing the
    // scripts actually run.
    const bin = path.join(dir, "node_modules", ".bin", WINDOWS ? "next.cmd" : "next");
    if (!existsSync(bin)) fail(`npm ci finished but ${bin} is missing — the install is not usable; re-run npm ci in ${dir}`);
  } else {
    console.log(`skipped npm ci (--no-install) — run it before any npm script`);
  }

  console.log(`
Ready. Next:
  1. Open a Claude session on ${dir}
  2. node scripts/worktree.mjs dev        -> http://localhost:${port}
     (or preview_start "dev" from that session)
  3. If Google sign-in bounces, add http://localhost:${port}/auth/callback
     to the dev Supabase project's Redirect URLs (once per port).
`);
}

function cmdDev() {
  writeLaunch(repo);
  const port = readPort(repo) ?? MAIN_PORT;
  console.log(`next dev on port ${port} (${repo})`);
  run("npm", ["run", "dev", "--", "--port", String(port)], repo);
}

function cmdSync() {
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  if (branch === "main") fail("run 'git pull' in the main checkout instead");
  git(["fetch", "-q", "origin", "main"]);
  console.log(`merging origin/main into ${branch}`);
  run("git", ["merge", "origin/main"], repo);
  // post-commit does not fire for merge commits, so without this a synced
  // branch sits ahead of origin until someone happens to notice.
  console.log(`pushing ${branch}`);
  run("git", ["push", "-q", "-u", "origin", branch], repo);
  writeLaunch(repo);
}

function cmdLaunch(args) {
  writeLaunch(repo, { quiet: args.includes("--quiet") });
}

/**
 * Every claude/* branch, local or on origin, that no worktree holds, with what
 * it would cost to lose it. Report only: 'list' never deletes anything.
 */
function unheldBranches(trees) {
  const held = new Set(trees.map((t) => t.branch));
  const names = new Set();
  for (const ref of [`refs/heads/${BRANCH_PREFIX}`, `refs/remotes/origin/${BRANCH_PREFIX}`]) {
    const out = tryGit(["for-each-ref", "--format=%(refname)", ref]) ?? "";
    for (const r of out.split("\n").filter(Boolean)) names.add(r.replace(/^refs\/(heads|remotes\/origin)\//, ""));
  }
  const local = new Set((tryGit(["for-each-ref", "--format=%(refname:short)", `refs/heads/${BRANCH_PREFIX}`]) ?? "").split("\n"));
  return [...names]
    .filter((n) => !held.has(n))
    .sort()
    .map((name) => {
      const ref = local.has(name) ? name : `origin/${name}`;
      const where = !local.has(name) ? "origin only" : tryGit(["rev-parse", "--verify", "-q", `origin/${name}`]) ? "local+origin" : "local only";
      const ahead = tryGit(["rev-list", "--count", ref, "--not", "origin/main"]) ?? "?";
      const p = mergeProof(ref);
      let state;
      if (p.kind === "merged") state = "merged - safe to clear";
      else if (p.kind === "squashed") state = `squash-merged (PR #${p.pr}) - safe to clear`;
      else if (p.kind === "extra") state = `UNMERGED WORK: PR ${p.pr} merged but ${p.commits} commit(s) are not in main - DO NOT TOUCH`;
      else state = `NO MERGED PR, ${ahead} commit(s) main lacks - DO NOT TOUCH, unsubmitted work`;
      return { name, where, state };
    });
}

/** The 'state' cell for a branch with nothing beyond main. */
function aheadZeroState(pr) {
  return pr?.state === "MERGED" ? `merged (PR #${pr.number}) - 'done' clears it` : "nothing beyond main";
}

/** The 'state' cell for a branch that is ahead of main: finished, or work that would be lost. */
function proofState(branch, ahead) {
  if (!branch.startsWith(BRANCH_PREFIX) || ahead === "-" || ahead === "0") return "";
  const p = mergeProof(branch);
  if (p.kind === "merged") return "merged - 'done' clears it";
  if (p.kind === "squashed") return `squash-merged (PR #${p.pr}) - 'done' clears it`;
  if (p.kind === "extra") return `UNMERGED WORK: PR ${p.pr} merged but ${p.commits} commit(s) are not in main - do NOT done`;
  return "";
}

// ------------------------------------------------ finished, ran, or unopened

/**
 * Every recent PR, newest first, in one call for the whole listing; null when gh
 * cannot answer. A stream merged with a merge commit is 0 commits ahead of main,
 * exactly like one nobody has started, so git alone cannot tell them apart.
 */
function recentPrs() {
  const r = process.env.WORKTREE_TEST_PRS
    ? { status: 0, stdout: process.env.WORKTREE_TEST_PRS }
    : spawnSync("gh", ["pr", "list", "--state", "all", "--limit", "300", "--json", "number,state,headRefName,headRefOid,mergedAt"], {
        cwd: repo, encoding: "utf8", shell: false,
      });
  if (r.status !== 0) return null;
  try { return JSON.parse(r.stdout || "[]"); } catch { return null; }
}

function briefTime(dir) {
  try { return statSync(path.join(dir, ".brief.md")).mtimeMs; } catch { return null; }
}

/**
 * This stream's PR. A slug can be reused, so the branch name is not enough: with a
 * brief, the PR must be open or have merged after the brief was written; without
 * one, its head must be the branch tip.
 */
function streamPr(prs, branch, dir) {
  if (!prs) return null;
  const since = briefTime(dir);
  const tip = tryGit(["rev-parse", branch]);
  const mine = prs.filter((p) => p.headRefName === branch &&
    (p.state === "OPEN" || (since === null ? p.headRefOid === tip : Date.parse(p.mergedAt ?? "") > since)));
  return mine.find((p) => p.state === "OPEN") ?? mine[0] ?? null;
}

/**
 * Has a Claude session written to a transcript for this folder since its brief
 * was written? Claude Code keeps them in ~/.claude/projects/<cwd, with every
 * non-alphanumeric as '-'>/*.jsonl. Undocumented, and old ones are cleaned up,
 * so "no" means "no sign of one", which reads as reserved: the cautious answer.
 */
function sessionRanSinceBrief(dir) {
  const home = process.env.USERPROFILE ?? process.env.HOME;
  const since = briefTime(dir);
  if (!home || since === null) return false;
  const logs = path.join(home, ".claude", "projects", dir.replace(/[^a-zA-Z0-9]/g, "-"));
  try {
    return readdirSync(logs).some((f) => f.endsWith(".jsonl") && statSync(path.join(logs, f)).mtimeMs > since);
  } catch {
    return false;
  }
}

/** The 'held' cell for a feature folder nothing has open. */
function idleLabel(dir, ahead, pr, prsKnown) {
  if (briefTime(dir) === null) return "free";
  if (pr?.state === "MERGED" && ahead === "0") return "finished";
  if (!sessionRanSinceBrief(dir) && !pr && ahead === "0") return "reserved";
  if (pr) return `ran (PR #${pr.number} ${pr.state.toLowerCase()})`;
  return prsKnown ? "ran (no PR)" : "ran (PR unknown)";
}

// First line of .brief.md: <!-- stream: key=value key=value … -->. Returns null if absent.
function briefMeta(dir) {
  const f = path.join(dir, ".brief.md");
  if (!existsSync(f)) return { brief: "no" };
  const first = readFileSync(f, "utf8").split(/\r?\n/, 1)[0];
  const m = first.match(/^<!--\s*stream:(.*?)-->/);
  if (!m) return { brief: "yes", note: "no metadata line" };
  const kv = Object.fromEntries([...m[1].matchAll(/(\w+)=(\S+)/g)].map((x) => [x[1], x[2]]));
  return { brief: "yes", ...kv };
}

/** Reasons this folder is the wrong place to work: folder, branch and brief slug must agree, and the stream must not be merged. */
function hereProblems(dir, branch, meta, expect, merged) {
  const out = [];
  const folderSlug = path.basename(dir).replace(/^Animal_Shelter_/, "");
  const branchSlug = branch.startsWith(BRANCH_PREFIX) ? branch.slice(BRANCH_PREFIX.length) : null;
  if (branchSlug === null) out.push(`branch '${branch}' is not a ${BRANCH_PREFIX}* stream branch`);
  if (meta.brief === "no") out.push("no .brief.md in this folder");
  const slug = meta.slug;
  if (slug && slug !== folderSlug) out.push(`brief says slug=${slug} but the folder is ${path.basename(dir)}`);
  if (slug && branchSlug && slug !== branchSlug) out.push(`brief says slug=${slug} but the branch is ${branch}`);
  if (expect && expect !== folderSlug) out.push(`you were opened for '${expect}' but this folder is '${folderSlug}'; the right folder is Animal_Shelter_${expect}`);
  if (merged) out.push(`this stream is already merged (${merged}); its brief describes finished work`);
  return out;
}

function cmdHere(args) {
  const i = args.indexOf("--expect");
  const expect = i >= 0 ? args[i + 1] : null;
  const dir = git(["rev-parse", "--show-toplevel"]);
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  const ahead = tryGit(["rev-list", "--count", branch, "--not", "origin/main"]);
  const merged = ahead && ahead !== "0" ? proofState(branch, ahead).replace(/ - .*$/, "").replace(/^$/, "") : "";
  const problems = hereProblems(dir, branch, briefMeta(dir), expect, /merged/.test(merged) ? merged : "");
  if (problems.length === 0) {
    console.log(`here: OK - ${path.basename(dir)} on ${branch}, brief agrees`);
    return;
  }
  for (const p of problems) console.log(`here: WRONG FOLDER - ${p}`);
  console.log("here: stop, commit nothing, and open the session on the right folder");
  bail(1);
}

function cmdStreams() {
  const rows = worktrees()
    .filter((t) => t.branch.startsWith(BRANCH_PREFIX) && existsSync(t.dir))
    .map((t) => {
      const m = briefMeta(t.dir);
      return {
        folder: t.dir,
        port: readPort(t.dir) ?? "-",
        branch: t.branch,
        brief: m.brief,
        model: m.model ?? "",
        effort: m.effort ?? "",
        band: m.band ?? "",
        migration: m.migration ?? "",
        note: m.note ?? (m.slug && m.slug !== path.basename(t.dir).replace(/^Animal_Shelter_/, "") ? `brief slug=${m.slug} does not match this folder` : m.brief === "no" ? "no .brief.md" : m.port && String(m.port) !== String(readPort(t.dir)) ? "brief port differs from .port" : ""),
      };
    });
  if (rows.length === 0) {
    console.log("no claude/* worktrees");
    return;
  }
  console.table(rows);
  // ONE migration-carrying stream per batch, no exceptions (Lutan, 2026-12-17, after batch 10 queued three).
  const carrying = rows.filter((r) => r.migration && r.migration !== "none");
  if (carrying.length > 1) {
    console.log(`\nMORE THAN ONE MIGRATION: ${carrying.map((r) => path.basename(r.folder).replace(/^Animal_Shelter_/, "")).join(", ")} each carry one.`);
    console.log("The standing rule is ONE migration-carrying stream per batch. Do not hand this list back: take all but one out of the batch,");
    console.log("or put it to Lutan as a question BEFORE setting the batch up. A stream left over from an earlier batch counts until it is cleared.");
    process.exitCode = 1;
  }
}

function cmdList() {
  const fetched = tryGit(["fetch", "-q", "--prune", "origin"]) !== null;
  const trees = worktrees();
  const sessions = liveSessions();
  const prs = recentPrs();
  const who = (dir) => sessionsIn(sessions, dir).map((s) => s.name).join(", ");
  const rows = trees.map((t) => {
    const row = { folder: path.basename(t.dir), branch: t.branch, port: t.main ? MAIN_PORT : readPort(t.dir) ?? "-" };
    // A worktree whose folder is gone, or survives without its .git, must not
    // take the whole listing down with it — it is exactly the row that most
    // needs to be seen.
    const dirty = existsSync(t.dir) ? tryGit(["status", "--porcelain"], { cwd: t.dir }) : null;
    if (t.prunable || dirty === null) {
      const why = !existsSync(t.dir) ? "folder gone" : "not a repo";
      return { ...row, dirty: "-", ahead: "-", behind: "-", unpushed: "-", held: "-", state: `STALE (${why}) — 'done' or 'git worktree prune'` };
    }
    let ahead = "-", behind = "-", ahead0 = false;
    if (t.branch !== "(detached)" && t.branch !== "main" && t.branch !== "backlog") {
      const counts = tryGit(["rev-list", "--left-right", "--count", `${t.branch}...origin/main`]);
      if (counts) [ahead, behind] = counts.split(/\s+/);
      ahead0 = t.branch.startsWith(BRANCH_PREFIX) && ahead === "0";
    }
    const up = t.branch === "(detached)" ? null : unpushed(t.branch);
    // Only feature worktrees are probed: the main checkout and backlog are
    // never torn down, and this checkout is held by whoever is running us.
    let h = "-";
    if (t.branch.startsWith(BRANCH_PREFIX) && t.dir !== repo) {
      const v = held(t.dir);
      // With nothing holding the folder, a .brief.md still marks it as spoken
      // for (2026-11-22, #wtres), and idleLabel says whether its stream has
      // finished, ran, or was never opened (#rsvfn). A signal, never a lock.
      h = v === null ? "?" : v ? "HELD" : idleLabel(t.dir, ahead, streamPr(prs, t.branch, t.dir), prs !== null);
      // A named session wins below, so only a folder nobody named is worth the
      // process scan.
      if (v && !who(t.dir)) {
        const text = describeProcs(holders([t.dir]).get(t.dir), t.dir).text;
        if (text) h = `HELD by ${text}`;
      }
    } else if (t.dir === repo) {
      h = "(here)";
    }
    if (who(t.dir)) h = h === "-" ? `session: ${who(t.dir)}` : `${h} — ${who(t.dir)}`;
    return {
      ...row,
      dirty: dirty.split("\n").filter(Boolean).length,
      ahead,
      behind,
      unpushed: up ?? "-",
      held: h,
      state: ahead0 ? aheadZeroState(streamPr(prs, t.branch, t.dir)) : proofState(t.branch, ahead),
    };
  });
  if (!prs) console.log("could not ask GitHub about PRs — a finished stream cannot be told from an unfinished one below");
  if (!fetched) console.log("could not reach origin — ahead/behind/unpushed are as of the last fetch");
  console.table(rows);
  if (WINDOWS) {
    console.log("held: HELD — <name> = that Claude session (from ~/.claude/sessions) is in the folder: ask, do not 'done' it.");
    console.log("      HELD by a dev server = only a next dev server, which 'done --stop-servers' can end; no session is in there.");
    console.log("      HELD by <process> / bare HELD = something we cannot place (a terminal, editor, or a brief handle from");
    console.log("      git or an indexer that is gone on the next run): look before tearing it down.");
    console.log("      The rest have nothing open in them. finished = its PR merged after its .brief.md was written.");
    console.log("      ran (...) = a session has worked there since the brief, and no merged PR accounts for it: look before clearing.");
    console.log("      reserved = a brief, no commits, no PR and no sign a session ever opened it: NOT available, do not reuse it.");
    console.log("      free = no brief: reusable (a session can still attach a moment later).");
  }

  // A folder that no longer carries its own name is how a husk happened: cleanup
  // by name missed it (2026-10-21, the 267 folder reused for record-0-38-2).
  const odd = trees.filter((t) => !t.main && t.branch.startsWith(BRANCH_PREFIX) && path.basename(t.dir).toLowerCase() !== (FOLDER_PREFIX + t.branch.slice(BRANCH_PREFIX.length)).toLowerCase());
  if (odd.length) {
    console.log("\nFolder name does not match its branch. Clean these up by BRANCH name; the folder name would be refused:");
    for (const t of odd) console.log(`  ${path.basename(t.dir)}  holds  ${t.branch}  ->  done ${t.branch.slice(BRANCH_PREFIX.length)}`);
  }

  const loose = unheldBranches(trees);
  if (loose.length) {
    console.log("\nBranches with no worktree (report only; list never deletes):");
    for (const b of loose) console.log(`  ${b.name}  [${b.where}]  ${b.state}`);
  }

  const orphans = husks(trees);
  if (orphans.length) {
    console.log(`\nHusks — folders git no longer tracks (clear with 'done <name>'):`);
    for (const d of orphans) {
      const v = held(d);
      const contents = readdirSync(d).join(", ") || "empty";
      const holder = v ? `  HELD${who(d) ? ` by session "${who(d)}"` : " (nobody named — see 'held' above)"}` : "";
      console.log(`  ${path.basename(d)}  [${contents}]${holder}`);
    }
  }
}

/** Remove a folder that nothing should be using, and say plainly whether it went. */
function removeFolder(dir) {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    // fall through to the existence check, which is the real answer
  }
  return !existsSync(dir);
}

// Two different situations, and they must not read alike. When a session or
// dev server can be named, the refusal is the check doing its job. When the
// folder refused to be renamed but nobody can be named, the likeliest cause is
// a handle git or an indexer held for a moment — and telling the operator to
// "close the session" there sends them closing unrelated sessions and then
// reaching for --force, which is the habit these checks exist to prevent.
function heldMessage(dir) {
  const procs = holders([dir]).get(dir);
  const sessions = sessionsIn(liveSessions(), dir);
  const who = namedHolders(procs, sessions);
  if (sessions.length === 0 && describeProcs(procs, dir).devServerOnly) {
    return (
      `${dir} is held only by ${describeProcs(procs, dir).text} — no Claude session is in it.\n` +
      `Nothing else needs closing: re-run with --stop-servers to end it, which also lets this folder go.`
    );
  }
  if (who.length) {
    return (
      `${dir} is in use by ${who.join(", ")}.\n` +
      `Windows cannot delete a folder a process is sitting in, and removing the worktree anyway would\n` +
      `pull git out from under that session and leave a husk. Close the Claude session / terminal /\n` +
      `dev server there (--stop-servers ends identifiable dev servers), then re-run.`
    );
  }
  return (
    `Windows refused to rename or delete ${dir}, but no Claude session or dev server could be found in it.\n` +
    `This is usually transient — git or an indexer/antivirus touching the folder for a moment — and\n` +
    `'list' may well show it as free. Re-run 'done' in a few seconds; --force is not the fix.\n` +
    `If it keeps refusing, something really is in there that cannot be named from here: a terminal\n` +
    `or editor whose working directory is inside it, or a session from a Claude build this script\n` +
    `cannot read. Find and close that, then re-run.`
  );
}

function stopServers(dir) {
  const list = holders([dir]).get(dir);
  for (const p of list) {
    console.log(`stopping ${p.name} (pid ${p.pid})`);
    spawnSync("taskkill", ["/PID", String(p.pid), "/T", "/F"], { stdio: "ignore" });
  }
  if (list.length) spawnSync(process.execPath, ["-e", "setTimeout(()=>{},1000)"]);
}

function cmdDone(args) {
  const force = args.includes("--force");
  const stop = args.includes("--stop-servers");
  const trees = worktrees();
  const positional = args.find((a) => !a.startsWith("--"));
  const name = featureName(positional ?? (trees.find((t) => t.dir === repo)?.branch ?? ""));
  const branch = BRANCH_PREFIX + name;
  const tree = trees.find((t) => t.branch === branch);
  const dir = tree?.dir ?? folderFor(trees, name);
  if (dir.toLowerCase() === repo.toLowerCase()) fail("run this from another worktree (the main checkout is simplest)");

  // The folder found by name can be a live worktree of a DIFFERENT branch (a release reuses a
  // leftover folder and rebranches it). Deleting it would destroy that work while removing an
  // unrelated branch, so no flag gets past this (2026-10-23: done auto-tiles-out reached the
  // release manager's live worktree and offered --force).
  if (!tree) {
    const other = trees.find((t) => !t.main && t.dir.toLowerCase() === dir.toLowerCase());
    if (other) {
      const hint = other.branch.startsWith(BRANCH_PREFIX) ? `run 'done ${other.branch.slice(BRANCH_PREFIX.length)}'` : "remove it by hand if it is finished";
      fail(
        `${dir} is a live worktree, but it holds ${other.branch}, not ${branch}.\n` +
          `Nothing was deleted. If you meant that work, ${hint}. --force does not override this.`,
      );
    }
  }

  // Whether the branch is merged and pushed is judged against origin, so a
  // stale view of origin is not good enough to delete anything on.
  if (tryGit(["fetch", "-q", "--prune", "origin"]) === null) fail("could not fetch origin — cannot tell what is merged or pushed; try again when online");
  const exists = Boolean(git(["branch", "--list", branch]));
  if (exists) {
    const proof = mergeProof(branch);
    if (proof.kind === "extra") {
      // Not overridable: this is the shape that destroys a finished feature.
      fail(
        `${branch} has ${proof.commits} commit(s) that are NOT in origin/main, although PR ${proof.pr} merged.
` +
          `That PR landed an earlier part of the branch; the rest is unmerged work. Open a PR for it.
` +
          `--force does not override this. To discard it knowingly, delete the branch by hand.`,
      );
    }
    if (proof.kind === "squashed") console.log(`${branch} was squash-merged (PR #${proof.pr}): that PR's head is the branch tip and its merge commit is in origin/main`);
    if (proof.kind === "unmerged" && !force) {
      fail(`${branch} is not merged into origin/main (${proof.why}) — merge the PR first, or --force to discard it`);
    }
    // Deterministic and unrecoverable if wrong, so no flag gets past it: push
    // the commits (or delete the branch by hand, knowingly) first.
    // A squash-merged branch has no origin ref by design (GitHub deletes it), but
    // mergeProof showed the PR head IS the branch tip and its merge commit is in
    // origin/main, so those commits are not unpushed work.
    const n = proof.kind === "squashed" ? 0 : unpushed(branch);
    if (n) {
      fail(
        `${branch} has ${n} commit(s) that no branch on origin has — deleting it would lose them.\n` +
          `Push first (git -C ${dir} push -u origin ${branch}); --force does not override this.`,
      );
    }
  }

  const folderThere = existsSync(dir);
  const isRepo = folderThere && tryGit(["rev-parse", "--git-dir"], { cwd: dir }) !== null;
  if (tree && isRepo) {
    const dirty = git(["status", "--porcelain"], { cwd: dir });
    if (dirty && !force) fail(`${dir} has uncommitted changes:\n${dirty}\n(--force to discard)`);
  } else if (folderThere && !force) {
    // Git can no longer say what in here is uncommitted work, so only build
    // output is deleted without being asked.
    const other = readdirSync(dir).filter((e) => !BUILD_OUTPUT.includes(e));
    if (other.length) {
      fail(
        isRepo
          ? `no worktree is registered for ${name}, but ${dir} is a git folder, so its contents cannot be matched to a branch:\n  ${other.join(", ")}\n(--force to delete it anyway)`
          : `${dir} is not a git repo any more, so its contents cannot be checked for uncommitted work:\n  ${other.join(", ")}\n(--force to delete it anyway)`,
      );
    }
  }
  if (!tree && !exists && !folderThere && !git(["ls-remote", "--heads", "origin", branch], { quiet: true })) {
    fail(`nothing called ${name}: no worktree, no branch, no folder`);
  }

  if (folderThere) {
    if (held(dir) && stop) stopServers(dir);
    // Sampled here, immediately before the removal, not earlier among the
    // merge checks, where git itself can be holding the folder for a moment.
    // held() already retries; when nobody can be named — the case a transient
    // handle produces — it gets one longer wait on top before refusing.
    let busy = held(dir);
    if (busy && namedHolders(holders([dir]).get(dir), sessionsIn(liveSessions(), dir)).length === 0) {
      busy = held(dir, { attempts: 6, gapMs: 400 });
    }
    if (busy) fail(heldMessage(dir));
    if (tree && isRepo) {
      console.log(`removing worktree ${dir}`);
      if (tryGit(["worktree", "remove", "--force", dir]) === null) console.log("git worktree remove failed; deleting the folder directly");
    } else {
      console.log(`removing ${tree ? "broken worktree" : "husk"} ${dir}`);
    }
    if (existsSync(dir) && !removeFolder(dir)) {
      git(["worktree", "prune"]);
      fail(`${dir} is still on disk — ${heldMessage(dir)}\nThe branch was left alone; re-run 'done ${name}' once it is free.`);
    }
  }
  git(["worktree", "prune"]);

  if (exists) {
    console.log(`deleting local branch ${branch}`);
    git(["branch", "-D", branch]);
  }
  if (git(["ls-remote", "--heads", "origin", branch], { quiet: true })) {
    console.log(`deleting origin/${branch}`);
    git(["push", "-q", "origin", "--delete", branch]);
  }

  // Say what is true, not what was attempted.
  const problems = [];
  if (existsSync(dir)) problems.push(`${dir} still exists`);
  if (worktrees().some((t) => t.dir.toLowerCase() === dir.toLowerCase())) problems.push(`git worktree list still has ${dir}`);
  if (git(["branch", "--list", branch])) problems.push(`local branch ${branch} still exists`);
  if (git(["ls-remote", "--heads", "origin", branch], { quiet: true })) problems.push(`origin/${branch} still exists`);
  if (problems.length) fail(`not done:\n  ${problems.join("\n  ")}`);
  console.log(`done — folder removed, worktree unregistered, ${branch} gone locally and on origin`);
}

// ------------------------------------------------------------- clean

const CACHE_DIRS = [path.join(".next", "cache"), path.join(".next", "dev")];
const GB = 1024 ** 3;

/** Bytes under dir, counting files only and never following links. */
function dirBytes(dir) {
  let total = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) total += dirBytes(p);
    else if (e.isFile()) total += statSync(p).size;
  }
  return total;
}

const gb = (n) => `${(n / GB).toFixed(2)} GB`;

function cmdClean(args) {
  const dry = args.includes("--dry-run");
  const i = args.indexOf("--max-gb");
  const maxGb = i >= 0 ? Number(args[i + 1]) : 3;
  if (!(maxGb >= 0)) fail("--max-gb needs a number of gigabytes");

  const targets = CACHE_DIRS.map((rel) => ({ rel, dir: path.join(repo, rel) })).filter((t) => existsSync(t.dir));
  for (const t of targets) t.bytes = dirBytes(t.dir);
  const before = targets.reduce((n, t) => n + t.bytes, 0);
  for (const t of targets) console.log(`  ${t.rel.padEnd(12)} ${gb(t.bytes)}`);
  console.log(`clean: ${gb(before)} of build cache in ${repo} (limit ${maxGb} GB)`);
  if (before <= maxGb * GB) return console.log("clean: under the limit, nothing removed");

  // A running next holds files in these folders, and Windows will not delete
  // a locked directory — say so now rather than half-way through.
  const flat = (s) => s.replaceAll("/", "\\").replace(/\\+/g, "\\").replace("\\.bin\\..\\", "\\").toLowerCase();
  const nextDir = `${flat(repo)}\\node_modules\\next\\`;
  const busy = (holders([repo]).get(repo) ?? []).filter((p) => flat(p.cmd).includes(nextDir));
  if (holdersUnreadable) fail("not cleaning: the process table could not be read, so a running next cannot be ruled out. Run this again.");
  if (busy.length) {
    const pids = busy.map((p) => "pid " + p.pid).join(", ");
    fail(`not cleaning: next is running here (${pids}). Stop it and run this again.`);
  }
  if (dry) return console.log("clean: --dry-run, nothing removed");

  for (const t of targets) {
    try {
      rmSync(t.dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    } catch (e) {
      fail(`could not remove ${t.dir}: ${e.message}`);
    }
    if (existsSync(t.dir)) fail(`${t.dir} still exists after removal`);
    console.log(`  removed ${t.rel} (${gb(t.bytes)})`);
  }
  console.log(`clean: freed ${gb(before)}; the next build refills the cache and is slower once`);
}

// ---------------------------------------------------------------- main

const [cmd, ...rest] = process.argv.slice(2);
await runMain(() => {
switch (cmd) {
  case "new": cmdNew(rest); break;
  case "dev": cmdDev(); break;
  case "sync": cmdSync(); break;
  case "list": cmdList(); break;
  case "streams": cmdStreams(); break;
  case "here": cmdHere(rest); break;
  case "launch": cmdLaunch(rest); break;
  case "done": cmdDone(rest); break;
  case "clean": cmdClean(rest); break;
  default: {
    const lines = readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n");
    const end = lines.findIndex((l) => l.startsWith("import "));
    console.log(lines.slice(1, end - 1).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
    return cmd ? 1 : 0;
  }
}
});
