import test from "node:test";
import assert from "node:assert/strict";
import { migrationDrift, renumberedRows } from "./migration-drift.ts";

// The real case (docs/decisions/2026-11-26-dev-migration-0422.md): 0422 was
// applied on dev, renumbered to 0423 before merge, and 0423 applied too.
const files = ["0421_a.sql", "0422_other.sql", "0423_keep_an_admin_per_shelter.sql"];

test("a renumbered file's old row is named, with the file that replaced it", () => {
  const applied = [...files, "0422_keep_an_admin_per_shelter.sql"];
  const { missingFile } = migrationDrift(applied, files);
  assert.deepEqual(renumberedRows(missingFile, files, applied), [
    { row: "0422_keep_an_admin_per_shelter.sql", file: "0423_keep_an_admin_per_shelter.sql" },
  ]);
});

test("not offered while the new name is still unapplied: the row is then the only record", () => {
  const applied = ["0421_a.sql", "0422_other.sql", "0422_keep_an_admin_per_shelter.sql"];
  const { missingFile } = migrationDrift(applied, files);
  assert.deepEqual(renumberedRows(missingFile, files, applied), []);
});

test("an orphan with no namesake is left alone (a real abandoned branch)", () => {
  const applied = [...files, "0424_abandoned.sql"];
  const { missingFile } = migrationDrift(applied, files);
  assert.deepEqual(renumberedRows(missingFile, files, applied), []);
});

test("a different later migration with the same name still matches: name evidence only, pinned", () => {
  // 0482_x applied, renumbered to 0483_x. A later DIFFERENT file with the same name is
  // indistinguishable by name, so the function cannot tell; this pins what is claimed.
  const list = ["0483_x.sql", "0490_other.sql"];
  const applied = ["0482_x.sql", "0483_x.sql"];
  const { missingFile } = migrationDrift(applied, list);
  assert.deepEqual(renumberedRows(missingFile, list, applied), [{ row: "0482_x.sql", file: "0483_x.sql" }]);
  const list2 = ["0490_x.sql", "0483_x.sql"];
  assert.equal(renumberedRows(missingFile, list2, [...applied, "0490_x.sql"]).length, 0, "two namesakes: ambiguous, not offered");
});
