import { test } from "node:test";
import assert from "node:assert/strict";
import { appRows, isConsoleWording, plan, websiteRows } from "./lib/platform-wording.mjs";

const e = (path, en, th = "ก") => ({ path, en, th });

test("console wording is left out, the public product site is not", () => {
  assert.ok(isConsoleWording("admin.productAdmin.shelterName"));
  assert.ok(!isConsoleWording("admin.productAdmin.about.heading"));
  assert.ok(!isConsoleWording("admin.status.title"));
});

test("visitors first, then staff, then admin screens", () => {
  const rows = appRows([e("admin.users.title", "Users"), e("residents.title", "Residents"), e("adopt.ourWorkNav", "Our work"), e("admin.productAdmin.sheltersTitle", "Shelters")]);
  assert.deepEqual(rows.map((r) => r.place), ["adopt.ourWorkNav", "residents.title", "admin.users.title"]);
});

test("approved website lines are left alone", () => {
  const rows = websiteRows(
    [{ id: 1, page: "home", key: "heading", en: "Hi" }, { id: 2, page: "home", key: "lead", en: "Yo" }],
    [{ row_id: 1, status: "approved", text: "ก" }],
  );
  assert.deepEqual(rows.map((r) => r.place), ["home/lead"]);
});

test("a second run changes nothing; a correction survives; a changed English waits again", () => {
  const w = { language: "th", surface: "app", place: "a.b", english: "A", translation: "ก" };
  const places = new Set(["a.b"]);
  const first = plan([w], [], places, 0);
  assert.equal(first.insert.length, 1);
  const row = { id: "1", ...w, proposed: "ก", translation: "ข", status: "corrected" };
  assert.deepEqual(plan([w], [row], places, 0), { insert: [], update: [], remove: [] });
  assert.deepEqual(plan([{ ...w, translation: "ข" }], [row], places, 0).update, [{ id: "1", patch: { proposed: "ข" } }]);
  assert.equal(plan([{ ...w, english: "B" }], [row], places, 0).update[0].patch.status, "waiting");
  assert.deepEqual(plan([], [{ ...row, status: "waiting" }], new Set(), 0).remove, ["1"]);
});
