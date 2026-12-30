// Guard: /my draws Add a note / Skip / Done only for a login whose cards let it record a recurring job (CLAUDE.md, buttons follow cards).
// Narrow on purpose: it asserts the gate is PRESENT and asks what record_recurring_job() asks (no render harness in the repo).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("the recurring buttons need recurring.do_own or recurring.do_any", () => {
  assert.ok(read("./page.tsx").includes('canRecordRecurring={can(perms, "recurring.do_any") || can(perms, "recurring.do_own")}'));
  assert.match(read("./MyTaskList.tsx"), /task\.action\?\.kind === "recurringOutcome" && canRecordRecurring && \(\n\s+<RecurringButtons/);
});
