import { test } from "node:test";
import assert from "node:assert/strict";
import { readResidentsWords, recordParams, residentsFilters } from "./sentence-words.ts";

const zone = (id, ...names) => ({ kind: "zone", id, names, word: true, part: ["zone", "โซน"] });
const named = [
  zone("mid", "Middle Zone - Green", "โซนกลาง"),
  zone("fw", "Front Zone - White"),
  zone("fb", "Front Zone - Blue"),
  { kind: "enclosure", id: "e1", names: ["Puppy 1"], word: true, part: ["enclosure", "คอก"] },
];
const inZone = new Map([["e1", "fw"]]);
const read = (text) => readResidentsWords(text, { today: "2026-12-30", named });
const is = (text, want, unread = []) =>
  test(text, () => {
    const got = read(text);
    assert.equal(got.sentence, true, "read as a sentence");
    const filters = residentsFilters(got, inZone);
    delete filters.clash;
    const on = Object.fromEntries(Object.entries(filters).filter(([, v]) => (Array.isArray(v) ? v.length : v)));
    assert.deepEqual(on, want);
    assert.deepEqual(got.unread, unread);
  });

is("show me all residents in the middle zone", { zones: ["mid"] });
is("middle zone", { zones: ["mid"] });
is("Middle Zone - Green", { zones: ["mid"] });
is("residents in zone middle", { zones: ["mid"] });
is("front zone", { zones: ["fw", "fb"] });
is("show residents in front zone white", { zones: ["fw"] });
is("middle zone and front zone blue", { zones: ["mid", "fb"] });
is("แสดงสัตว์ในโซนกลาง", { zones: ["mid"] });
is("residents with no microchip", { noChip: true });
is("show residents without a microchip in the middle zone", { zones: ["mid"], noChip: true });
is("สัตว์ที่ไม่มีไมโครชิป", { noChip: true });
is("show adopted residents", { status: "adopted" });
is("adopted", { status: "adopted" });
is("สัตว์ที่เสียชีวิตแล้ว", { status: "deceased" });
is("show all residents including deceased", { all: true });
is("residents in puppy 1", { enclosure: "e1" });
is("residents in enclosure puppy 1", { enclosure: "e1" });
is("off-site residents", { zones: ["offsite"] });
is("show residents not adopted", {}, ["not adopted"]);
is("show all dogs in the middle zone", { zones: ["mid"] }, ["dogs"]);
is("show residents from last month", {}, ["last month"]);
is("show all residents", {});

test("a status beside a zone is said, not applied", () => {
  const { status, clash } = residentsFilters(read("adopted residents in the middle zone"), inZone);
  assert.equal(status, "");
  assert.deepEqual(clash, [{ kind: "status", id: "adopted" }]);
});
test("an enclosure outside the zone asked for is said", () => {
  const { enclosure, clash } = residentsFilters(read("residents in puppy 1 in the middle zone"), inZone);
  assert.equal(enclosure, "");
  assert.deepEqual(clash, [{ kind: "enclosure", id: "e1" }]);
});
for (const plain of ["Lucky", "R-0042", "Big Lucky", "แพนด้า บราวน์"])
  test(`searched directly: ${plain}`, () => assert.equal(read(plain).sentence, false));

// #onebx t8: the records attached to each animal.
const RAB = "11111111-1111-1111-1111-111111111111";
const AMOX = "22222222-2222-2222-2222-222222222222";
const withRecords = [
  ...named,
  { kind: "vaxtype", id: RAB, names: ["Rabies"], word: true, part: ["shot", "vaccine", "vaccination", "วัคซีน"] },
  { kind: "med", id: AMOX, names: ["Amoxicillin"] },
];
const rec = (text, want, unread = []) =>
  test(`record: ${text}`, () => {
    const got = readResidentsWords(text, { today: "2026-12-30", named: withRecords });
    assert.equal(got.sentence, true, "read as a sentence");
    assert.deepEqual(recordParams(got), want);
    assert.deepEqual(got.unread, unread);
  });

rec("residents who need a rabies shot", { vax: `due:${RAB}` });
rec("show residents overdue for rabies vaccination", { vax: `overdue:${RAB}` });
rec("vaccinations due", { vax: "due" });
rec("who has never had a rabies shot", { vax: `none:${RAB}` });
rec("สัตว์ที่ครบกำหนดฉีดวัคซีน", { vax: "due" });
rec("blood tests due", { blood: "due" });
rec("residents with overdue blood tests", { blood: "overdue" });
rec("residents on medication", { meds: "on" });
rec("residents on amoxicillin", { meds: `on:${AMOX}` });
rec("residents with no medication", { meds: "none" });
rec("residents over 20 kg", { kg: "gt:20" });
rec("dogs under 10kg", { kg: "lt:10" }, ["dogs"]);
rec("residents between 10 and 20 kg", { kg: "bt:10:20" });
rec("residents not weighed in the last 3 months", { weighed: "none:2026-10-01:2026-12-30" });
rec("residents seen by a vet last month", { visit: "yes:2026-11-01:2026-11-30" });
rec("residents with no vet visit since June", { visit: "none:2026-06-01:" });
rec("residents in the middle zone who need a rabies shot", { vax: `due:${RAB}` });
rec("show residents that are due", {}, ["due"]);
test("a name alone is still searched", () => assert.equal(read("Due").sentence, false));
