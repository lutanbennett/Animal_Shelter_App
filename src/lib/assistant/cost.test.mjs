import test from "node:test";
import assert from "node:assert/strict";
import { averageCost } from "./cost.ts";

const lot = (quantity, factor) => [{ quantity, unit: "pack", factor }];

test("averages what was paid per pack and per unit", () => {
  const s = averageCost([
    { paid: 1400, quantity: 20000, entered: lot(1, 20000), date: "2026-10-01" },
    { paid: 2700, quantity: 40000, entered: lot(2, 20000), date: "2026-11-01" },
  ]);
  assert.equal(s.purchases, 2);
  assert.equal(s.packs.length, 1);
  assert.equal(s.packs[0].average, 1366.6666666666667);
  assert.equal(s.perUnit, 4100 / 60000);
  assert.deepEqual([s.from, s.to], ["2026-10-01", "2026-11-01"]);
});

test("a discounted line counts as the money paid, not the list price", () => {
  // 7 bags at 1450 = 10150 list, 315 off: the line holds 9835.
  const s = averageCost([{ paid: 9835, quantity: 140000, entered: lot(7, 20000), date: "2026-12-01" }]);
  assert.equal(s.packs[0].average, 9835 / 7);
});

test("a delivery with no pack size is left out of the pack figure and counted", () => {
  const s = averageCost([
    { paid: 1400, quantity: 20000, entered: lot(1, 20000), date: "2026-10-01" },
    { paid: 440, quantity: 5940, entered: null, date: "2026-10-05" },
  ]);
  assert.equal(s.purchases, 2);
  assert.equal(s.leftOutOfPacks, 1);
  assert.equal(s.packs[0].purchases, 1);
  assert.equal(s.perUnit, 1840 / 25940);
});

test("two pack sizes of one item are kept apart, and a size can be picked", () => {
  const rows = [
    { paid: 1400, quantity: 20000, entered: lot(1, 20000), date: "2026-10-01" },
    { paid: 400, quantity: 5000, entered: lot(1, 5000), date: "2026-10-02" },
    { paid: 700, quantity: 10000, entered: lot(2, 5000), date: "2026-10-03" },
  ];
  const all = averageCost(rows);
  assert.deepEqual(all.packs.map((g) => [g.size, g.average]), [[5000, 366.6666666666667], [20000, 1400]]);
  const one = averageCost(rows, 20000);
  assert.equal(one.packs.length, 1);
  assert.equal(one.packs[0].average, 1400);
  assert.equal(one.purchases, 3);
});

test("several sizes on one price cannot be split, so that delivery is left out of packs", () => {
  const s = averageCost([{ paid: 900, quantity: 7000, entered: [{ quantity: 1, factor: 5000 }, { quantity: 1, factor: 2000 }], date: "2026-10-01" }]);
  assert.equal(s.packs.length, 0);
  assert.equal(s.leftOutOfPacks, 1);
});

test("nothing bought gives no figure", () => {
  const s = averageCost([]);
  assert.equal(s.purchases, 0);
  assert.equal(s.perUnit, null);
  assert.equal(s.from, null);
});
