import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { convert, convertDate, convertAmount, utilityKind, utilityMonth, propertyOf, readPlaces, patternOf, NO_PLACES_FILE, readSupplierMap, composeAccount, reviewSheets, tallyLines, classifyLocation, vehicleKind } from "./bills-import-convert.mjs";
import { branchLabel } from "../src/lib/suppliers/locations.ts";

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

// Made-up places: the real patterns live in the private --places file (#blimp t37), never in this public repository.
const PROPS = [[/7\/10/, "7/10 Example Road"], [/7\/1\b/, "7/1 Example Road, Sometown"], [/farm/i, "The Farm"]];

test("two properties on one street stay two", () => {
  assert.notEqual(propertyOf("7/1 Example Road", PROPS), propertyOf("7/10 Example Road", PROPS));
  assert.equal(propertyOf("PEA office, nowhere in particular", PROPS), null);
  assert.equal(propertyOf("7/1 Example Road"), null); // no list, no match
});

test("the places file: read by header name, /source/flags patterns, first match wins, place name optional", () => {
  const dir = mkdtempSync(join(tmpdir(), "places-"));
  const f = join(dir, "places.csv");
  writeFileSync(f, 'place name to use,address-derived property,pattern\n,"7/10 Example Road","/7\\/10/"\nFarm house,The Farm,/farm/i\n');
  const { properties, places } = readPlaces(f);
  assert.equal(propertyOf("THE FARM GATE", properties), "The Farm");
  assert.equal(propertyOf("7/10 Example Road", properties), "7/10 Example Road");
  assert.deepEqual([...places], [["The Farm", "Farm house"]]);
  assert.deepEqual(readPlaces(undefined), { properties: [], places: new Map() });
  const old = join(dir, "old.csv");
  writeFileSync(old, "address-derived property,bills,place name to use\nThe Farm,3,\n");
  assert.throws(() => readPlaces(old), /no "pattern" column/);
  assert.equal(patternOf("abc").flags, "");
  assert.equal(patternOf("/abc/i").flags, "i");
});

test("a utility bill with no places file is refused with the reason, never silently unplaced", () => {
  const rows = [HEAD, ["09/08/2024", "", "Bills", "Electricity (Jul 2024)", "7/1 Example Road", "300.00"]];
  assert.throws(() => convert(rows), (e) => e.message === NO_PLACES_FILE);
  assert.equal(convert(rows, { only: "general" }).stat.emitted, 0); // a general-only run needs no places file
});

test("convert: TOTAL dropped, kinds mapped, utility needs a month, supplier text kept in the note until named", () => {
  const rows = [
    HEAD,
    ["03/02/2026", "03/02/2569", "Food supplies", "Rice", "Some Shop, Town", "1,200.00"],
    ["09/08/2024", "", "Bills", "Electricity (Jul 2024)", "7/1 Example Road, Sometown", "300.00"],
    ["", "", "TOTAL", "", "", "1,500.00"],
  ];
  const r = convert(rows, { properties: PROPS });
  assert.equal(r.stat.emitted, 2);
  assert.equal(r.stat.dropped, 1);
  assert.deepEqual(r.out[1], ["general", "Food", "", "", "1200.00", "2026-02-03", "", "", "Rice · Supplier: Some Shop, Town", ""]);
  assert.deepEqual(r.out[2], ["utility", "Electricity", "7/1 Example Road, Sometown", "", "300.00", "2024-08-09", "2024-07", "", "Electricity (Jul 2024)", ""]);
  const named = convert(rows, { properties: PROPS, suppliers: new Map([["Some Shop, Town", { name: "Some Shop", location: "" }]]) });
  assert.deepEqual(named.out[1].slice(3, 4).concat(named.out[1][8]), ["Some Shop", "Rice"]);
});

const rowsFor = (...locs) => [HEAD, ...locs.map((l) => ["03/02/2026", "", "Food supplies", "Rice", l, "100.00"])];
const mapOf = (...e) => new Map(e.map(([t, name, location]) => [t, { name, location }]));
const acct = (r, i) => r.out[i + 1][3];

test("two-column map: both filled composes the importer's own label; supplier only is the name; neither stays in the note", () => {
  const rows = rowsFor("Petmart 5", "Petmart 2", "Solo shop", "Nobody");
  const r = convert(rows, { suppliers: mapOf(["Petmart 5", "Petmart", "Ratchaphruek"], ["Petmart 2", "Petmart", "San Phak Wan"], ["Solo shop", "Solo", ""]) });
  assert.equal(acct(r, 0), branchLabel("Petmart", "Ratchaphruek", null));
  assert.equal(acct(r, 0), "Petmart, Ratchaphruek");
  assert.equal(acct(r, 2), "Solo");
  assert.equal(acct(r, 3), "");
  assert.equal(r.out[4][8], "Rice · Supplier: Nobody");
  assert.equal(r.stat.noSupplierName, 1);
});

test("one shop with two locations makes two distinct accounts; two spellings of one branch make one", () => {
  const r = convert(rowsFor("P branch 5", "P branch 2", "P 00005 spelt differently"), {
    suppliers: mapOf(["P branch 5", "Petmart", "Ratchaphruek"], ["P branch 2", "Petmart", "San Phak Wan"], ["P 00005 spelt differently", "Petmart", "Ratchaphruek"]),
  });
  assert.notEqual(acct(r, 0), acct(r, 1));
  assert.equal(acct(r, 0), acct(r, 2));
  const review = reviewSheets(r.billsOf);
  assert.equal(review.suppliers.length, 1);
  assert.deepEqual(review.suppliers[0], { name: "Petmart", bills: 3, spellings: 3, locations: 2, respelt: true, offSpelling: 1 });
  assert.equal(review.locations.length, 2);
  const ratch = review.locations.find((l) => l.location === "Ratchaphruek");
  assert.equal(ratch.account, "Petmart, Ratchaphruek");
  assert.equal(ratch.bills, 2);
  assert.deepEqual(ratch.writtenAs, ["P 00005 spelt differently", "P branch 5"]);
});

test("review sheets sort by bills, biggest first", () => {
  const r = convert(rowsFor("a", "b", "b", "b", "c", "c"), { suppliers: mapOf(["a", "A", ""], ["b", "B", ""], ["c", "C", ""]) });
  assert.deepEqual(reviewSheets(r.billsOf).suppliers.map((s) => s.name), ["B", "C", "A"]);
});

test("the map is read by header name, so column order and extra columns do not matter; a missing column is refused", () => {
  const dir = mkdtempSync(join(tmpdir(), "bsm-"));
  const good = join(dir, "good.csv");
  writeFileSync(good, "supplier location,notes,location,bills,supplier name\r\nRatchaphruek,x,\"P, 5\",3,Petmart\r\n,,blank one,1,\r\n");
  const m = readSupplierMap(good);
  assert.deepEqual([...m], [["P, 5", { name: "Petmart", location: "Ratchaphruek" }]]);
  const old = join(dir, "old.csv");
  writeFileSync(old, "location,bills,account name to use\r\nx,1,Y\r\n");
  assert.throws(() => readSupplierMap(old), /supplier name/);
  assert.equal(composeAccount({ name: "S", location: "" }), "S");
});

test("tally: counts come from the data, in two groups", () => {
  const r = convert(rowsFor("Chiang Mai", "Hang Dong, Chiang Mai", "12/3 Moo 5, Ban Kat", "Shop (name faded), Chiang Mai", "Real shop"));
  assert.equal(classifyLocation("Chiang Mai"), "place");
  assert.equal(classifyLocation("12/3 Moo 5, Ban Kat"), "address");
  assert.equal(classifyLocation("Petmart (branch name faded)"), "shop");
  const text = tallyLines(r.stat, reviewSheets(r.billsOf), r.supplierCount, r.rec).join("\n");
  assert.match(text, /holds a place, not a shop: 2 bills/);
  assert.match(text, /holds an address, not a shop: 1 bills/);
  assert.match(text, /unreadable on the photograph: 1 bills/);
  assert.match(text, /not counted until the supplier map is filled/);
});

test("--only: absent writes both, general and utility each write only their own, a bad value is refused", () => {
  const rows = [
    HEAD,
    ["03/02/2026", "", "Food supplies", "Rice", "Some Shop", "100.00"],
    ["03/02/2026", "", "Fuel", "Diesel", "Some Shop", "200.00"],
    ["09/08/2024", "", "Bills", "Electricity (Jul 2024)", "7/1 Example Road, Sometown", "300.00"],
    ["", "", "TOTAL", "", "", "600.00"],
  ];
  const both = convert(rows, { properties: PROPS });
  assert.deepEqual([both.stat.general, both.stat.utility, both.stat.heldBack], [2, 1, 0]);
  const gen = convert(rows, { only: "general" });
  assert.deepEqual([gen.stat.general, gen.stat.utility, gen.stat.heldBack, gen.out.length - 1], [2, 0, 1, 2]);
  assert.ok(gen.out.slice(1).every((r) => r[0] === "general"));
  assert.equal(gen.placeCount.size, 0);
  const util = convert(rows, { properties: PROPS, only: "utility" });
  assert.deepEqual([util.stat.general, util.stat.utility, util.stat.heldBack, util.out.length - 1], [0, 1, 2, 1]);
  assert.equal(util.out[1][0], "utility");
  assert.equal(util.supplierCount.size, 0);
  assert.equal(gen.stat.dropped, 1); // TOTAL is still dropped, not "held back"
  assert.throws(() => convert(rows, { only: "both" }), /general or utility/);
});

test("dispositions: named / untagged / flagged no-name, and a supplier is never flagged", () => {
  const rows = [...rowsFor("Named shop", "Unmapped", "Faded one"), ["03/02/2026", "", "Food supplies", "Rice", "", "100.00"]];
  const map = new Map([["Named shop", { name: "Named", location: "" }], ["Faded one", { noName: true }]]);
  const r = convert(rows, { suppliers: map });
  assert.deepEqual(r.noNameFlags, [false, false, true, false]);
  assert.deepEqual([r.stat.named, r.stat.noName, r.stat.untagged], [1, 1, 2]);
  assert.equal(acct(r, 2), "");
  r.out.slice(1).forEach((row, i) => assert.ok(!(row[3] && r.noNameFlags[i]), "supplier + flag must be impossible"));
});

test("the marker: blank means not looked at; the marker flags; marker with a location is refused", () => {
  const dir = mkdtempSync(join(tmpdir(), "bills-"));
  const head = "location,bills,supplier name,supplier location\n";
  const ok = join(dir, "ok.csv");
  writeFileSync(ok, head + "Blank one,1,,\nFaded,1,(No Name On Receipt),\nReal,1,Real Shop,\n");
  const m = readSupplierMap(ok);
  assert.equal(m.has("Blank one"), false);
  assert.deepEqual(m.get("Faded"), { noName: true });
  assert.deepEqual(m.get("Real"), { name: "Real Shop", location: "" });
  const bad = join(dir, "bad.csv");
  writeFileSync(bad, head + "Faded,1,(no name on receipt),Somewhere\n");
  assert.throws(() => readSupplierMap(bad), /also has a supplier location/);
});

// ---- VAT stated on the receipt, and branch codes (bills-converter-correctness) -------------------------------------------------
import { statedVat } from "./bills-import-convert.mjs";

test("statedVat reads the figure after the word VAT, skips the rate, and states none when there is no amount", () => {
  assert.equal(statedVat("Dog food 12 bags + VAT 7% 74.77 = 1,144.00"), "74.77");
  assert.equal(statedVat("Fees 700.00 + VAT 49.00"), "49.00");
  assert.equal(statedVat("Goods 1,000.00 incl. VAT 1,234.56"), "1234.56");
  assert.equal(statedVat("Meter fee 200 + VAT,"), null);
  assert.equal(statedVat("rice + VAT 7 = 1000.00"), null); // a rate with no amount of VAT
  assert.equal(statedVat("includes VAT; paid by QR"), null);
  assert.equal(statedVat("no tax words here"), null);
});

test("convert: the VAT a receipt states travels beside the file, the gross stays the amount, and 7/107 is only a check", () => {
  const rows = [HEAD,
    ["09/08/2024", "", "Food supplies", "Rice + VAT 7% 74.84 = 1144.00", "", "1144.00"], // agrees with 7/107
    ["10/08/2024", "", "Food supplies", "Basket + VAT 3.00", "", "500.00"], // part-exempt: differs, written as stated
    ["11/08/2024", "", "Food supplies", "Absurd + VAT 900.00", "", "100.00"], // more VAT than the bill: left out
    ["12/08/2024", "", "Food supplies", "Plain", "", "10.00"]];
  const r = convert(rows);
  assert.deepEqual(r.vats, ["74.84", "3.00", "", ""]);
  assert.equal(r.out[1][4], "1144.00"); // amount unchanged
  assert.deepEqual({ ...r.stat.vat }, { stated: 2, agrees: 1, differs: 1, impossible: 1 });
});

test("two branches of one shop with different codes stay two accounts, one branch spelt two ways stays one", () => {
  const dir = mkdtempSync(join(tmpdir(), "bills-"));
  const f = join(dir, "map.csv");
  writeFileSync(f, ["location,bills,supplier name,supplier location,branch code,suburb",
    "Shop north 00005,2,Acme,North,00005,Hang Dong", "Acme north branch,1,Acme,North,00005,Hang Dong", "Shop south 00002,1,Acme,South,00002,Hang Dong", "Old map row,1,Acme,Plain,,"].join("\n"));
  const map = readSupplierMap(f);
  assert.equal(composeAccount(map.get("Shop north 00005")), composeAccount(map.get("Acme north branch")));
  assert.notEqual(composeAccount(map.get("Shop north 00005")), composeAccount(map.get("Shop south 00002")));
  assert.equal(composeAccount(map.get("Shop north 00005")), branchLabel("Acme", "North", "00005", "Hang Dong"));
  assert.equal(composeAccount(map.get("Old map row")), "Acme, Plain"); // a row with no code or suburb reads exactly as before
  const sheets = reviewSheets([...map].map(([text, m]) => ({ text, bills: 1, ...m })));
  assert.equal(sheets.locations.length, 3);
});

import { KIND_FOR_CATEGORY } from "./bills-import-convert.mjs";
test("every kind label the converter writes is one the shelter's Bills -> Settings list holds, spelt exactly (the importer matches by equality)", () => {
  // The list Lutan read off his own production screen on 2026-12-11, plus the three the code seeds in every shelter (0305). His word, not a live read.
  const live = new Set(["Food", "Medicine", "Materials and equipment", "Fuel", "Vehicle costs", "Vehicle Repairs", "Vehicle Fees", "Police Protection", "Other", "Phone", "Gas", "Waste"]);
  for (const [category, label] of Object.entries(KIND_FOR_CATEGORY)) assert.ok(live.has(label), `${category} -> "${label}" is not a kind that exists`);
});

test("a vehicle bill is a repair unless it is a licence, tax or insurance charge", () => {
  assert.equal(vehicleKind("Government annual licence fee 500"), "Vehicle Fees");
  assert.equal(vehicleKind("ค่าธรรมเนียม 500"), "Vehicle Fees");
  assert.equal(vehicleKind("tyre and labour, ภาษีมูลค่าเพิ่ม 7%"), "Vehicle Repairs");
});

test("the supplier map's kind column: a hospital's bill becomes Vet appointment, the animal pharmacy's stays Medicine", () => {
  const dir = mkdtempSync(join(tmpdir(), "bills-kind-"));
  const map = join(dir, "suppliers.csv");
  writeFileSync(map, "location,bills,supplier name,supplier location,kind\r\nSome Animal Hospital,1,Some Animal Hospital,,Vet appointment\r\nLanna animal pharmacy,1,Lanna animal pharmacy,,\r\n");
  const med = (shop) => ["03/02/2026", "", "Meds & medical supplies", "Tablets", shop, "100.00"];
  const r = convert([HEAD, med("Some Animal Hospital"), med("Lanna animal pharmacy"), ["03/02/2026", "", "Food supplies", "Diet", "Some Animal Hospital", "50.00"]], { suppliers: readSupplierMap(map) });
  assert.deepEqual(r.out.slice(1).map((x) => x[1]), ["Vet appointment", "Medicine", "Vet appointment"]);
  assert.equal(r.stat.kindFromSupplier, 2);
});

test("the supplier map's kind column must agree across every spelling of one supplier", () => {
  const dir = mkdtempSync(join(tmpdir(), "bills-kind-"));
  const map = join(dir, "suppliers.csv");
  writeFileSync(map, "location,supplier name,supplier location,kind\r\nHospital A,Some Hospital,,Vet appointment\r\nHosp. A,Some Hospital,,\r\n");
  assert.throws(() => readSupplierMap(map), /different "kind"/);
});

// ---- the description splitter (#blimp t27). Every description here is invented. ----
import { splitDescription, itemAmount, SPLIT_CATEGORIES } from "./lib/bills-split.mjs";
const lines = (d, cat = "Food supplies", total = "1000.00") => splitDescription(d, cat, total)?.lines.map((l) => [l.description, l.amount]) ?? null;

test("split by category: a list of items splits; utility, fuel and police-protection bills never do, commas or not", () => {
  const list = "Kibble 2 @100 = 200; cat litter 150";
  assert.deepEqual(lines(list), [["Kibble 2 @100 = 200", 200], ["cat litter 150", 150]]);
  for (const cat of ["Meds & medical supplies", "Building & hardware", "General supplies", "Vehicle"]) assert.ok(lines(list, cat));
  for (const cat of ["Bills", "Fuel", "Police protection", "Unclassified"]) assert.equal(lines(list, cat), null);
  assert.equal(lines("Electricity (Jan 2025), meter 100 to 150, 50 units", "Bills"), null);
  assert.equal(SPLIT_CATEGORIES.size, 5);
});

test("a line with no money figure gets no amount, never 0", () => {
  assert.deepEqual(lines("rope, nails, glue"), [["rope", null], ["nails", null], ["glue", null]]);
  assert.equal(itemAmount("bandage 10 @5"), null); // a quantity and a price each is not worked out
  assert.equal(itemAmount("bandage 1 @5"), 5); // one of a thing is its price
  assert.equal(itemAmount("Receipt No. 123456"), null);
  assert.equal(itemAmount("pills x 7.00"), null);
  assert.equal(itemAmount("vet fee 1,200.50"), 1200.5);
  assert.equal(itemAmount("drip 20 bags @62 = 1,240"), 1240);
});

test("a discount off the whole is a minus Discount line, and the items keep their figures", () => {
  const amounts = (text, total) => splitDescription(text, "Food supplies", total)?.lines.map((l) => [l.kind ?? "", l.amount]);
  assert.deepEqual(amounts("Kibble 2 @100 = 200; treats 1 @50 = 50; less member 25", "225.00"), [["", 200], ["", 50], ["Discount", -25]]);
  assert.deepEqual(amounts("Kibble 2 @100 = 200; treats 1 @50 = 50; gross 250 less promo 4-for-100", "210.00"), [["", 200], ["", 50], ["Discount", -40]]);
  assert.deepEqual(amounts("Litter 2 @99 = 198 less 8", "190.00"), [["", 198], ["Discount", -8]]);
  // The rounding the receipt names may go either way.
  assert.deepEqual(amounts("Kibble 2 @100 = 200; treats 1 @50 = 50; less member 25, rounding +0.50", "225.50")?.at(-1), ["Discount", -24.5]);
  assert.deepEqual(amounts("Kibble 2 @100 = 200; treats 1 @50 = 50; less member 25 and rounding 0.50", "224.50")?.at(-1), ["Discount", -25.5]);
});

test("lines never add up to more than the bill: an overrun the receipt's words do not confirm keeps its lines, unpriced", () => {
  const r = splitDescription("Kibble 2 @100 = 200; treats 1 @50 = 50; less member 10", "Food supplies", "225.00");
  assert.deepEqual(r.lines.map((l) => [l.description, l.amount]), [["Kibble 2 @100 = 200", null], ["treats 1 @50 = 50", null]]);
  assert.equal(r.unpriced, true);
  // Exactly the total, and short of it, both keep their figures (save_bill makes the Unallocated line for the shortfall).
  assert.equal(splitDescription("a 10; b 20", "Food supplies", "30.00").unpriced, false);
  assert.deepEqual(lines("a 10; b 20", "Food supplies", "50.00"), [["a", 10], ["b", 20]].map(([d, n]) => [d + " " + n, n]));
});

test("what is not an item stays out of the lines: totals, discounts, VAT, a label before the list, a date remark", () => {
  assert.deepEqual(lines("Dog Rex: hospital fee 200; lab 300; subtotal 500; VAT 32.71"), [["hospital fee 200", 200], ["lab 300", 300]]);
  assert.deepEqual(lines("Animal feed, cat litter - Brand A 2 @50 = 100, litter 3 @20 = 60"), [["Brand A 2 @50 = 100", 100], ["litter 3 @20 = 60", 60]]);
  assert.deepEqual(lines("soap 20; mop 80. Date: written as illegible, torn, faded"), [["soap 20", 20], ["mop 80", 80]]);
});

test("one receipt with one total is one item, and separators inside a figure, a name or brackets do not split", () => {
  // Two parts, one "=": the 200 is inside the 2,100, so splitting would count it twice.
  assert.equal(lines("hospital 200, lab 1,900 = 2,100"), null);
  assert.deepEqual(lines("No. 1 dog A hospital 200, lab 1,900 = 2,100; No. 2 dog B hospital 200, lab 1,900 = 2,100", "Meds & medical supplies", "4200.00"), [
    ["No. 1 dog A hospital 200, lab 1,900 = 2,100", 2100],
    ["No. 2 dog B hospital 200, lab 1,900 = 2,100", 2100],
  ]);
  assert.equal(lines("cat/dog food 1,240"), null);
  assert.equal(lines("bandage (small, sterile) 40"), null);
  assert.deepEqual(lines("tape 30 + gauze 45"), [["tape 30", 30], ["gauze 45", 45]]);
  assert.deepEqual(lines("syringes 2 x 10.00 = 20.00 + thermometer 1 x 45.00, paid by card"), [["syringes 2 x 10.00 = 20.00", 20], ["thermometer 1 x 45.00", 45]]);
});

test("convert: the lines ride beside the file and the note keeps the whole description", () => {
  const desc = "Kibble 2 @100 = 200; cat litter 150";
  const r = convert([HEAD, ["03/02/2026", "", "Food supplies", desc, "", "400.00"], ["03/02/2026", "", "Fuel", "Diesel, full tank", "", "500.00"]]);
  assert.equal(r.out[1][8], desc);
  assert.deepEqual(r.billLines[0], [{ description: "Kibble 2 @100 = 200", amount: 200 }, { description: "cat litter 150", amount: 150 }]);
  assert.deepEqual(r.billLines[1], []);
  assert.deepEqual([r.stat.split.bills, r.stat.split.lines, r.stat.split.priced, r.stat.split.utility], [1, 2, 2, 0]);
});

// ---- the undated by-hand path and the reconciliation (#blimp t20, t31) ----------------------------------------------------------
import { readDates, filledDate, reconciliationLines, DISPOSITIONS, CANNOT_BE_DATED, UNDATED_HEADER } from "./bills-import-convert.mjs";

/** One general row per date text, all invented. Line numbers in the file are 2, 3, 4, ... */
const dated = (...ds) => [HEAD, ...ds.map((d, i) => [d, "", "Food supplies", `Rice ${i}`, "Some shop", "100.00"])];
const undatedSheet = (rows) => {
  const dir = mkdtempSync(join(tmpdir(), "bills-dates-"));
  const f = join(dir, "u.csv");
  writeFileSync(f, ["line,date as written,date to use", ...rows.map((r) => r.join(","))].join("\n") + "\n");
  return f;
};

test("undated: each of the five shapes goes to the sheet, a full day does not, and nothing is invented on the way out", () => {
  const r = convert(dated("09/08/2024", "not legible", "08/2024", "2024", "", "24/11"));
  assert.deepEqual(r.undated.map((u) => [u[0], u[2]]), [["3", "not legible"], ["4", "month only"], ["5", "year only"], ["6", "blank"], ["7", "day and month, no year"]]);
  assert.deepEqual(r.undated[0].slice(0, 2), ["3", "not legible"]);
  assert.equal(r.undated[0].length, UNDATED_HEADER.length);
  assert.ok(r.undated.every((u) => u[8] === ""), "date to use starts blank");
  // The import file keeps each at the precision written: the month stays a month (no invented 1st), unreadable stays unreadable.
  assert.deepEqual(r.out.slice(1).map((o) => o[5]), ["2024-08-09", "not legible", "08/2024", "2024", "unreadable", "24/11"]);
  assert.equal(r.rec.undated.open.bills, 5);
  assert.deepEqual(r.rec.undatedShape, { none: 1, month: 1, year: 1, blank: 1, nodayyear: 1 });
});

test("undated: a filled sheet dates each shape, the marker keeps what was written, and the fill is carried into the next sheet", () => {
  const rows = dated("not legible", "08/2024", "2024", "", "24/11", "not legible");
  const f = undatedSheet([["2", "not legible", "03/02/2025"], ["3", "08/2024", "17/08/2024"], ["4", "2024", "11/2024"], ["5", "", "2025-01-09"], ["6", "24/11", "24/11/2024"], ["7", "not legible", CANNOT_BE_DATED]]);
  const r = convert(rows, { dates: readDates(f) });
  assert.deepEqual(r.out.slice(1).map((o) => o[5]), ["2025-02-03", "2024-08-17", "11/2024", "2025-01-09", "2024-11-24", "not legible"]);
  assert.deepEqual(r.undated.map((u) => u[8]), ["03/02/2025", "17/08/2024", "11/2024", "2025-01-09", "24/11/2024", CANNOT_BE_DATED]);
  assert.deepEqual([r.rec.undated.dated.bills, r.rec.undated.cannot.bills, r.rec.undated.open.bills], [5, 1, 0]);
  assert.equal(r.stat.problems["date blank"], undefined, "a dated blank is no longer a problem");
});

test("undated: a utility bill with no month written takes its covers month from the person's date", () => {
  const rows = [HEAD, ["not legible", "", "Bills", "Electricity, 50 units", "Prop A", "300.00"]];
  const props = { properties: [[/Prop A/, "A"]] };
  assert.equal(convert(rows, props).out[1][6], "");
  const f = undatedSheet([["2", "not legible", "05/03/2025"]]);
  assert.equal(convert(rows, { ...props, dates: readDates(f) }).out[1][6], "2025-03");
});

test("undated: a sheet from another file, a widening, a Buddhist year or a non-date is refused, never applied", () => {
  const rows = dated("09/08/2024", "08/2024", "not legible");
  const run = (sheet) => () => convert(rows, { dates: readDates(undatedSheet(sheet)) });
  assert.throws(run([["2", "09/08/2024", "10/08/2024"]]), /has a full date in this file/);
  assert.throws(run([["4", "something else", "01/01/2025"]]), /this file says "not legible"/);
  assert.throws(run([["9", "not legible", "01/01/2025"]]), /not a row this file imports/);
  assert.throws(run([["3", "08/2024", "2024"]]), /says less than/);
  assert.throws(run([["4", "not legible", "03/02/2568"]]), /Buddhist-era year: write it as the Date column does \(2025/);
  assert.throws(run([["4", "not legible", "soon"]]), /is not a day/);
  assert.throws(run([["4", "not legible", "01/01/2031"]]), /outside 2020-2030/);
  assert.throws(() => readDates(undatedSheet([["4", "not legible", "01/01/2025"], ["4", "not legible", "02/01/2025"]])), /appears twice/);
});

test("filledDate: day, month and year in both spellings; nothing else", () => {
  assert.equal(filledDate("3/2/2025").text, "2025-02-03");
  assert.equal(filledDate("2025-02-03").text, "2025-02-03");
  assert.equal(filledDate("2/2025").how, "month");
  assert.equal(filledDate("2025-02").text, "02/2025");
  assert.equal(filledDate("2025").how, "year");
  assert.ok(filledDate("31/02/2025").error);
  assert.ok(filledDate("24/11").error);
  // Both edges of the range, both sides of each edge.
  assert.ok(filledDate("31/12/2019").error);
  assert.equal(filledDate("01/01/2020").how, "day");
  assert.equal(filledDate("31/12/2030").how, "day");
  assert.ok(filledDate("01/01/2031").error);
  assert.ok(filledDate("2019").error);
  assert.equal(filledDate("2030").how, "year");
});

test("the map's disposition column: quarantine and no-name both read as looked at; contradictions are refused", () => {
  assert.deepEqual(DISPOSITIONS, ["quarantine", "no-name-on-the-receipt"]);
  const dir = mkdtempSync(join(tmpdir(), "bills-disp-"));
  const head = "location,bills,supplier name,supplier location,disposition\n";
  const f = join(dir, "m.csv");
  writeFileSync(f, head + "Q one,1,,,quarantine\nN one,1,,,No-Name-On-The-Receipt\nReal,1,Real Shop,,\nBlank,1,,,\n");
  const m = readSupplierMap(f);
  assert.deepEqual(m.get("Q one"), { quarantine: true });
  assert.deepEqual(m.get("N one"), { noName: true });
  assert.equal(m.get("Real").name, "Real Shop");
  assert.equal(m.has("Blank"), false);
  for (const [line, re] of [["X,1,,,lost", /must be blank/], ["X,1,A Shop,,quarantine", /a named row takes no disposition/], ["X,1,,Somewhere,quarantine", /quarantined but also has a supplier location/], ["X,1,,Somewhere,no-name-on-the-receipt", /also has a supplier location/]]) {
    writeFileSync(f, head + line + "\n");
    assert.throws(() => readSupplierMap(f), re);
  }
});

test("reconciliation: every general bill lands in exactly one pile, money in satang, and a row needing a person on both sides counts once", () => {
  const rows = [HEAD,
    ["03/02/2025", "", "Food supplies", "a", "Named", "1,000.10"],
    ["03/02/2025", "", "Food supplies", "b", "Faded", "20.20"],
    ["03/02/2025", "", "Food supplies", "c", "Quarantined", "30.30"],
    ["not legible", "", "Food supplies", "d", "Quarantined", "40.40"],
    ["03/02/2025", "", "Food supplies", "e", "Nobody asked", "50.50"],
    ["2024", "", "Food supplies", "f", "Named", "60.60"],
    ["03/02/2025", "", "Bills", "Electricity (Feb 2025)", "Somewhere unknown", "70.70"],
    ["03/02/2025", "", "Bills", "Water (Feb 2025)", "Prop A", "80.80"],
  ];
  const suppliers = new Map([["Named", { name: "Named", location: "" }], ["Faded", { noName: true }], ["Quarantined", { quarantine: true }]]);
  const r = convert(rows, { suppliers, properties: [[/Prop A/, "A"]] });
  const g = r.rec.general;
  assert.deepEqual([g.named.bills, g.noName.bills, g.quarantined.bills, g.open.bills], [2, 1, 2, 1]);
  assert.deepEqual([g.named.satang, g.quarantined.satang], [106070, 7070]);
  assert.equal(r.rec.file.satang, 135360);
  assert.equal(r.rec.utilityUnplaced.bills, 1);
  assert.deepEqual([r.rec.supplierSide.bills, r.rec.needsPerson.bills, r.rec.bothSides.bills], [4, 5, 1]); // q, q-undated, open, utility; + the named undated
  const text = reconciliationLines(r.rec).join("\n");
  assert.match(text, /the file: 8 bills, 1,353\.60 THB/);
  assert.match(text, /quarantine ceiling \(quarantined \+ still open\): 3 bills \(37\.5% of the file\), 121\.20 THB/);
  assert.match(text, /NEEDING A PERSON, whole file .*: 5 bills/);
  assert.doesNotMatch(text, /Named|Faded|Quarantined|Electricity/, "no supplier or description reaches the report");
});

import { CATEGORIES_WE_TRANSLATE } from "./bills-import-convert.mjs";
test("tally: the undated line counts every shape the reconciliation counts, split by shape, so the two agree (#blimp t21)", () => {
  const dated = (d, cat = "Food supplies") => [d, "", cat, "Rice", "Real shop", "100.00"];
  const rows = [HEAD, dated("03/02/2026"), dated("not legible"), dated("not legible"), dated("02/2026"), dated("2025"), dated("03/02"), dated(""), dated("31/02/2026"), dated("soon")];
  const r = convert(rows);
  const text = tallyLines(r.stat, reviewSheets(r.billsOf), r.supplierCount, r.rec).join("\n");
  assert.match(text, /rows with no full date: 8 of 9/);
  for (const [shape, n] of [["not legible", 2], ["month only", 1], ["year only", 1], ["day and month, no year", 1], ["blank", 1], ["not a real day", 1], ["not a date", 1]]) assert.match(text, new RegExp(`    ${shape}: ${n}\\n`));
  assert.match(reconciliationLines(r.rec).join("\n"), /Rows with no full date: 8 bills/);
});

test("tally: a shop is respelt when one BRANCH is written two ways; two branches written one way each are not; off-spelling bills counted", () => {
  // Shop A, one branch, three bills one way and one another; Shop B, two branches, each one way. All invented.
  const r = convert(rowsFor("Shop A", "Shop A", "Shop A", "Shop-A", "Shop B North", "Shop B South"), {
    suppliers: mapOf(["Shop A", "Shop A", ""], ["Shop-A", "Shop A", ""], ["Shop B North", "Shop B", "North"], ["Shop B South", "Shop B", "South"]),
  });
  const text = tallyLines(r.stat, reviewSheets(r.billsOf), r.supplierCount, r.rec).join("\n");
  assert.match(text, /written more than one way: 1 shops; 1 bills written other than the commonest way, of 4 bills at those shops/);
});

test("tally: the category names our kind list spells differently are counted by name, as ours", () => {
  assert.deepEqual(CATEGORIES_WE_TRANSLATE, ["Vehicle", "Police protection"]);
  const row = (cat) => ["03/02/2026", "", cat, "Oil change", "Real shop", "100.00"];
  const r = convert([HEAD, row("Vehicle"), row("Vehicle"), row("Police protection"), row("Fuel")]);
  const text = tallyLines(r.stat, reviewSheets(r.billsOf), r.supplierCount, r.rec).join("\n");
  assert.match(text, /translated by us: "Vehicle" 2, "Police protection" 1 \(3 bills\)/);
});

test("tally: quarantined and no-name map entries carry no supplier name, so their texts are never counted as one shop respelt", () => {
  const suppliers = mapOf(["Shop A", "Shop A", ""], ["Shop-A", "Shop A", ""]);
  suppliers.set("Chiang Mai", { quarantine: true });
  suppliers.set("Hang Dong", { quarantine: true });
  const r = convert(rowsFor("Shop A", "Shop-A", "Chiang Mai", "Hang Dong", "Hang Dong"), { suppliers });
  const text = tallyLines(r.stat, reviewSheets(r.billsOf), r.supplierCount, r.rec).join("\n");
  assert.match(text, /written more than one way: 1 shops; 1 bills written other than the commonest way, of 2 bills at those shops/);
});

import { readRules, deadMapRows, mapCheckLines, DISPOSITION_LABEL } from "./bills-import-convert.mjs";
const rulesFile = (rules) => {
  const f = join(mkdtempSync(join(tmpdir(), "bills-rules-")), "r.json");
  writeFileSync(f, typeof rules === "string" ? rules : JSON.stringify(rules));
  return f;
};

test("description rules: read from the private file, /source/flags patterns, location optional, anything unreadable refused (#blimp t41)", () => {
  const [a, b] = readRules(rulesFile([{ when: { location: "Market", description: "/rice|grain/i" }, supplier: "Grain Co", bills: 4 }, { when: { description: "fish" }, supplier: "Fish Co" }]));
  assert.deepEqual([a.location, a.supplier, a.listed, a.description.test("RICE sack")], ["Market", "Grain Co", 4, true]);
  assert.deepEqual([b.location, b.listed, b.description.test("dried fish")], [null, null, true]);
  assert.deepEqual(readRules(undefined), []);
  for (const [rules, re] of [["{nope", /not JSON/], [{}, /JSON array/], [[{ when: { description: "x" }, supplier: "S", kind: "Food" }], /"kind"; a rule holds only/], [[{ when: { location: "L" }, supplier: "S" }], /needs a "description"/], [[{ when: { description: "x" } }], /needs a "supplier"/], [[{ when: { description: "x", location: " " }, supplier: "S" }], /when.location/], [[{ when: { description: "/(/" }, supplier: "S" }], /not a pattern/], [[{ when: { description: "x" }, supplier: "(No name on receipt)" }], /belongs in the map/]]) {
    assert.throws(() => readRules(rulesFile(rules)), re);
  }
});

test("description rules: asked before the map, at their location only; the report counts what they named and what the pattern matches anywhere", () => {
  const row = (desc, loc, amt = "100.00", cat = "Food supplies") => ["03/02/2026", "", cat, desc, loc, amt];
  const rows = [HEAD, row("rice 5kg", "Market"), row("Rice again", "Market", "50.50"), row("soap", "Market"), row("rice", "Elsewhere"), row("rice", "Named shop"), row("rice bill", "Market", "10.00", "Bills")];
  const suppliers = new Map([["Market", { quarantine: true }], ["Named shop", { name: "Named shop", location: "" }]]);
  const rules = readRules(rulesFile([{ when: { location: "Market", description: "/rice/i" }, supplier: "Grain Co", bills: 9 }]));
  const r = convert(rows, { suppliers, rules, properties: [[/Market/, "Farm"]] });
  assert.deepEqual(r.out.slice(1).map((o) => o[3]), ["Grain Co", "Grain Co", "", "", "Named shop", ""]);
  assert.match(r.out[3][8], /Supplier: Market/, "an unmatched row at the rule's location keeps its text in the note");
  const g = r.rec.general;
  assert.deepEqual([g.named.bills, g.quarantined.bills, g.open.bills], [3, 1, 1]);
  assert.deepEqual(r.ruleHits[0], { bills: 2, satang: 15050, anywhere: 4, anywhereSatang: 35050, listed: 9 });
  const text = mapCheckLines(r.ruleHits, r.deadRows).join("\n");
  assert.match(text, /rule 1: named 2 general bills, 150\.50 THB, at its location; the rules file says 9/);
  assert.match(text, /matches 4 general bills, 350\.50 THB, at any location/);
  assert.doesNotMatch(text, /Grain|Market|rice/i, "no supplier, location or description reaches the report");
  // Left without a location, the same rule names every match: the scope is the file's to say, not the script's.
  const anywhere = convert(rows, { suppliers, rules: readRules(rulesFile([{ when: { description: "/rice/i" }, supplier: "Grain Co" }])), properties: [[/Market/, "Farm"]] });
  assert.equal(anywhere.ruleHits[0].bills, 4);
  assert.match(mapCheckLines([], []).join("\n"), /description rules: none given/);
});

test("a named map row whose location is on no row of the file is reported with the map's own count; --only does not make a live row look dead", () => {
  const dir = mkdtempSync(join(tmpdir(), "bills-dead-"));
  const f = join(dir, "m.csv");
  writeFileSync(f, "location,bills,supplier name,supplier location,disposition\nShop A,3,Shop A,,\nGone,24,Ghost Shop,,\nQ,2,,,quarantine\nPower Co,1,Power Co,,\n");
  const suppliers = readSupplierMap(f);
  assert.deepEqual([...suppliers.keys()], ["Shop A", "Gone", "Q", "Power Co"], "the listed counts ride beside the map, not in it");
  const rows = [...rowsFor("Shop A"), ["03/02/2026", "", "Bills", "Electricity (Feb 2026)", "Power Co", "10.00"]];
  const r = convert(rows, { suppliers, only: "general" });
  assert.deepEqual(r.deadRows, [{ text: "Gone", listed: 24 }]);
  assert.deepEqual(deadMapRows(new Map([["X", { name: "X" }]]), new Set(["X"])), []);
  const text = mapCheckLines([], r.deadRows).join("\n");
  assert.match(text, /WARNING: named map rows whose location is on no row of this file: 1 \(24 bills by the map's own count\)/);
  assert.doesNotMatch(text, /Gone|Ghost/);
});

test("review sheet: quarantined and no-name entries are labelled by disposition, last, with no account, and every bill is still on the sheet (#blimp t43)", () => {
  const suppliers = mapOf(["Shop A", "Shop A", ""], ["Shop B", "Shop B", "North"]);
  for (const t of ["Q1", "Q2"]) suppliers.set(t, { quarantine: true });
  suppliers.set("N1", { noName: true });
  const r = convert(rowsFor("Shop A", "Shop B", "Q1", "Q1", "Q2", "Q2", "Q2", "N1"), { suppliers });
  const review = reviewSheets(r.billsOf);
  assert.deepEqual(review.suppliers.map((s) => [s.name, s.bills]), [["Shop A", 1], ["Shop B", 1], [DISPOSITION_LABEL.quarantine, 5], [DISPOSITION_LABEL.noName, 1]]);
  assert.equal(review.suppliers.reduce((n, s) => n + s.bills, 0), 8, "the sheet accounts for every general bill the map answered");
  assert.ok(review.suppliers.every((s) => s.name), "no nameless supplier row");
  const q = review.locations.find((l) => l.name === DISPOSITION_LABEL.quarantine);
  assert.deepEqual([q.account, q.writtenAs], ["", ["Q1", "Q2"]]);
  const text = tallyLines(r.stat, review, r.supplierCount, r.rec).join("\n");
  assert.match(text, /written more than one way: 0 shops/, "a disposition label is not a shop respelt");
});

test("mixed totals (#blimp t48): totalled parts are items, the unpriced rest is left to the remainder; a receipt total still keeps one line", () => {
  // The double-count case stays one line.
  assert.equal(lines("hospital 200, lab 1,900 = 2,100", "Meds & medical supplies", "2100.00"), null);
  // Some parts carry "= total", others are bare words: the totalled two are the items.
  assert.deepEqual(lines("rice 5 bags @60 = 300, bleach, soap 2 @20 = 40, a gift", "Food supplies", "500.00"), [["rice 5 bags @60 = 300", 300], ["soap 2 @20 = 40", 40]]);
  // Only one totalled part: not a list, stays one line.
  assert.equal(lines("rice 5 @60 = 300, bleach, a gift", "Food supplies", "500.00"), null);
  // Items that add to more than the bill still lose every amount.
  assert.equal(splitDescription("rice = 300, soap = 400, bleach", "Food supplies", "500.00").unpriced, true);
});

test("convert: the discount line reaches the sidecar rows with its kind", () => {
  const r = convert([HEAD, ["03/02/2026", "", "Food supplies", "Kibble 2 @100 = 200; cat litter 150; less discount 20", "", "330.00"]]);
  assert.deepEqual(r.billLines[0].at(-1), { description: "Discount", amount: -20, kind: "Discount" });
});
