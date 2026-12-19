#!/usr/bin/env node
// exit-ok: no handles open; reads three files
/**
 * What is each open backlog story waiting on? (#bkwai; tasks since 2026-12-09)
 * Lists TASKS, each naming its story, because a task is the thing a person can act on.
 *   node scripts/backlog-waiting.mjs --who lutan      his tasks (state lutan, or decision by:lutan)
 *   node scripts/backlog-waiting.mjs --who director
 *   node scripts/backlog-waiting.mjs --state buildable
 *   node scripts/backlog-waiting.mjs                  every open task, grouped by state
 *   node scripts/backlog-waiting.mjs --stale 14       lutan/director tasks not re-measured for N days
 *   node scripts/backlog-waiting.mjs --stories        one line per story with its derived state
 * --stale WARNS and exits 0: a task may rightly wait on a person for months.
 */
import { readFileSync } from "node:fs";
import { openItems } from "./lib/backlog-waiting.mjs";
import { parseTasks, openTasks, derivedState, stateLabel, refLabel, isBlocked } from "./lib/backlog-tasks.mjs";

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const who = opt("--who"), state = opt("--state"), stale = opt("--stale");
const names = JSON.parse(readFileSync("docs/backlog-names.json", "utf8"));
const tasks = parseTasks(readFileSync("docs/backlog-tasks.json", "utf8"));
const items = openItems(readFileSync("docs/backlog.md", "utf8"));

const rows = [];
for (const it of items) {
  openTasks(tasks[it.id] || []).forEach((t, i) => rows.push({
    id: it.id, n: i + 1, tid: t.id, blocked: isBlocked(tasks, t), name: names[it.id] || "(unnamed)", state: t.state, by: t.by, since: t.since,
    text: t.text, blockedBy: t.blockedBy && refLabel(tasks, t.blockedBy), ofWho: t.state === "decision" ? t.by : t.state,
  }));
}
const show = (r) => `  #${r.id}.${r.tid}  ${r.name}: ${r.text}  [${stateLabel(r)}, since ${r.since}${r.blockedBy ? `, blocked by #${r.blockedBy}` : ""}]`;

if (args.includes("--stories")) {
  for (const it of items) {
    const d = derivedState(tasks[it.id] || []);
    console.log(`  #${it.id}  ${names[it.id] || "(unnamed)"}  [${d ? stateLabel(d) : "NO OPEN TASK"}]`);
  }
  process.exit(0);
}
if (stale) {
  const days = Number(stale), today = new Date();
  const old = rows.filter((r) => ["lutan", "director"].includes(r.ofWho) && r.since && (today - new Date(r.since)) / 864e5 > days);
  console.log(`${old.length} lutan/director task(s) not re-measured for more than ${days} days (warning only):`);
  old.forEach((r) => console.log(show(r)));
  process.exit(0);
}
let pick = rows;
if (who) pick = rows.filter((r) => r.ofWho === who);
else if (state) pick = rows.filter((r) => r.state === state);
if (who || state) {
  console.log(`${pick.length} open task(s)${who ? ` waiting on ${who}` : ` in state ${state}`}:`);
  if (who) {
    // #wblkd: his own hands now, versus his once something else lands (a derived split, not a state).
    const now = pick.filter((r) => !r.blocked);
    console.log(`yours now (${now.length}):`);
    now.forEach((r) => console.log(show(r)));
    const by = new Map();
    pick.filter((r) => r.blocked).forEach((r) => by.set(r.blockedBy, [...(by.get(r.blockedBy) || []), r]));
    for (const [k, g] of by) { console.log(`yours once #${k} lands (${g.length}):`); g.forEach((r) => console.log(show(r))); }
  } else pick.forEach((r) => console.log(show(r)));
} else {
  for (const s of [...new Set(rows.map((r) => r.state))]) {
    const g = rows.filter((r) => r.state === s);
    console.log(`${s} (${g.length})`);
    g.forEach((r) => console.log(show(r)));
  }
}
