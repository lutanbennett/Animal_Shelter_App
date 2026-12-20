// #regst t2 and t3: the tax's name and rate and the currency, followed through the formatters, the arithmetic and the dictionaries.
import test from "node:test";
import assert from "node:assert/strict";
import en from "./i18n/dictionaries/en.ts";
import th from "./i18n/dictionaries/th.ts";
import { fillShelterNames, proseRegion, THAI_PROSE } from "./i18n/shelter-prose.ts";
import { formatBahtExact, formatBaht, formatUnitCost, currencyDigits } from "./format.ts";
import { vatCheck, lineVat, addVatOffer } from "./bills/vat.ts";
import { FALLBACK_REGION, parseRegion } from "./region.ts";

const names = { displayName: "Lanna Care for Animals", shortName: "Lanna Care" };
const au = proseRegion({ tax: { name: "GST", rate: 10 }, currencyCode: "AUD" });
const text = (d) => JSON.stringify(d, (k, v) => (typeof v === "function" ? (() => { try { return String(v("x", "y")); } catch { return ""; } })() : v));

test("Thai: every sentence reads exactly as the dictionaries had it, and no placeholder is left", () => {
  const e = fillShelterNames(en, names, THAI_PROSE).bills;
  assert.equal(e.page.vat, "VAT on the invoice (baht, blank if none)");
  assert.equal(e.page.vatCheck("7.00"), "7% VAT would be 7.00. Type what the invoice says: it may differ (part-exempt goods).");
  assert.equal(e.entry.total, "Total (baht, VAT included)");
  const t = fillShelterNames(th, names, THAI_PROSE).bills;
  assert.equal(t.page.vat, "ภาษีมูลค่าเพิ่มในใบแจ้งหนี้ (บาท เว้นว่างถ้าไม่มี)");
  assert.equal(t.entry.vatApplies, "มี VAT");
  assert.equal(t.page.vatCheck("7.00").startsWith("VAT 7% จะเป็น 7.00"), true);
  for (const d of [en, th]) assert.doesNotMatch(text(fillShelterNames(d, names, THAI_PROSE)), /\{(tax|taxTh|taxRate|money|moneyTh)\}/);
});

test("Australia with GST at 10: the word and the rate follow, in both languages", () => {
  const e = fillShelterNames(en, names, au).bills;
  assert.equal(e.page.vat, "GST on the invoice (AUD, blank if none)");
  assert.equal(e.page.vatCheck("9.09"), "10% GST would be 9.09. Type what the invoice says: it may differ (part-exempt goods).");
  const t = fillShelterNames(th, names, au).bills;
  assert.equal(t.page.vat, "GSTในใบแจ้งหนี้ (AUD เว้นว่างถ้าไม่มี)");
  assert.equal(t.entry.lineVat, "GST (AUD)");
});

test("the rate drives the arithmetic: 10 gives 10/110, 0 gives nothing, 7 is unchanged", () => {
  assert.equal(vatCheck("110", 10), 10);
  assert.equal(vatCheck("107"), 7);
  assert.equal(vatCheck("100", 0), 0);
  assert.equal(lineVat(110, true, null, 10), 10);
  assert.equal(lineVat(107, true, null), 7);
  assert.deepEqual(addVatOffer([{ amount: 100, applies: true }], 110, 10, 10), [110]);
});

test("a tax at zero is a name with the rate 0; no tax is no name", () => {
  const zero = parseRegion({ country_code: "NZ", tax_name: "GST", tax_rate: "0", currency_code: "NZD", time_zone: "Pacific/Auckland" });
  assert.deepEqual(zero.tax, { name: "GST", rate: 0 });
  assert.equal(proseRegion(zero).taxRate, 0);
  assert.equal(fillShelterNames(en, names, proseRegion(zero)).bills.page.vatCheck("1"), "0% GST would be 1. Type what the invoice says: it may differ (part-exempt goods).");
  const none = parseRegion({ country_code: "AE", tax_name: null, tax_rate: null, currency_code: "AED", time_zone: "Asia/Dubai" });
  assert.equal(none.tax, null);
  assert.equal(FALLBACK_REGION.tax.name, "VAT");
});

test("money: baht is as it was; another currency follows; an unknown code never throws; yen has no decimals", () => {
  assert.equal(formatBahtExact(4300.5, "en"), "฿4,300.50");
  assert.equal(formatBaht(1200, "en"), "฿1,200");
  assert.equal(formatUnitCost(0.0567, "en"), "฿0.0567");
  assert.equal(formatBahtExact(1234.5, "en", "AUD"), "$1,234.50");
  assert.equal(formatBahtExact(1200, "en", "AUD"), "$1,200");
  assert.equal(formatBahtExact(1234.5, "en", "JPY"), "¥1,235");
  assert.equal(currencyDigits("JPY"), 0);
  assert.equal(formatBahtExact(1234.5, "en", "QQQ").replace(/\u00a0/g, " "), "QQQ 1,234.50");
  assert.equal(formatBahtExact(5, "en", "q!"), "q! 5");
  assert.equal(formatBahtExact(1234.5, "th", "THB"), "฿1,234.50");
});
