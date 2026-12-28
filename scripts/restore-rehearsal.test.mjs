// A dump carries no roles, so the rehearsal must make every role a migration creates, or the objects naming it fail to
// restore. rls_definer (0375) was missing until this test: 166 errors and 166 policies lost, on every rehearsal since.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

test("the rehearsal makes every role the migrations create", () => {
  const sql = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql"))
    .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8").replace(/--.*$/gm, "")).join("\n");
  const created = [...new Set([...sql.matchAll(/\bcreate\s+(?:role|user(?!\s+mapping))\s+"?([a-z_][a-z0-9_]*)"?/gi)].map((m) => m[1]))];
  assert.ok(created.includes("rls_definer"), "the scan no longer finds 0375's role");
  const prep = /const PREP_SQL = `([^`]*)`/.exec(readFileSync("scripts/restore-rehearsal.mjs", "utf8"))[1];
  for (const role of created) assert.match(prep, new RegExp(`create role ${role}\\b|'${role}'`), `PREP_SQL does not make ${role}`);
});

test("every step is awaited, so a failed one still stops the server and deletes its data", () => {
  const unawaited = readFileSync("scripts/restore-rehearsal.mjs", "utf8").split(/\r?\n/).filter((l) => /^\s*step\(/.test(l));
  assert.deepEqual(unawaited, []);
});
