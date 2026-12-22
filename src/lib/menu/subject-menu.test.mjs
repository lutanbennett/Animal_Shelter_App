import test from "node:test";
import assert from "node:assert/strict";
import { HUBS, ROUTES } from "../permissions/routes.ts";
import { SUBJECT_GROUPS, subjectMenuFor } from "./subject-menu.ts";

const placed = SUBJECT_GROUPS.flatMap((g) => g.paths);

test("every registered page is placed: a home hub, a fixed sidebar link, or admin-only", () => {
  const unplaced = ROUTES.filter((r) => !r.hub && !r.sidebar && !r.adminOnly).map((r) => r.path);
  assert.deepEqual(unplaced, []);
});

test("a page's hubs are real hubs, and its home is never also listed as another hub", () => {
  for (const r of ROUTES) {
    const all = [...(r.hub ? [r.hub] : []), ...(r.alsoHubs ?? [])];
    assert.ok(all.every((p) => HUBS.includes(p.hub)), r.path);
    assert.equal(new Set(all.map((p) => p.hub)).size, all.length, `${r.path} lists one hub twice`);
    if (r.alsoHubs) assert.ok(r.hub, `${r.path} has other hubs but no home`);
  }
});

test("the derived map names only registered pages", () => {
  const known = new Set(ROUTES.map((r) => r.path));
  assert.deepEqual(placed.filter((p) => !known.has(p)), []);
});

test("a login that opens nothing gets no groups, and never a bare heading", () => {
  assert.deepEqual(subjectMenuFor(() => false, (p) => p), []);
});

test("it never adds a page the login cannot open", () => {
  const allowed = new Set(["/bills/list", "/contacts"]);
  const menu = subjectMenuFor((p) => allowed.has(p), (p) => p).flatMap((g) => g.paths);
  assert.deepEqual(menu.sort(), ["/bills/list", "/contacts"]);
});

test("two copies with one label draw once, the first the login can open", () => {
  const menu = subjectMenuFor((p) => p === "/contacts" || p === "/management/contacts", () => "Contacts");
  assert.deepEqual(menu, [{ key: "people", paths: ["/contacts"] }]);
});
