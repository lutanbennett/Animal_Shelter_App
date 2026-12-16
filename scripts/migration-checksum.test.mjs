import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checksumReport, migrationChecksum, planRerecord } from "./lib/migrations.mjs";

test("checksum ignores line endings", () => {
  assert.equal(migrationChecksum("a\r\nb"), migrationChecksum("a\nb"));
  assert.notEqual(migrationChecksum("a"), migrationChecksum("b"));
});

test("null is unrecorded, never edited; a changed body is edited; a missing file is skipped", () => {
  const sql = { "0001_a.sql": "select 1;", "0002_b.sql": "select 2;", "0003_c.sql": "select 3;" };
  const rows = [
    { filename: "0001_a.sql", checksum: migrationChecksum("select 1;") },
    { filename: "0002_b.sql", checksum: migrationChecksum("select 2; -- before the edit") },
    { filename: "0003_c.sql", checksum: null },
    { filename: "0004_gone.sql", checksum: migrationChecksum("x") },
  ];
  assert.deepEqual(checksumReport(rows, (n) => sql[n] ?? null), { edited: ["0002_b.sql"], unrecorded: ["0003_c.sql"] });
});

test("rerecord plans one applied file, and refuses an unapplied or missing one", () => {
  const rows = [{ filename: "0001_a.sql", checksum: "old" }];
  assert.deepEqual(planRerecord(rows, "0001_a.sql", "x"), { old: "old", new: migrationChecksum("x") });
  assert.match(planRerecord(rows, "0002_b.sql", "x").refuse, /not recorded as applied/);
  assert.match(planRerecord(rows, "0001_a.sql", null).refuse, /no file/);
});

test("rerecord refuses production and uat before touching git or a database", () => {
  const script = fileURLToPath(new URL("./apply-migrations.mjs", import.meta.url));
  for (const env of ["production", "uat"]) {
    const r = spawnSync(process.execPath, [script, "--env", env, "--rerecord-checksum", "0001_a.sql"], { encoding: "utf8" });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /dev database only/);
  }
});
