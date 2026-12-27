import test from "node:test";
import assert from "node:assert/strict";
import { SUBJECTS } from "./spec.ts";
import { ROUTES, canOpen } from "../permissions/routes.ts";

// A login holding only one subject's card must open the explorer, so the next subject cannot be missed (#xprpt t6).
const explorer = ROUTES.find((r) => r.path === "/management/explorer");
const only = (activity) => ({
  role: { key: "x", name: "X", labels: null, homePath: null },
  isAdmin: false,
  scopes: { seesLoginEmails: false },
  cells: { [activity]: 2 },
});

for (const [subject, spec] of Object.entries(SUBJECTS)) {
  test(`a login holding only ${spec.activity} opens the explorer (${subject})`, () => {
    assert.ok(explorer);
    assert.equal(canOpen(only(spec.activity), explorer), true);
  });
}
