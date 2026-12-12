#!/usr/bin/env node
// exit-ok: every child process is a *Sync call and nothing opens a socket, so no handle is open at process.exit
/**
 * Every OPEN backlog item has tasks, and every task is well formed
 * (docs/decisions/2026-12-09-backlog-stories-and-tasks.md). Replaces the hand-set
 * <!--waiting:--> tag and the guard that policed it: an item's state is derived from its tasks.
 * Fails (exit 3): an open item with no open task, an unknown state, a task with no id or a repeated one, `decision` without by:, a
 * since:/done: that does not parse, a since: in the future (shelter day), a blockedBy naming nothing,
 * tasks for an item that is not open. A present-but-corrupt docs/backlog-tasks.json is a finding.
 * CANNOT catch: whether a task is TRUE or whether it is allocated to the right person.
 * Exit 0 clean, 1 on a crash (the hook lets that through), 3 on a finding. `--staged` reads the index.
 * Test seam: BACKLOG_DIR=<dir> reads docs/ from there.
 */
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { openItems, shelterToday } from "./lib/backlog-waiting.mjs";
import { parseTasks, checkTasks } from "./lib/backlog-tasks.mjs";

const STAGED = process.argv.includes("--staged");
const DIR = process.env.BACKLOG_DIR || ".";
const FILE = "docs/backlog.md", TASKS = "docs/backlog-tasks.json";
const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
const read = (f) => (STAGED ? git("show", `:${f}`) : readFileSync(join(DIR, f), "utf8"));

let text, raw;
try { text = read(FILE); raw = read(TASKS); }
catch (err) { console.error(`check-backlog-tasks: could not read ${FILE} or ${TASKS} — ${err.message}`); process.exit(1); }

let tasks;
try { tasks = parseTasks(raw); }
catch (err) {
  console.error(`check-backlog-tasks: ${TASKS} is unusable: ${err.message}\nNothing was verified. Fix the file rather than committing past this.`);
  process.exit(3);
}
const items = openItems(text);
if (!items.length) { console.error("check-backlog-tasks: no open items found — that cannot be right"); process.exit(1); }
const problems = [];
const ids = [];
for (const it of items) { if (!it.id) problems.push(`line ${it.lineNo}: open item with no id`); else ids.push(it.id); }
problems.push(...checkTasks(tasks, ids, shelterToday()));
if (problems.length) {
  console.error(`check-backlog-tasks: ${problems.length} problem(s)\n`);
  for (const p of problems.slice(0, 25)) console.error(`  ${p}`);
  console.error(`\nTask shape: { "id": "t<n>", "text": "...", "state": "<one of the nine>", "since": "YYYY-MM-DD" } or { "id": "t<n>", "text": "...", "done": "YYYY-MM-DD" }.\n`);
  process.exit(3);
}
console.log(`check-backlog-tasks: ok — ${ids.length} open items, each with an open task`);
