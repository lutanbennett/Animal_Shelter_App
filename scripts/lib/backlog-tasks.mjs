// Stories and tasks (docs/decisions/2026-12-09-backlog-stories-and-tasks.md).
// docs/backlog-tasks.json maps an open item's id to an ORDERED array of tasks:
//   { text, state, by?, since, blockedBy? }   an open task
//   { text, done: "YYYY-MM-DD" }              a finished one, kept so the story shows what was done
// An item's state is NOT typed anywhere: it is the state of its first open task.
// Numbering: tasks are numbered by position among the OPEN tasks only ("mlogo.1" is the first
// task still open); a done task has no number. `blockedBy` is an item id or "<id>.<n>".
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
        const [b, n] = String(t.blockedBy).split(".");
        if (!open.has(b)) problems.push(`${w}: blockedBy "${t.blockedBy}" names no open item`);
        else if (n !== undefined && !(Number.isInteger(+n) && +n >= 1 && +n <= openTasks(tasks[b] || []).length))
          problems.push(`${w}: blockedBy "${t.blockedBy}" names no open task`);
      }
    });
  }
  return problems;
}
