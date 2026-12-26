import test from "node:test";
import assert from "node:assert/strict";
import { navigateRequest } from "./navigate.ts";

const P = (path, title, titleTh, words = [], isForm = false) => ({ path, labels: { en: title, th: titleTh }, words, isForm });
const pages = [
  P("/bills/list", "Bills", "บิล", ["invoices", "receipts", "ใบเสร็จ"]),
  P("/bills/new", "Add a bill", "เพิ่มบิล", ["new bill", "บิลใหม่"], true),
  P("/bills/settings", "Bills settings", "ตั้งค่าบิล"),
  P("/enclosures", "Enclosures", "คอก", ["kennels", "pens", "กรง"]),
  P("/appointments", "Vet visits", "นัดหมอ", ["vet appointments"]),
  P("/maintenance", "Maintenance", "ซ่อมบำรุง", ["repairs", "ซ่อม"]),
  P("/management/donations", "Donations", "บริจาค", ["donors"]),
  P("/deliveries", "Deliveries", "การส่งของ"),
  P("/deliveries/new", "Add a delivery", "เพิ่มการส่งของ", ["new delivery"], true),
];
const residents = [
  { id: "r1", name: "Panda", altNames: ["แพนด้า"] },
  { id: "r2", name: "Mochi", altNames: [] },
];
const go = (s, l = "en") => navigateRequest(s, pages, residents, l);
const opens = (s, href, l) => {
  const r = go(s, l);
  assert.equal(r.kind, "open", s);
  assert.equal(r.option.href, href, s);
};

test("English: one clear page opens", () => {
  opens("show me the bills", "/bills/list");
  opens("add a bill", "/bills/new");
  opens("I want to enter a new bill", "/bills/new");
  opens("where are the receipts", "/bills/list");
  opens("take me to the kennels", "/enclosures");
  opens("vet visits please", "/appointments");
  opens("any repairs?", "/maintenance");
  opens("go to donations", "/management/donations");
  opens("record a new delivery", "/deliveries/new");
  opens("bills settings", "/bills/settings");
});

test("Thai: pages open", () => {
  opens("เปิดบิล", "/bills/list", "th");
  opens("เพิ่มบิล", "/bills/new", "th");
  opens("ไปที่คอก", "/enclosures", "th");
  opens("ดูนัดหมอ", "/appointments", "th");
  opens("งานซ่อม", "/maintenance", "th");
  opens("บริจาค", "/management/donations", "th");
  opens("อยากดูใบเสร็จ", "/bills/list", "th");
  opens("บิลใหม่", "/bills/new", "th");
  opens("ซ่อมบำรุง", "/maintenance", "th");
  opens("สร้างบิลใหม่", "/bills/new", "th");
});

test("a resident by name needs a page cue", () => {
  opens("Panda's page", "/residents/r1");
  opens("open Mochi's record", "/residents/r2");
  opens("หน้าของแพนด้า", "/residents/r1", "th");
  assert.equal(go("Panda ate well today").kind, "none");
});

test("a form is never offered unless asked for", () => {
  const r = go("deliveries");
  assert.equal(r.kind, "open");
  assert.equal(r.option.href, "/deliveries");
});

test("nothing matches: none", () => {
  assert.equal(go("what is the meaning of life").kind, "none");
  assert.equal(go("").kind, "none");
  assert.equal(go("สวัสดีครับ", "th").kind, "none");
});

test("a page not in the catalogue is never offered (a login without that card)", () => {
  const only = pages.filter((p) => p.path === "/enclosures");
  assert.equal(navigateRequest("show me the bills", only, [], "en").kind, "none");
  assert.equal(navigateRequest("kennels", only, [], "en").kind, "open");
});

test("several close matches: up to three to choose from", () => {
  const amb = [P("/a", "Photos", "รูป", ["gallery"]), P("/b", "Photos approve", "อนุมัติรูป", ["photos"]), P("/c", "Photos add", "เพิ่มรูป", ["photos"]), P("/d", "Photos old", "รูปเก่า", ["photos"])];
  const r = navigateRequest("photos", amb, [], "en");
  assert.equal(r.kind, "choose");
  assert.ok(r.options.length >= 2 && r.options.length <= 3);
});
