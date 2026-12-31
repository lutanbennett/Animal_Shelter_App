import test from "node:test";
import assert from "node:assert/strict";
import { isDatabaseSentence } from "./db-error-rule.ts";

// #crshd t6: which database messages are our own sentences and may be shown.

test("sentences our functions raise are kept", () => {
  for (const [code, message] of [
    ["P0001", "That text no longer exists"],
    ["22023", "shelter name required"],
    ["23505", "host already mapped"],
  ]) {
    assert.equal(isDatabaseSentence({ code, message }), true, message);
  }
});

test("Postgres's own wording is never kept", () => {
  for (const [code, message] of [
    ["23505", 'duplicate key value violates unique constraint "contacts_pkey"'],
    ["42501", "permission denied for table contacts"],
    ["42501", 'new row violates row-level security policy for table "contacts"'],
    ["23514", 'new row for relation "x" violates check constraint "y"'],
    ["23502", 'null value in column "name" of relation "x" violates not-null constraint'],
    ["42703", 'column "nope" does not exist'],
    ["PGRST116", "JSON object requested, multiple (or no) rows returned"],
  ]) {
    assert.equal(isDatabaseSentence({ code, message }), false, message);
  }
});

test("an error with no code is not a database sentence", () => {
  assert.equal(isDatabaseSentence({ message: "fetch failed" }), false);
});
