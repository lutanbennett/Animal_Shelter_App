// #dfnrg: a note deferred in one release must not be lost by every release after it.
import test from "node:test";
import assert from "node:assert/strict";
import { scanPlans, splitCarried } from "./lib/deferred-notes.mjs";

const plan = (name, answer) => ({ file: `docs/test-plans/${name}.md`, text: `- [ ] **Release notes.** — n/a: ${answer}` });
const earlier = scanPlans([
  plan("closed-later", "0495 on production and the Pi update are still outstanding"),
  plan("still-blocked", "the production backfill has not run"),
  plan("answered", "not live until the production Worker deploy"),
  plan("record-0-54-2", "nothing visible; the notes shipped in the cut"),
]).candidates;
const ledger = {
  settled: { "docs/test-plans/answered.md": "stale" },
  waiting: { "docs/test-plans/still-blocked.md": "the backfill" },
};
const names = (list) => list.map((c) => c.file.slice("docs/test-plans/".length, -3));

test("an earlier release's unanswered deferral is surfaced", () => {
  assert.deepEqual(names(splitCarried(earlier, ledger).carried), ["closed-later"]);
});

test("a step known to be open is shown as waiting, never as owed", () => {
  assert.deepEqual(names(splitCarried(earlier, ledger).waiting), ["still-blocked"]);
});

test("a ticked plan drops out by itself", () => {
  assert.equal(scanPlans([{ file: "docs/test-plans/a.md", text: "- [x] **Release notes.** written" }]).candidates.length, 0);
});
