import { test } from "node:test";
import assert from "node:assert/strict";
import { checksumReport, migrationChecksum } from "./lib/migrations.mjs";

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
