#!/usr/bin/env node
/**
 * Dry run of a converted bills file through the REAL importer checks (src/lib/bills/import.ts parseBillImport), offline.
 *
 *   node scripts/bills-import-dryrun.mjs <converted.csv>
 *
 * Writes nothing anywhere. It builds the shelter's catalogue the way Bills -> Settings will hold it AFTER the four new kinds are
 * added (the names below), plus a place for every place name the file uses and an account for every account name it uses, and
 * runs every row through the same checker the upload page runs. So what it prints is what the preview will say once those names
 * exist; before they do, the preview refuses the rows that name them (unknown place / account / kind).
 * When the converter's <converted.csv>.lines.csv and .vat.csv sit beside it, it also builds every bill's save_bill() lines the way
 * load-bills.mjs will, and counts the split (#blimp t27): the reading to compare a load against.
 * Prints counts and reasons only: no supplier, amount or description.
 */
import { readFileSync, existsSync } from "node:fs";
(await import("node:module")).register("./test-support/resolve-hooks.mjs", import.meta.url);
const { parseBillImport } = await import("../src/lib/bills/import.ts");
const { parseCsv, decodeUtf8Csv } = await import("../src/lib/csv-read.ts");
const { readSidecar, readLinesSidecar, billEntries } = await import("./lib/bills-load.mjs");

const file = process.argv[2];
if (!file) throw new Error("usage: node scripts/bills-import-dryrun.mjs <converted.csv>");
const bytes = readFileSync(file);
const rows = parseCsv(decodeUtf8Csv(bytes).text).rows;
const h = rows[0];
const names = (c) => [...new Set(rows.slice(1).map((r) => r[h.indexOf(c)]).filter(Boolean))];

const BEHAVIOUR = { vet_appointment: "visit", food: "delivery", medicine: "delivery", maintenance: "job", utilities: "utility" };
const kind = (key, label, parentId = null) => ({ id: key, key, label, parentId, behaviour: BEHAVIOUR[parentId ?? key] ?? "general", sort: 0, archived: false });
const kinds = [
  kind("vet_appointment", "Vet appointment"), kind("food", "Food"), kind("medicine", "Medicine"), kind("maintenance", "Maintenance"),
  kind("materials", "Materials and equipment"), kind("cleaning_products", "Cleaning products"), kind("utilities", "Utilities"),
  ...["Water", "Electricity", "Internet", "Phone", "Gas", "Waste"].map((l) => kind(l.toLowerCase(), l, "utilities")),
  // the four the shelter must add, each "on its own": no key the code knows, so the plain form and a general bill
  kind("vehicle_costs", "Vehicle costs"), kind("fuel", "Fuel", "vehicle_costs"), kind("vehicle_repairs", "Vehicle Repairs", "vehicle_costs"), kind("vehicle_fees", "Vehicle Fees", "vehicle_costs"), kind("police_protection", "Police Protection"), kind("other", "Other"), kind("discount", "Discount"), kind("deposit", "Deposit"),
];
const sidecar = existsSync(file + ".lines.csv") ? readLinesSidecar(readFileSync(file + ".lines.csv", "utf8"), rows.length - 1) : new Map();
const cat = {
  settlesDeposit: (line) => !!sidecar.get(line)?.some((l) => l.depositBill),
  kinds,
  places: names("place").map((n) => ({ id: "p:" + n, name: n })),
  accounts: names("account").map((n) => ({ id: "a:" + n, label: n, premisesId: null })),
  photos: [],
  mayFile: () => true,
  keepsUnallocatedKind: true,
};
const r = parseBillImport(bytes, cat);
if (!r.ok) throw new Error("FILE REFUSED: " + JSON.stringify(r.fault));
const by = {};
for (const x of r.rejects) by[x.code] = (by[x.code] ?? 0) + 1;
const kinds2 = {};
for (const g of r.good) kinds2[g.route + ": " + g.kindLabel] = (kinds2[g.route + ": " + g.kindLabel] ?? 0) + 1;
const dates = {};
for (const g of r.good) dates[g.dateColumns.date_precision] = (dates[g.dateColumns.date_precision] ?? 0) + 1;
console.log(`rows ${r.total}: accepted ${r.good.length}, rejected ${r.rejects.length}`);
console.log("accepted by destination and kind:", JSON.stringify(kinds2, null, 1));
console.log("accepted by date precision:", JSON.stringify(dates));
const u = r.good.filter((g) => g.route === "utility");
console.log(`left unallocated, keeping their kind: ${r.good.filter((g) => g.remainder).length}`);
console.log(`utility ${u.length}: both faces ${u.filter((g) => g.reading?.opening != null && g.reading?.closing != null).length}, units only ${u.filter((g) => g.reading && g.reading.closing == null).length}, closing only ${u.filter((g) => g.reading && g.reading.closing != null && g.reading.opening == null).length}, none ${u.filter((g) => !g.reading).length}`);
console.log("rejects by reason:", JSON.stringify(by));
console.log(`file ${bytes.length} bytes (cap 512000), ${r.total} rows (cap 2000)`);
console.log(`places the file names: ${cat.places.length}; accounts: ${cat.accounts.length}`);
if (existsSync(file + ".lines.csv")) {
  const body = rows.length - 1;
  const lines = readLinesSidecar(readFileSync(file + ".lines.csv", "utf8"), body);
  const vat = existsSync(file + ".vat.csv") ? readSidecar(readFileSync(file + ".vat.csv", "utf8"), "vat_amount", body) : new Map();
  const entries = billEntries(r.good, { noName: new Map(), vat, lines, kinds });
  const split = r.good.map((g, i) => [g, entries[i]]).filter(([g]) => lines.has(g.line));
  const written = split.filter(([g]) => !g.remainder);
  const itemLines = (e) => e.p_lines.filter((l) => !l.is_unallocated);
  const hist = {};
  for (const [, e] of written) {
    const k = itemLines(e).length >= 6 ? "6+" : String(itemLines(e).length);
    hist[k] = (hist[k] ?? 0) + 1;
  }
  console.log(`split lines: ${written.length} bills get lines (${written.reduce((n, [, e]) => n + itemLines(e).length, 0)} lines, ${written.reduce((n, [, e]) => n + itemLines(e).filter((l) => l.amount != null).length, 0)} with an amount)`);
  console.log("lines per bill:", JSON.stringify(hist));
  console.log(`  bills whose lines fall short of the total, so save_bill() adds the Unallocated line: ${written.filter(([g, e]) => Math.round(itemLines(e).reduce((n, l) => n + (l.amount ?? 0), 0) * 100) < Math.round(g.amount * 100)).length}`);
  console.log(`  of those, the VAT the receipt states spread over the lines: ${written.filter(([, e]) => e.p_lines.some((l) => l.vat_amount != null)).length}`);
  console.log(`  split in the file but kept as ONE line, because the row is a remainder (a vet line naming no animal): ${split.length - written.length}`);
  console.log(`  utility bills with lines: ${written.filter(([g]) => g.route === "utility").length}`);
}
