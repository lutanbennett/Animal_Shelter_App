import test from "node:test";
import assert from "node:assert/strict";
import { learnedNameKey, resolveRememberedName, shouldLearn } from "./learned-names.ts";

const r = (id, name, deceased = false) => ({ id, name, code: null, deceased });

test("tidy rule matches learned_name_key()", () => {
  assert.equal(learnedNameKey("  (Mom) "), "mom");
  assert.equal(learnedNameKey("Jaja\u200B  Noi."), "jaja noi");
  assert.equal(learnedNameKey("ลัคกี้"), "ลัคกี้");
  assert.equal(learnedNameKey(null), "");
});

test("one living animal is used; two is a question; a deceased one is offered, never applied", () => {
  const held = [{ printed_name: "Jaja", resident: r("1", "Jaja Noi") }, { printed_name: " JAJA ", resident: r("2", "Jaja Yai") }, { printed_name: "Old", resident: r("3", "Old Boy", true) }];
  assert.equal(resolveRememberedName("nothing", held).status, "none");
  const q = resolveRememberedName("jaja", held);
  assert.equal(q.status, "question");
  assert.equal(q.candidates.length, 2);
  assert.equal(resolveRememberedName("old", held).status, "deceased");
  assert.equal(resolveRememberedName("Jaja", [held[0]]).status, "one");
});

test("only a person's correction teaches, never a name equal to the animal's own", () => {
  assert.equal(shouldLearn("Jaja", "Jaja Noi", true), true);
  assert.equal(shouldLearn("Jaja", "Jaja Noi", false), false);
  assert.equal(shouldLearn("jaja noi.", "Jaja Noi", true), false);
  assert.equal(shouldLearn("", "Jaja", true), false);
});
