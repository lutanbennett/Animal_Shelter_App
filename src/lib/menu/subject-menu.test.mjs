import test from "node:test";
import assert from "node:assert/strict";
import { ROUTES } from "../permissions/routes.ts";
import { SUBJECT_GROUPS, subjectMenuFor } from "./subject-menu.ts";

const placed = SUBJECT_GROUPS.flatMap((g) => g.paths);

test("every registered page is in the menu map", () => {
  const missing = ROUTES.map((r) => r.path).filter((p) => !placed.includes(p));
  assert.deepEqual(missing, []);
});

test("the map names only registered pages", () => {
  const known = new Set(ROUTES.map((r) => r.path));
  assert.deepEqual(placed.filter((p) => !known.has(p)), []);
});

test("a login that opens nothing gets no groups, and never a bare heading", () => {
  assert.deepEqual(subjectMenuFor(() => false, (p) => p), []);
});

test("it never adds a page the login cannot open", () => {
  const allowed = new Set(["/bills/general", "/contacts"]);
  const menu = subjectMenuFor((p) => allowed.has(p), (p) => p).flatMap((g) => g.paths);
  assert.deepEqual(menu.sort(), ["/bills/general", "/contacts"]);
});

test("two copies with one label draw once, the first the login can open", () => {
  const menu = subjectMenuFor((p) => p === "/contacts" || p === "/management/contacts", () => "Contacts");
  assert.deepEqual(menu, [{ key: "people", paths: ["/contacts"] }]);
});
