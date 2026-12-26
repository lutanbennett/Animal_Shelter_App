import test from "node:test";
import assert from "node:assert/strict";
import { recordHeading } from "./heading.ts";

const id = "3f0c2d6e-1111-4222-8333-444455556666";

test("a row with no record label never renders its id", () => {
  const h = recordHeading({ record_label: null, row_id: id, source_text: "Quiet corner pen", table_name: "enclosures" });
  assert.equal(h, "Quiet corner pen");
  assert.ok(!h.includes(id));
});
test("long text is trimmed; Thai shows as is", () => {
  assert.ok(recordHeading({ record_label: null, source_text: "x".repeat(200), table_name: "appeals" }).length <= 80);
  assert.equal(recordHeading({ record_label: null, source_text: "คอกเงียบ", table_name: "enclosures" }), "คอกเงียบ");
});
test("the record label wins", () => {
  assert.equal(recordHeading({ record_label: "Pen 3", source_text: "t", table_name: "enclosures" }), "Pen 3");
});
test("empty text falls back to the kind, not a code", () => {
  assert.equal(recordHeading({ record_label: null, source_text: " ", table_name: "shop_links" }), "shop links");
});
