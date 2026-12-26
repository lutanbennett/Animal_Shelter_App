import { test } from "node:test";
import assert from "node:assert/strict";
import { computeTally, percent, tallyHtml } from "./lib/bills-tally.mjs";

const base = {
  bills: [{ id: "a" }, { id: "b" }, { id: "c" }],
  files: [
    { owner_id: "a", purpose: "bill", file_name: "261201 - Bill - IMG_1.jpg" },
    { owner_id: "a", purpose: "payment_slip", file_name: "slip-1.jpg" },
    { owner_id: "a", purpose: "payment_slip", file_name: "slip-2.jpg" },
    { owner_id: "gone", purpose: "bill", file_name: "261201 - Bill - IMG_2.jpg" }, // a cancelled bill
  ],
  photos: [{ photo: "IMG_1.jpg", billNo: "1" }, { photo: "IMG_2.jpg", billNo: "2" }, { photo: "IMG_9.jpg", billNo: "9" }],
  stillToLoad: [{ bill: 1 }, { bill: 2 }, { bill: 3, loaded: true }, { bill: 9 }],
  extra: ["Receipt.pdf"],
  writtenOff: [9],
};

test("counts bills, receipts and bills without a slip", () => {
  assert.deepEqual(computeTally(base), {
    bills: { loaded: 3, left: 1 }, // 1 has its photo on, 3 is marked, 9 is written off
    receipts: { loaded: 1, left: 2, billsWithout: 2 },
    slips: { loaded: 1, left: 2 }, // two slips on one bill is one bill
  });
});

test("one photo name ending another's does not count as attached", () => {
  const t = computeTally({ ...base, files: [{ owner_id: "a", purpose: "bill", file_name: "261201 - Bill - XIMG_1.jpg" }] });
  assert.equal(t.receipts.loaded, 0);
});

test("never says 100% while anything is left", () => {
  assert.equal(percent(1000, 1), 99);
  assert.equal(percent(1, 1000), 1);
  assert.equal(percent(5, 0), 100);
  assert.equal(percent(0, 4), 0);
});

test("draws nothing without a tally, and the figures with one", () => {
  assert.equal(tallyHtml(null), "");
  const html = tallyHtml({ asOf: "26 December 2026 at 09:00", bills: { loaded: 1119, left: 42 }, receipts: { loaded: 5, left: 6, billsWithout: 7 }, slips: { loaded: 8, left: 9 } });
  for (const s of ["1,119", "42", "26 December 2026", "Bank payment slips"]) assert.ok(html.includes(s), s);
});
