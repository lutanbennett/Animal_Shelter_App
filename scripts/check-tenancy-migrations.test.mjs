import test from "node:test";
import assert from "node:assert/strict";
import { lintMigration } from "./lib/tenancy-migration-lint.mjs";

// #tndrp: a drop and create loses the owner; create or replace keeps it.
const existing = new Set(["function:public.record_intake"]);
const body = "create function record_intake(a text) returns void language plpgsql security definer as $$ begin null; end $$;";
const dropCreate = `drop function if exists record_intake(text);\n${body}`;

test("pre-0638 shape: drop and create, no owner line -> fails (rule 2)", () => {
  const { findings } = lintMigration(dropCreate, { existing });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, 2);
});
test("drop and create with the owner line -> passes", () => {
  const sql = `${dropCreate}\nalter function record_intake(text) owner to rls_definer;`;
  assert.deepEqual(lintMigration(sql, { existing }).findings, []);
});
test("create or replace of an existing function keeps its owner -> not judged", () => {
  const sql = body.replace("create function", "create or replace function");
  assert.deepEqual(lintMigration(sql, { existing }).findings, []);
});
test("drop and create of an invoker function -> not judged", () => {
  const sql = dropCreate.replace("security definer", "security invoker");
  assert.deepEqual(lintMigration(sql, { existing }).findings, []);
});
test("before the cut-off a dropped function is left alone (applied files are never edited)", () => {
  assert.deepEqual(lintMigration(dropCreate, { existing, judgeDroppedFunctions: false }).findings, []);
});
