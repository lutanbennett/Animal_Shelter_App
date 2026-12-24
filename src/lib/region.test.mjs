import test from "node:test";
import assert from "node:assert/strict";
import { parseRegion, readShelterRegion, FALLBACK_REGION } from "./region.ts";

test("a Thai shelter reads Thailand, VAT 7, baht, Bangkok", () => {
  const r = parseRegion([{ country_code: "TH", tax_name: "VAT", tax_rate: "7.00", currency_code: "THB", time_zone: "Asia/Bangkok", is_fallback: false }]);
  assert.deepEqual(r, { countryCode: "TH", tax: { name: "VAT", rate: 7 }, currencyCode: "THB", timeZone: "Asia/Bangkok", isFallback: false });
});
test("no tax is null, and a tax at zero is still a tax", () => {
  const base = { country_code: "AU", currency_code: "AUD", time_zone: "Australia/Sydney" };
  assert.equal(parseRegion([{ ...base, tax_name: null, tax_rate: null }]).tax, null);
  assert.deepEqual(parseRegion([{ ...base, tax_name: "GST", tax_rate: 0 }]).tax, { name: "GST", rate: 0 });
});
test("nothing, or an unusable answer, is the Thai fallback and says so", () => {
  for (const bad of [null, undefined, [], [{}], [{ country_code: "TH" }]]) assert.deepEqual(parseRegion(bad), FALLBACK_REGION);
  assert.equal(FALLBACK_REGION.isFallback, true);
});
test("a failed read is the fallback, not an exception", async () => {
  assert.deepEqual(await readShelterRegion({ rpc: async () => ({ data: null, error: { message: "x" } }) }), FALLBACK_REGION);
});

import { regionFromRows } from "./region.ts";
test("a country's row wins over the shelter's old Thai columns, and a country with no zone keeps the shelter's (#regst t12)", () => {
  const shelter = { country_code: "AU", tax_name: "VAT", tax_rate: "7.00", currency_code: "THB", time_zone: "Asia/Bangkok" };
  const r = regionFromRows(shelter, { tax_name: "GST", tax_rate: "10.00", currency_code: "AUD", time_zone: null });
  assert.equal(r.currencyCode, "AUD");
  assert.deepEqual(r.tax, { name: "GST", rate: 10 });
  assert.equal(r.timeZone, "Asia/Bangkok");
  assert.equal(regionFromRows(shelter, null).currencyCode, "THB");
});
