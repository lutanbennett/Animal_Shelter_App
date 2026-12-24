// #thpol t1: one calendar per Thai page, and a space between a Latin tax name and the Thai word after it.
import test from "node:test";
import assert from "node:assert/strict";
import th from "./i18n/dictionaries/th.ts";
import { fillShelterNames, proseRegion } from "./i18n/shelter-prose.ts";
import { formatYear, formatDate } from "./format.ts";

const names = { displayName: "Test Shelter Full", shortName: "Test Shelter" };

test("a bare year uses the same era as formatDate in each language", () => {
  assert.equal(formatYear(2026, "en"), 2026);
  assert.equal(formatYear(2026, "th"), 2569);
  assert.ok(formatDate("2026-12-20", "th").endsWith("2569"));
});

test("Thai GST label has a space before the Thai words; VAT keeps its own Thai word", () => {
  const gst = fillShelterNames(th, names, proseRegion({ tax: { name: "GST", rate: 10 }, currencyCode: "AUD" }));
  assert.match(gst.bills.page.vat, /^GST ในใบแจ้งหนี้/);
  const vat = fillShelterNames(th, names, proseRegion({ tax: { name: "VAT", rate: 7 }, currencyCode: "THB" }));
  assert.match(vat.bills.page.vat, /^ภาษีมูลค่าเพิ่มในใบแจ้งหนี้/);
});
