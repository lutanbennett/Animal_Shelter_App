// #bkprn: `backup.mjs --local` names the dumps past the retention and removes none.
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { LOCAL_KEEP, localDumpReport } from "./lib/local-dump-report.mjs";

const now = new Date("2026-12-08T09:00:00Z");
const dump = (day, env = "production") => `lannacare-${env}-2026-12-0${day}T0900Z.dump.age`;

function inFolder(names, fn) {
  const dir = mkdtempSync(join(tmpdir(), "bkprn-"));
  try {
    for (const n of names) writeFileSync(join(dir, n), "fabricated");
    const lines = localDumpReport(dir, "production", now);
    assert.deepEqual(readdirSync(dir).sort(), [...names].sort(), "nothing is removed or renamed");
    fn(lines);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("more than the retention: each older dump is named with its age, newest kept", () => {
  inFolder([1, 2, 3, 4, 5].map((d) => dump(d)), (lines) => {
    assert.equal(lines.length, 3);
    assert.match(lines[0], /NOT deleted: lannacare-production-2026-12-02T0900Z\.dump\.age \(6 days old/);
    assert.match(lines[1], /2026-12-01T0900Z\.dump\.age \(7 days old/);
    assert.match(lines[2], /Nothing was removed/);
  });
});

test("exactly the retention, fewer, and an empty folder print nothing", () => {
  assert.equal(LOCAL_KEEP, 3);
  for (const days of [[1, 2, 3], [1, 2], []]) inFolder(days.map((d) => dump(d)), (lines) => assert.deepEqual(lines, []));
});

test("a name that is not this environment's dump is neither named nor counted", () => {
  const others = [
    "notes.txt",
    "lannacare-production-2026-11-01T0900Z.dump",
    "lannacare-production-2026-11-01T0900Z.dump (1).age",
    "copy of lannacare-production-2026-11-01T0900Z.dump.age",
    "lannacare-production-old.dump.age",
    dump(1, "dev"),
  ];
  inFolder([...others, dump(2), dump(3), dump(4)], (lines) => assert.deepEqual(lines, []));
  inFolder([...others, dump(2), dump(3), dump(4), dump(5)], (lines) => {
    assert.equal(lines.length, 2);
    assert.match(lines[0], /production-2026-12-02T0900Z/);
  });
});
