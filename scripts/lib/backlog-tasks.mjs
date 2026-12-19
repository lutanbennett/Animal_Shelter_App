// Stories and tasks (docs/decisions/2026-12-09-backlog-stories-and-tasks.md).
// docs/backlog-tasks.json maps an open item's id to an ORDERED array of tasks:
//   { id, text, state, by?, since, blockedBy? }   an open task
//   { id, text, done: "YYYY-MM-DD" }              a finished one, kept so the story shows what was done
// An item's state is NOT typed anywhere: it is the state of its first open task.
// Every task carries `id: "t<n>"`, unique within its item and never changed or reused: the next one is
// one past the highest the item has ever used (done tasks stay in the file). #tskid.
// The number a PERSON reads is the position among the OPEN tasks ("mlogo.1" is the first task still
// open); it moves on every tick. `blockedBy` is an item id or "<item>.t<n>",
// never a position.
import { STATES, DECIDERS, validDate } from "./backlog-waiting.mjs";
export { STATES, DECIDERS };

export function parseTasks(raw) {
  let v;
  try { v = JSON.parse(raw); } catch (err) { throw new Error(`it is not valid JSON — ${err.message}`); }
  if (v === null || typeof v !== "object" || Array.isArray(v)) throw new Error("it is not a flat object of item id to an array of tasks");
  for (const [id, ts] of Object.entries(v)) if (!Array.isArray(ts)) throw new Error(`"${id}" is not an array of tasks`);
  return v;
}

export const openTasks = (ts) => ts.filter((t) => !t.done);

// The state a story derives: its first open task. null = nothing open (the story is finished).
export function derivedState(ts) {
  const t = openTasks(ts || [])[0];
  return t ? { state: t.state, by: t.by || null } : null;
}

export const TASK_ID = /^t[1-9]\d*$/;

// What a blockedBy points at: { item, task, n }. task/n are absent when it names a whole item, and
// null when the second part matches no task. n is the open position (0 for a done task).
export function resolveRef(tasks, ref) {
  const s = String(ref), dot = s.indexOf(".");
  if (dot < 0) return { item: s };
  const item = s.slice(0, dot), part = s.slice(dot + 1), ts = tasks[item] || [], open = openTasks(ts);
  const task = TASK_ID.test(part) ? ts.find((t) => t.id === part) : undefined;
  return { item, task: task || null, n: task ? open.indexOf(task) + 1 : null };
}

// The label for the page and the terminal: the STABLE id, never the position it holds today.
// Lutan, 2026-12-14: "a task id should remain with the task forever, even when it's closed". It used to
// show the position among open tasks, so ticking one task renumbered every task after it and a number
// quoted in a message went stale the moment anything was ticked. The id in the file is now what is read.
export function refLabel(tasks, ref) {
  const r = resolveRef(tasks, ref);
  return r.task ? `${r.item}.${r.task.id}` : String(ref);
}

export const stateLabel = (s) => (s.state === "decision" ? `decision · ${s.by || "?"}` : s.state);

// Findings for one file against the list of open item ids. Pure, so tests can feed it fixtures.
export function checkTasks(tasks, openIds, today) {
  const problems = [];
  const open = new Set(openIds);
  for (const id of Object.keys(tasks)) if (!open.has(id)) problems.push(`#${id}: has tasks but is not an open item (tick-and-remove: a finished story leaves this file)`);
  for (const id of openIds) {
    const ts = tasks[id];
    if (!ts || !ts.length) { problems.push(`#${id}: open item with no tasks`); continue; }
    const ot = openTasks(ts);
    if (!ot.length) problems.push(`#${id}: every task is done — the story is finished, tick the item`);
    const seen = new Set();
    for (const t of ts) {
      if (t.id === undefined) {
        const next = 1 + Math.max(0, ...ts.map((u) => +String(u.id || "").slice(1) || 0));
        problems.push(`#${id}: a task has no id (give it "id": "t${next}", one past the item's highest): ${String(t.text).slice(0, 60)}`);
      } else if (!TASK_ID.test(t.id)) problems.push(`#${id}: task id "${t.id}" is not t<number>`);
      else if (seen.has(t.id)) problems.push(`#${id}: task id "${t.id}" is used twice`);
      seen.add(t.id);
    }
    ts.forEach((t, i) => {
      const w = `#${id} task ${i + 1}`;
      if (typeof t.text !== "string" || !t.text.trim()) problems.push(`${w}: no text`);
      if (t.done !== undefined) {
        if (!validDate(t.done)) problems.push(`${w}: done:"${t.done}" does not parse as YYYY-MM-DD`);
        return;
      }
      if (!STATES.includes(t.state)) problems.push(`${w}: unknown state "${t.state}" (one of ${STATES.join(", ")})`);
      if (t.state === "decision" && !DECIDERS.includes(t.by)) problems.push(`${w}: decision needs by:${DECIDERS.join("|")}`);
      if (t.by && t.state !== "decision") problems.push(`${w}: by: only belongs on a decision`);
      if (!validDate(t.since)) problems.push(`${w}: since:"${t.since}" does not parse as YYYY-MM-DD`);
      else if (today && t.since > today) problems.push(`${w}: since:${t.since} is in the future`);
      if (t.blockedBy !== undefined) {
        const r = resolveRef(tasks, t.blockedBy);
        if (!open.has(r.item)) problems.push(`${w}: blockedBy "${t.blockedBy}" names no open item`);
        else if (r.task === null || r.task?.done) problems.push(`${w}: blockedBy "${t.blockedBy}" names no open task (use <item>.t<n>; if that task is done, remove the blockedBy)`);
        else if (r.task === t) problems.push(`${w}: blockedBy "${t.blockedBy}" is the task itself`);
      }
    });
  }
  return problems;
}

// Blocked is DERIVED, never a tenth state (#wblkd): a task is blocked while what it names is not done.
export function isBlocked(tasks, t) {
  if (!t || t.done || t.blockedBy === undefined) return false;
  const r = resolveRef(tasks, t.blockedBy);
  if (r.task) return !r.task.done;
  if (r.task === null) return false;
  return openTasks(tasks[r.item] || []).length > 0;
}
