import { test } from "node:test";
import assert from "node:assert/strict";
import { convert, convertDate, convertAmount, utilityKind, utilityMonth, propertyOf } from "./bills-import-convert.mjs";

// Every value below is invented. The real file is financial data and stays in .local/.
const HEAD = ["Date", "Date (Thai BE)", "Category", "Description", "Location", "Amount (THB)"];

test("dates: a real day becomes ISO, imprecise ones pass as the importer reads them, a bad day is flagged", () => {
  assert.equal(convertDate("09/08/2024").text, "2024-08-09");
  assert.equal(convertDate("08/2024").text, "08/2024");
  assert.equal(convertDate("2024").text, "2024");
  assert.equal(convertDate("not legible").text, "not legible");
  assert.equal(convertDate("24/11").how, "nodayyear");
  assert.equal(convertDate("31/04/2025").how, "badday");
  assert.equal(convertDate("").text, "unreadable");
});

test("amounts lose their thousands commas and nothing else is let through", () => {
  assert.equal(convertAmount("1,040.00"), "1040.00");
  assert.equal(convertAmount("12.5"), "12.5");
  assert.equal(convertAmount("TOTAL"), null);
  assert.equal(convertAmount("1.234"), null);
});

test("a utility bill is typed from its description, then from its supplier", () => {
  assert.equal(utilityKind("Electricity bill", ""), "Electricity");
  assert.equal(utilityKind("Water - meter 1 to 2", ""), "Water");
  assert.equal(utilityKind("reconnection fee", "Provincial Electricity Authority, X"), "Electricity");
  assert.equal(utilityKind("something", "Village Waterworks"), "Water");
  assert.equal(utilityKind("something", "A shop"), null);
});

test("the month covered is read from the words, Buddhist era included", () => {
  assert.deepEqual(utilityMonth("Electricity (Jul 2024), 82 units"), { month: "2024-07", source: "written" });
  assert.deepEqual(utilityMonth("Electricity 09/2567, 113 units"), { month: "2024-09", source: "written" });
  assert.deepEqual(utilityMonth("water: meter 1 on 30 ก.ย. 67, previous"), { month: "2024-09", source: "written" });
  assert.deepEqual(utilityMonth("electricity March 2568"), { month: "2025-03", source: "written" });
  assert.deepEqual(utilityMonth("Water - meter 3858 read 31/08/67, 3850 read 30/07/67"), { month: "2024-08", source: "read-date" });
  assert.equal(utilityMonth("water 15 units"), null);
});

test("two properties on one street stay two", () => {
  assert.notEqual(propertyOf("125/9 Moo 12, Pa Daet"), propertyOf("125/30 Moo 12, Pa Daet"));
  assert.equal(propertyOf("PEA office, nowhere in particular"), null);
});

test("convert: TOTAL dropped, kinds mapped, utility needs a month, supplier text kept in the note until named", () => {
  const rows = [
    HEAD,
    ["03/02/2026", "03/02/2569", "Food supplies", "Rice", "Some Shop, Town", "1,200.00"],
    ["09/08/2024", "", "Bills", "Electricity (Jul 2024)", "125/9 Moo 12, Pa Daet", "300.00"],
    ["", "", "TOTAL", "", "", "1,500.00"],
  ];
  const r = convert(rows);
  assert.equal(r.stat.emitted, 2);
  assert.equal(r.stat.dropped, 1);
  assert.deepEqual(r.out[1], ["general", "Food", "", "", "1200.00", "2026-02-03", "", "", "Rice · Supplier: Some Shop, Town"]);
  assert.deepEqual(r.out[2], ["utility", "Electricity", "125/9 Moo 12, Pa Daet", "", "300.00", "2024-08-09", "2024-07", "", "Electricity (Jul 2024)"]);
  const named = convert(rows, { suppliers: new Map([["Some Shop, Town", "Some Shop"]]) });
  assert.deepEqual(named.out[1].slice(3, 4).concat(named.out[1][8]), ["Some Shop", "Rice"]);
});
