import { test } from "node:test";
import assert from "node:assert/strict";
import { filterParams, readFilesWords } from "./sentence-words.ts";
import { parseFlatFilter } from "./flat-filter.ts";

const zone = "11111111-1111-1111-1111-111111111111";
const panda = "22222222-2222-2222-2222-222222222222";
const named = [
  { kind: "zone", id: zone, names: ["Zone 1", "โซน 1"] },
  { kind: "animal", id: panda, names: ["Panda", "แพนด้า"] },
];
const read = (text, who = named) => readFilesWords(text, { today: "2026-12-30", named: who });
const is = (text, want, unread = []) =>
  test(text, () => {
    const got = read(text);
    assert.equal(got.sentence, true, "read as a sentence");
    assert.deepEqual(filterParams(got), want);
    assert.deepEqual(got.unread, unread);
    // Every filter it sets is one the page accepts.
    const kept = parseFlatFilter(filterParams(got));
    for (const [k, v] of Object.entries(want)) assert.equal(kept[k], v, k);
  });

is("all the profile pictures for residents in Zone 1", { profile: "1", type: "resident", zone });
is("show me the resident photos", { type: "resident" });
is("medical files for Panda last month", { category: "Medical", animal: panda, from: "2026-11-01", to: "2026-11-30" });
is("blood test files from last year", { type: "blood_test", from: "2025-01-01", to: "2025-12-31" });
is("show me bills since 1 October", { area: "bills", from: "2026-10-01" });
is("project photos in 2025", { type: "project", from: "2025-01-01", to: "2025-12-31" });
is("profile pictures", { profile: "1" });
is("รูปโปรไฟล์สัตว์ในโซน 1", { profile: "1", type: "resident", zone });
is("ไฟล์การแพทย์ของแพนด้า เดือนที่แล้ว", { category: "Medical", animal: panda, from: "2026-11-01", to: "2026-11-30" });
is("photos of dogs in Zone 9", {}, ["dogs", "Zone 9"]);

test("a file name or an animal's name alone is searched as it is", () => {
  assert.deepEqual(read("receipt.pdf"), { sentence: false, term: "receipt.pdf" });
  assert.deepEqual(read("Panda"), { sentence: false, term: "Panda" });
});

// A login that can read no animals and no zones gets no names, so those words are simply not understood.
test("with no names to read, an animal and a zone are only unread words", () => {
  const got = read("photos of Panda in Zone 1", []);
  assert.deepEqual(filterParams(got), {});
  assert.deepEqual(got.unread, ["Panda", "Zone 1"]);
});
