import { describe, expect, it } from "vitest";
import { recordHeading } from "./heading";

const id = "3f0c2d6e-1111-4222-8333-444455556666";
describe("recordHeading", () => {
  it("never renders the row id when there is no record label", () => {
    const h = recordHeading({ record_label: null, source_text: "Quiet corner pen", table_name: "enclosures" });
    expect(h).toBe("Quiet corner pen");
    expect(h).not.toContain(id);
  });
  it("trims long text and handles Thai", () => {
    expect(recordHeading({ record_label: null, source_text: "x".repeat(200), table_name: "appeals" }).length).toBeLessThanOrEqual(80);
    expect(recordHeading({ record_label: null, source_text: "คอกเงียบ", table_name: "enclosures" })).toBe("คอกเงียบ");
  });
  it("prefers the record label", () => {
    expect(recordHeading({ record_label: "Pen 3", source_text: "t", table_name: "enclosures" })).toBe("Pen 3");
  });
  it("falls back to the kind, not a code, for empty text", () => {
    expect(recordHeading({ record_label: null, source_text: " ", table_name: "shop_links" })).toBe("shop links");
  });
});
