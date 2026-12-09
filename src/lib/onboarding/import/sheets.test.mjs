// Setup spreadsheet uploads: each sheet is checked against what the earlier ones loaded, and every refusal says why.
import test from "node:test";
import assert from "node:assert/strict";
import { parseSheet, checkSheet, readDate, templateRows, SHEET_COLUMNS } from "./sheets.ts";
import { toCsv } from "../../csv.ts";

const cat = {
  zones: [{ id: "z1", name: "Dog Yard", protected: false }, { id: "zl", name: "Lifecycle", protected: true }],
  enclosures: [
    { id: "e1", name: "Kennel 1", zoneId: "z1", zoneName: "Dog Yard", protected: false },
    { id: "ef", name: "Fostered", zoneId: "zl", zoneName: "Lifecycle", protected: true },
  ],
  residents: [{ id: "r1", name: "Mali", intakeDate: "2026-03-14" }],
  contacts: [{ id: "c1", name: "Somchai", type: "Carer" }, { id: "c2", name: "Vet Co", type: "Vendor" }],
  diets: [{ id: "d1", name: "Standard", isStandard: true }],
};
const TODAY = "2026-12-09";
const run = (sheet, rows, c = cat) => checkSheet(sheet, [[...SHEET_COLUMNS[sheet]], ...rows], c, TODAY);
const row = (sheet, v) => SHEET_COLUMNS[sheet].map((c) => v[c] ?? "");
const codes = (r) => r.rejects.map((x) => x.code + ":" + x.column);

test("dates: ISO, day/month/year and a Buddhist year all read; impossible ones do not", () => {
  assert.equal(readDate("2026-03-14"), "2026-03-14");
  assert.equal(readDate("14/03/2569"), "2026-03-14");
  assert.equal(readDate("31/02/2026"), null);
  assert.equal(readDate("14 March"), null);
});

test("zones: good rows carry internal=true; a zone that exists or repeats is refused", () => {
  const r = run("zones", [row("zones", { name: "Cat House", name_th: "บ้านแมว" }), row("zones", { name: "Dog Yard" }), row("zones", { name: "Cat House" })]);
  assert.equal(r.good.length, 1);
  assert.equal(r.good[0].payload.internal, true);
  assert.deepEqual(codes(r), ["exists:name", "repeated:name"]);
  assert.deepEqual(r.rejects.map((x) => x.line), [3, 4]);
});

test("enclosures are checked against the zones already loaded, never the protected one", () => {
  const r = run("enclosures", [row("enclosures", { zone: "Dog Yard", name: "Kennel 2", capacity: "4" }), row("enclosures", { zone: "Cat House", name: "A" }), row("enclosures", { zone: "Lifecycle", name: "B" }), row("enclosures", { zone: "Dog Yard", name: "Kennel 1" }), row("enclosures", { zone: "Dog Yard", name: "K3", capacity: "many" })]);
  assert.equal(r.good.length, 1);
  assert.equal(r.good[0].payload.zone_id, "z1");
  assert.deepEqual(codes(r), ["unknown:zone", "unknown:zone", "exists:name", "badNumber:capacity"]);
});

test("residents: size and date are required, the standard diet is filled in, a Thai year is read", () => {
  const ok = run("residents", [row("residents", { name: "Bua", size: "large", intake_date: "01/02/2568", zone: "Dog Yard", enclosure: "Kennel 1" })]);
  assert.equal(ok.good.length, 1);
  assert.deepEqual([ok.good[0].payload.size, ok.good[0].payload.intake_date, ok.good[0].payload.diet_id, ok.good[0].payload.enclosure_id], ["Large", "2025-02-01", "d1", "e1"]);
  const bad = run("residents", [row("residents", { name: "Mali", size: "Small", intake_date: "2026-01-01" }), row("residents", { name: "X", size: "Huge", intake_date: "2026-01-01" }), row("residents", { name: "Y", size: "Small", intake_date: "2027-01-01" }), row("residents", { name: "Z", size: "Small", intake_date: "2026-01-01", zone: "Dog Yard" }), row("residents", { name: "Q", size: "Small", intake_date: "2026-01-01", diet: "Raw" })]);
  assert.deepEqual(codes(bad), ["exists:name", "badChoice:size", "badDate:intake_date", "needsBoth:enclosure", "unknown:diet"]);
});

test("contacts: type must be one of the four; the same name and type twice is refused", () => {
  const r = run("contacts", [row("contacts", { name: "Nok", type: "carer" }), row("contacts", { name: "Nok", type: "Carer" }), row("contacts", { name: "Pim", type: "Cook" }), row("contacts", { name: "Somchai", type: "Carer" })]);
  assert.equal(r.good.length, 1);
  assert.deepEqual(codes(r), ["repeated:name", "badChoice:type", "exists:name"]);
});

test("placements need the residents, enclosures and carers the earlier sheets loaded, in date order", () => {
  const r = run("placements", [
    row("placements", { resident: "Mali", kind: "Move", date: "2026-04-01", zone: "Dog Yard", enclosure: "Kennel 1" }),
    row("placements", { resident: "Mali", kind: "Foster", date: "2026-05-01", contact: "Somchai" }),
    row("placements", { resident: "Mali", kind: "Adopt", date: "2026-04-15", contact: "Somchai" }), // earlier than the row above
    row("placements", { resident: "Mali", kind: "Adopt", date: "2026-06-01", contact: "Vet Co" }), // not a carer
    row("placements", { resident: "Nobody", kind: "Move", date: "2026-06-01", zone: "Dog Yard", enclosure: "Kennel 1" }),
    row("placements", { resident: "Mali", kind: "Move", date: "2026-02-01", zone: "Dog Yard", enclosure: "Kennel 1" }), // before intake
    row("placements", { resident: "Mali", kind: "Move", date: "2026-07-01" }),
  ]);
  assert.equal(r.good.length, 2);
  assert.equal(r.good[1].payload.carer_id, "c1");
  assert.deepEqual(codes(r), ["beforeStart:date", "notCarer:contact", "unknown:resident", "beforeStart:date", "required:enclosure"]);
});

test("a file with its columns changed is refused whole, and comment rows are skipped but keep line numbers", () => {
  const bad = checkSheet("zones", [["name", "colour"], ["A", "red"]], cat, TODAY);
  assert.equal(bad.ok, false);
  assert.equal(bad.fault.code, "badHeader");
  const r = run("zones", [["# Example", ""], row("zones", { name: "A" }), row("zones", { name: "" })]);
  assert.equal(r.total, 2);
  assert.deepEqual(r.rejects.map((x) => x.line), [4]);
});

test("template round trip: the downloaded file, untouched, imports nothing and is not refused", () => {
  const bytes = new TextEncoder().encode("﻿" + toCsv(templateRows("enclosures", cat)));
  const r = parseSheet("enclosures", bytes, cat, TODAY);
  assert.deepEqual(r.fault, { code: "noRows" });
  const t = templateRows("placements", cat);
  assert.deepEqual(t[0], [...SHEET_COLUMNS.placements]);
  assert.ok(t.slice(1).every((x) => x[0].startsWith("#")));
});
