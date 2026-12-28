import test from "node:test";
import assert from "node:assert/strict";
import { rankReceipts, normalPhone } from "./receipt-likeness.ts";

// Invented shops and numbers: the repository is public.
let n = 0;
const receipt = (supplier, over = {}) => ({
  shelterId: "A",
  attachmentId: `att${++n}`,
  billId: `bill${n}`,
  billDate: "2026-01-01",
  supplierId: supplier,
  supplierName: supplier,
  text: null,
  phones: [],
  shopNames: [],
  lines: [{ kindId: "food", amount: 100 }],
  ...over,
});
const rank = (query, past, opts = {}) => rankReceipts(query, past, { shelterId: "A", ...opts });
const ids = (r) => r.map((s) => s.supplierId);

test("a phone beats a shop name, and a name beats words", () => {
  const past = [
    receipt("words", { text: "dry dog food large sack delivery" }),
    receipt("name", { shopNames: ["Sunny Pet Store"] }),
    receipt("phone", { phones: ["081-234-5678"] }),
  ];
  const r = rank({ text: "dry dog food large sack delivery", shopNames: ["sunny  pet store"], phones: ["+66 81 234 5678"] }, past);
  assert.deepEqual(ids(r), ["phone", "name", "words"]);
  assert.deepEqual(r.map((s) => s.receipts[0].by), [["phone"], ["shop_name"], ["words"]]);
});

test("phones normalise, and are found inside the text", () => {
  assert.equal(normalPhone("+66 (0)81"), null);
  assert.equal(normalPhone("+66 81-234-5678"), "0812345678");
  assert.deepEqual(ids(rank({ text: "โทร. 081 234 5678 ขอบคุณ" }, [receipt("s", { phones: ["0812345678"] })])), ["s"]);
});

test("Thai shop names and words are matched", () => {
  const past = [receipt("rice", { text: "ข้าวสารหอมมะลิ กระสอบ ร้านสมใจค้าข้าว", shopNames: ["ร้านสมใจค้าข้าว"] }), receipt("vet", { text: "คลินิกรักษาสัตว์ ค่าวัคซีน" })];
  assert.deepEqual(ids(rank({ text: "ใบเสร็จ ร้านสมใจค้าข้าว ข้าวสาร 2 กระสอบ" }, past)), ["rice"]);
});

test("another shelter's receipts never come back", () => {
  const past = [receipt("theirs", { shelterId: "B", phones: ["0812345678"], shopNames: ["Sunny Pet Store"], text: "dog food" })];
  assert.deepEqual(rank({ text: "dog food", phones: ["0812345678"], shopNames: ["Sunny Pet Store"] }, past), []);
});

test("no more than three suppliers, and nothing for an unlike receipt", () => {
  const past = ["a", "b", "c", "d"].map((s) => receipt(s, { text: "gravel sand cement bags" }));
  assert.equal(rank({ text: "gravel sand cement bags" }, past).length, 3);
  assert.deepEqual(rank({ text: "electricity meter reading" }, past), []);
});

test("a phone on many suppliers' receipts identifies nobody", () => {
  const past = ["a", "b", "c"].map((s) => receipt(s, { phones: ["0800000000"] }));
  assert.deepEqual(rank({ phones: ["0800000000"] }, past), []);
});

test("bill kind and split come from the matching bills, one vote a bill", () => {
  const phones = ["0812345678"];
  const past = [
    receipt("s", { billId: "x", phones, lines: [{ kindId: "food", amount: 300 }, { kindId: "sand", amount: 100 }] }),
    receipt("s", { billId: "x", phones, lines: [{ kindId: "food", amount: 300 }, { kindId: "sand", amount: 100 }] }),
    receipt("s", { billId: "y", phones, lines: [{ kindId: "food", amount: 50 }, { kindId: "food", amount: 50 }, { kindId: "sand", amount: null }] }),
  ];
  const [s] = rank({ phones }, past);
  assert.equal(s.billKindId, "food");
  assert.deepEqual(s.split, [{ kindId: "food", share: 0.875 }, { kindId: "sand", share: 0.125 }]);
});

test("a bill can be left out, so it does not find itself", () => {
  const past = [receipt("s", { billId: "self", phones: ["0812345678"] })];
  assert.deepEqual(rank({ phones: ["0812345678"] }, past, { excludeBillIds: ["self"] }), []);
});
