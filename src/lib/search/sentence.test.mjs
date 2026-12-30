import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSentence } from "./sentence.ts";

const named = [
  { kind: "category", id: "fuel", names: ["Fuel", "น้ำมัน"] },
  { kind: "category", id: "elec", names: ["Electricity", "ค่าไฟ"] },
  { kind: "category", id: "food", names: ["Food", "อาหาร"] },
  { kind: "supplier", id: "ptt", names: ["PTT Station Co., Ltd."] },
  { kind: "supplier", id: "seven", names: ["7-Eleven"] },
  { kind: "animal", id: "panda", names: ["Panda", "แพนด้า"] },
  { kind: "animal", id: "may", names: ["Lucky"] },
  { kind: "animal", id: "twin1", names: ["Coco"] },
  { kind: "animal", id: "twin2", names: ["Coco"] },
];
const today = "2026-12-30";
const read = (text) => parseSentence(text, { today, named });
const is = (text, want, found = [], unread = []) =>
  test(text, () => {
    const got = read(text);
    assert.equal(got.sentence, true, "read as a sentence");
    const { from, to, min, max } = got;
    assert.deepEqual(JSON.parse(JSON.stringify({ from, to, min, max })), want);
    assert.deepEqual(got.found.map((f) => f.id), found);
    assert.deepEqual(got.unread, unread);
  });

is("show me all of the fuel bills between 1 Oct and 31 Dec", { from: "2026-10-01", to: "2026-12-31" }, ["fuel"]);
is("fuel bills from 1 October 2025 to 15 January 2026", { from: "2025-10-01", to: "2026-01-15" }, ["fuel"]);
is("bills between 1 and 15 October", { from: "2026-10-01", to: "2026-10-15" });
is("bills from 1 Dec to 15 Jan 2026", { from: "2025-12-01", to: "2026-01-15" });
is("electricity bills last month", { from: "2026-11-01", to: "2026-11-30" }, ["elec"]);
is("show bills over 1,000 baht", { min: "1000.01" });
is("bills under 2k from PTT Station", { max: "1999.99" }, ["ptt"]);
is("bills between 500 and 1000 baht", { min: "500", max: "1000" });
is("food bills for Panda in 2568", { from: "2025-01-01", to: "2025-12-31" }, ["food", "panda"]);
is("show bills since 1/10/2026", { from: "2026-10-01" });
is("bills before March 2026", { to: "2026-02-28" });
is("7-eleven bills this year", { from: "2026-01-01", to: "2026-12-31" }, ["seven"]);
is("bills in the last 30 days", { from: "2026-12-01", to: "2026-12-30" });
is("แสดงบิลน้ำมันตั้งแต่ 1 ต.ค. 2569 ถึง 31 ธ.ค. 2569", { from: "2026-10-01", to: "2026-12-31" }, ["fuel"]);
is("บิลค่าไฟเดือนที่แล้ว", { from: "2026-11-01", to: "2026-11-30" }, ["elec"]);
is("ขอดูบิลอาหารของแพนด้า ปี ๒๕๖๘", { from: "2025-01-01", to: "2025-12-31" }, ["food", "panda"]);
is("บิลที่มากกว่า 1,000 บาท", { min: "1000.01" });
is("บิลน้ำมันไม่เกิน 500 บาท เดือนตุลาคม", { from: "2026-10-01", to: "2026-10-31", max: "500" }, ["fuel"]);
is("บิลระหว่าง 500 ถึง 1000 บาท", { min: "500", max: "1000" });

// Refusals: what cannot be read is said, never guessed.
is("fuel bills from Bob", {}, ["fuel"], ["bob"].map(() => "Bob"));
is("show bills around christmas", {}, [], ["around christmas"]);
is("show bills that are not fuel", {}, [], ["not fuel"]);
is("fuel and food bills", {}, ["fuel"], ["food"]);
is("show bills for Coco", {}, [], ["Coco"]);
is("show bills on 31 February", {}, [], ["on 31 February"]);
is("show bills for 500", {}, [], ["500"]);
is("บิลน้ำมันของสมชาย", {}, ["fuel"], ["สมชาย"]);
is("บิลยกเว้นค่าไฟ", {}, [], ["ยกเว้นค่าไฟ"]);

for (const plain of ["Panda", "แพนด้า", "PTT Station", "INV-0042", "2568", "dog food", "fuel", "Lucky Panda"])
  test(`searched directly: ${plain}`, () => assert.deepEqual(read(plain), { sentence: false, term: plain }));
test("an invoice number after its words is searched alone", () => assert.deepEqual(read("invoice no. INV-0042"), { sentence: false, term: "INV-0042" }));

is("fuel bills from last month", { from: "2026-11-01", to: "2026-11-30" }, ["fuel"]);
is("fuel bills since last month", { from: "2026-11-01" }, ["fuel"]);
