import assert from "node:assert/strict";
import test from "node:test";
import { pickProportional, pickSpread, score } from "./lib/receipt-test.mjs";

const row = (attachment_id, supplier_id) => ({ attachment_id, supplier_id });

test("every supplier gives one receipt before any gives a second", () => {
  const rows = [row("a1", "a"), row("a2", "a"), row("a3", "a"), row("b1", "b"), row("c1", "c")];
  const got = pickSpread(rows, 4, (id) => id);
  assert.deepEqual(got.map((r) => r.attachment_id), ["a1", "b1", "c1", "a2"]);
  assert.equal(pickSpread(rows, 99, (id) => id).length, 5);
});

test("the receipt's own bill is left out, and a supplier with no other receipt is not findable", async () => {
  const text = (attachment_id, bill, phones = []) => ({ attachment_id, attachments: { owner_id: bill }, receipt_text: "x", phones, shop_names: [] });
  const texts = [text("t1", "b1", ["0812345678"]), text("t2", "b2"), text("t3", "b3")];
  const bills = [{ id: "b1", supplier_id: "a" }, { id: "b2", supplier_id: "a" }, { id: "b3", supplier_id: "z" }];
  const left = [];
  const suggest = async (_q, { excludeBillIds }) => { left.push(...excludeBillIds); return [{ supplierId: "a" }]; };
  const got = await score({ list: [...texts, { attachment_id: "unread" }], texts, bills, asked: null, suggest });
  assert.deepEqual(left, ["b1", "b2", "b3"]);
  assert.equal(got.notTested, 1);
  assert.deepEqual([got.groups.all.tested, got.groups.all.first, got.groups.all.findable, got.groups.all.findableFirst], [3, 2, 2, 2]);
  assert.deepEqual([got.groups.phone.tested, got.groups.neither.tested], [1, 2]);
});

test("one sample per supplier: the one with most clues stands for it, never the bill being tested", async () => {
  const bills = [["a1", "s1"], ["a2", "s1"], ["a3", "s1"], ["b1", "s2"]].map(([id, supplier_id]) => ({ id, supplier_id }));
  const text = (id, phones) => ({ attachment_id: `f-${id}`, receipt_text: "x", phones, shop_names: [], attachments: { owner_id: id } });
  const texts = [text("a1", ["1"]), text("a2", ["1"]), text("a3", []), text("b1", [])];
  let excluded;
  await score({ list: [{ attachment_id: "f-a1" }], texts, bills, onePerSupplier: true, suggest: async (_q, o) => { excluded = o.excludeBillIds; return []; } });
  assert.deepEqual(excluded.sort(), ["a1", "a3"]);
});

test("pickProportional keeps each group's share and spreads over suppliers", () => {
  const items = [];
  for (let i = 0; i < 20; i++) items.push({ attachment_id: `p${i}`, supplier_id: `s${i % 4}`, group: "phone" });
  for (let i = 0; i < 10; i++) items.push({ attachment_id: `n${i}`, supplier_id: `s${i % 2}`, group: "nameOnly" });
  const got = pickProportional(items, 9, (id) => id);
  assert.equal(got.filter((x) => x.group === "phone").length, 6);
  assert.equal(got.filter((x) => x.group === "nameOnly").length, 3);
  assert.equal(new Set(got.map((x) => x.supplier_id)).size, 4);
});
