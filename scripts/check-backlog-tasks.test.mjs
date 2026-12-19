// check-backlog-tasks: a finding exits 3, a crash exits 1, a clean file exits 0
// (docs/decisions/2026-12-09-backlog-stories-and-tasks.md). The hook refuses only on 3.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkTasks, derivedState, refLabel } from "./lib/backlog-tasks.mjs";

const SCRIPT = fileURLToPath(new URL("./check-backlog-tasks.mjs", import.meta.url));
const BACKLOG = "# Backlog\n\n## Security\n\n- [ ] <!--#aaaaa--> **A title.** Body.\n\n## Completed\n";
const T = (o) => ({ id: "t1", text: "Do it", state: "buildable", since: "2026-01-01", ...o });

function run(tasks, backlog = BACKLOG) {
  const dir = mkdtempSync(join(tmpdir(), "backlog-tasks-"));
  try {
    mkdirSync(join(dir, "docs"));
    writeFileSync(join(dir, "docs", "backlog.md"), backlog);
    if (tasks !== null) writeFileSync(join(dir, "docs", "backlog-tasks.json"), typeof tasks === "string" ? tasks : JSON.stringify(tasks));
    const r = spawnSync(process.execPath, [SCRIPT], { cwd: dir, encoding: "utf8", env: { ...process.env, BACKLOG_DIR: dir } });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("an open item with an open task passes", () => assert.equal(run({ aaaaa: [T()] }).code, 0));
test("an open item with no tasks exits 3", () => assert.equal(run({}).code, 3));
test("an open item whose tasks are all done exits 3", () => assert.equal(run({ aaaaa: [{ id: "t1", text: "x", done: "2026-12-09" }] }).code, 3));
test("a corrupt tasks file is a finding, not a crash", () => assert.equal(run("{nope").code, 3));
test("an absent tasks file is a crash, so an old branch still commits", () => assert.equal(run(null).code, 1));

test("rules, on the pure function", () => {
  const ids = ["aaaaa", "bbbbb"];
  const bad = (tasks) => checkTasks(tasks, ids, "2026-12-09");
  assert.equal(bad({ aaaaa: [T()], bbbbb: [T()] }).length, 0);
  assert.match(bad({ aaaaa: [T({ state: "soon" })], bbbbb: [T()] })[0], /unknown state/);
  assert.match(bad({ aaaaa: [T({ state: "decision" })], bbbbb: [T()] })[0], /decision needs by/);
  assert.match(bad({ aaaaa: [T({ by: "lutan" })], bbbbb: [T()] })[0], /by: only belongs/);
  assert.match(bad({ aaaaa: [T({ since: "2027-01-01" })], bbbbb: [T()] })[0], /future/);
  assert.match(bad({ aaaaa: [T({ since: "soon" })], bbbbb: [T()] })[0], /does not parse/);
  assert.match(bad({ aaaaa: [T({ blockedBy: "zzzzz" })], bbbbb: [T()] })[0], /names no open item/);
  assert.match(bad({ aaaaa: [T({ blockedBy: "bbbbb.t2" })], bbbbb: [T()] })[0], /names no open task/);
  assert.equal(bad({ aaaaa: [T({ blockedBy: "bbbbb.t1" })], bbbbb: [T()] }).length, 0);
  assert.match(bad({ aaaaa: [T({ blockedBy: "bbbbb.1" })], bbbbb: [T()] })[0], /names no open task/);
  assert.match(bad({ aaaaa: [T({ id: undefined })], bbbbb: [T()] })[0], /has no id \(give it "id": "t1"/);
  assert.match(bad({ aaaaa: [T()], bbbbb: [T()], ccccc: [T()] })[0], /not an open item/);
});

test("a story's state is its first OPEN task, and a done task is skipped", () => {
  assert.deepEqual(derivedState([{ text: "a", done: "2026-12-09" }, T({ state: "decision", by: "lutan" }), T({ state: "lutan" })]), { state: "decision", by: "lutan" });
  assert.equal(derivedState([{ text: "a", done: "2026-12-09" }]), null);
});

test("a stable id keeps pointing at the same task, and its LABEL no longer moves either", () => {
  // Until 2026-12-14 the label was the position among open tasks, so ticking t1 turned
  // bbbbb.t2 into "bbbbb.1" and any number quoted earlier went stale. Lutan asked for the id
  // to stay with its task forever, closed ones included, so the label is now the id itself.
  const ids = ["aaaaa", "bbbbb"];
  const b = [T({ id: "t1" }), T({ id: "t2" })];
  const a = [T({ blockedBy: "bbbbb.t2" })];
  assert.equal(refLabel({ aaaaa: a, bbbbb: b }, "bbbbb.t2"), "bbbbb.t2");
  const ticked = [{ id: "t1", text: "x", done: "2026-12-09" }, b[1]];
  assert.equal(checkTasks({ aaaaa: a, bbbbb: ticked }, ids, "2026-12-09").length, 0);
  assert.equal(refLabel({ aaaaa: a, bbbbb: ticked }, "bbbbb.t2"), "bbbbb.t2", "the label must not move when a task above is ticked");
});

test("stable ids: a done or missing target, a self-reference, a duplicate and a bad shape all fail", () => {
  const bad = (tasks) => checkTasks(tasks, ["aaaaa", "bbbbb"], "2026-12-09")[0];
  const done = { id: "t1", text: "x", done: "2026-12-09" };
  assert.match(bad({ aaaaa: [T({ blockedBy: "bbbbb.t1" })], bbbbb: [done, T({ id: "t2" })] }), /names no open task/);
  assert.match(bad({ aaaaa: [T({ blockedBy: "bbbbb.t9" })], bbbbb: [T()] }), /names no open task/);
  assert.match(bad({ aaaaa: [T({ id: "t1", blockedBy: "aaaaa.t1" })], bbbbb: [T()] }), /is the task itself/);
  assert.match(bad({ aaaaa: [T({ id: "t1" }), T({ id: "t1" })], bbbbb: [T()] }), /used twice/);
  assert.match(bad({ aaaaa: [T({ id: "1" })], bbbbb: [T()] }), /is not t<number>/);
});

// #wblkd: blocked is derived from blockedBy, never a state.
import { isBlocked } from "./lib/backlog-tasks.mjs";
test("isBlocked: true while the named task is open, false once it is done", () => {
  const tasks = { aaaaa: [T({ id: "t1" }), T({ id: "t2", blockedBy: "aaaaa.t1" })] };
  assert.equal(isBlocked(tasks, tasks.aaaaa[1]), true);
  assert.equal(isBlocked(tasks, tasks.aaaaa[0]), false);
  tasks.aaaaa[0] = { id: "t1", text: "Do it", done: "2026-01-02" };
  assert.equal(isBlocked(tasks, tasks.aaaaa[1]), false);
});
