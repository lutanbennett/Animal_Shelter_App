import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanWebsiteUpdate } from "./form.ts";

const base = { about: "Biscuit", note: "", senderName: "", senderEmail: "" };

test("words only is accepted", () => {
  const r = cleanWebsiteUpdate({ ...base, note: "Doing well" });
  assert.equal(r.ok, true);
});
test("a picture only is accepted", () => {
  const r = cleanWebsiteUpdate(base, { withPhotos: true });
  assert.equal(r.ok, true);
  assert.equal(r.row.note, "");
});
test("words and a picture is accepted", () => {
  assert.equal(cleanWebsiteUpdate({ ...base, note: "Hi" }, { withPhotos: true }).ok, true);
});
test("neither is refused, and so is spaces alone", () => {
  assert.deepEqual(cleanWebsiteUpdate(base), { ok: false, problem: "note" });
  assert.deepEqual(cleanWebsiteUpdate({ ...base, note: "   " }), { ok: false, problem: "note" });
});
test("the animal is still required, and the length limit still holds with a picture", () => {
  assert.deepEqual(cleanWebsiteUpdate({ ...base, about: "" }, { withPhotos: true }), { ok: false, problem: "about" });
  assert.deepEqual(cleanWebsiteUpdate({ ...base, note: "x".repeat(4001) }, { withPhotos: true }), { ok: false, problem: "note" });
});
