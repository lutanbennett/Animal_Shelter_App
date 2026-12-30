import { test } from "node:test";
import assert from "node:assert/strict";
import { isStartAgain, mergeBills, mergeResidents, takeLead } from "./follow-up.ts";
import { parseSentence } from "./sentence.ts";

test("start again, in both languages", () => {
  for (const s of ["start again", "Start over.", "clear", "reset", "เริ่มใหม่", "ล้างตัวกรอง"]) assert.ok(isStartAgain(s), s);
  for (const s of ["clear zone", "started in May", "Reset Co"]) assert.ok(!isStartAgain(s), s);
});

test("lead words", () => {
  assert.deepEqual(takeLead("and only over 500"), { text: "over 500", led: true });
  assert.deepEqual(takeLead("and deceased"), { text: "and deceased", led: false });
  assert.deepEqual(takeLead("Justin"), { text: "Justin", led: false });
  assert.deepEqual(takeLead("เฉพาะค่าไฟ"), { text: "ค่าไฟ", led: true });
});

const opts = { today: "2026-12-31", named: [{ kind: "category", id: "fuel", names: ["Fuel"] }, { kind: "category", id: "food", names: ["Food"] }] };

test("a follow-up reads a lone name; other words are still searched", () => {
  assert.equal(parseSentence("Fuel", opts).sentence, false);
  assert.deepEqual(parseSentence("Fuel", { ...opts, follow: true }).found, [{ kind: "category", id: "fuel" }]);
  assert.equal(parseSentence("Tesco", { ...opts, follow: true }).sentence, false);
  assert.equal(parseSentence("dog food", { ...opts, follow: true }).sentence, false);
  const led = parseSentence("dogs", { ...opts, follow: true, led: true });
  assert.deepEqual([led.sentence, led.found, led.unread], [true, [], ["dogs"]]);
});

test("bills: a new range replaces the old one, the rest stays", () => {
  const current = { from: "2026-01-01", to: "2026-01-31", min: "10", max: "", category: "a", supplier: "s", animal: "" };
  assert.deepEqual(mergeBills(current, { from: "2026-02-01", category: "b" }), { ...current, from: "2026-02-01", to: "", category: "b" });
});

const none = { zones: [], enclosure: "", status: "", unallocated: false, all: false, noChip: false, records: {} };
const zoneOf = new Map([["e1", "z1"]]);

test("residents: narrows, and the newest wins where the list cannot hold both", () => {
  const first = { ...none, zones: ["z1"], records: { vax: "due" } };
  assert.deepEqual(mergeResidents(first, { ...none, noChip: true }, zoneOf), { ...first, noChip: true });
  assert.deepEqual(mergeResidents(first, { ...none, status: "adopted" }, zoneOf), { ...first, zones: [], status: "adopted" });
  assert.equal(mergeResidents({ ...first, enclosure: "e1" }, { ...none, zones: ["z2"] }, zoneOf).enclosure, "");
  assert.deepEqual(mergeResidents(first, { ...none, records: { vax: "none" } }, zoneOf).records, { vax: "none" });
});
