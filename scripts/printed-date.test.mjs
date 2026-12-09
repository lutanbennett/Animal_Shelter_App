import test from "node:test";
import assert from "node:assert/strict";
import { parsePrintedDate, DateRefusal } from "./lib/printed-date.mjs";

const today = "2026-12-09";
const ok = (t, iso, o = {}) => assert.equal(parsePrintedDate(t, { today, ...o }).iso, iso, t);
const no = (t, o = {}) => assert.throws(() => parsePrintedDate(t, { today, ...o }), DateRefusal, t);

test("the measured fixtures", () => {
  ok("03/11/2026", "2026-11-03", { order: "dmy" });
  ok("21/10/26", "2026-10-21", { order: "dmy" });
  ok("12 พ.ย. 2569", "2026-11-12");
  ok("5/8/2569", "2026-08-05", { order: "dmy" });
  ok("22 พฤศจิกายน 2569", "2026-11-22");
  ok("16/8/2569", "2026-08-16", { order: "dmy" });
  ok("01/12/26", "2026-12-01", { order: "dmy" });
});
test("Buddhist year is minus 543 and flagged", () => {
  assert.deepEqual(parsePrintedDate("12/11/2569", { today, order: "dmy" }), { iso: "2026-11-12", buddhist: true });
  assert.equal(parsePrintedDate("12/11/2026", { today, order: "dmy" }).buddhist, false);
});
test("Thai numerals", () => {
  ok("๑๒ พ.ย. ๒๕๖๙", "2026-11-12");
  ok("๐๕/๑๑/๒๕๖๙", "2026-11-05", { order: "dmy" });
});
test("English month names, with time of day", () => {
  ok("3 November 2026", "2026-11-03");
  ok("03 Nov 2026 09:14", "2026-11-03");
  no("Nov 3, 2026"); // month-first names are not a format we read: refused, not guessed
});
test("ambiguous order is refused without an order", () => {
  no("04/05/2025");
  ok("04/05/2025", "2025-05-04", { order: "dmy" });
  ok("04/05/2025", "2025-04-05", { order: "mdy" });
  ok("25/04/2025", "2025-04-25");
  ok("04/25/2025", "2025-04-25");
  ok("05/05/2025", "2025-05-05");
});
test("year first", () => {
  ok("2026-11-03", "2026-11-03");
  no("2026-11-03", { order: "dmy" });
});
test("impossible dates", () => {
  no("31/11/2026", { order: "dmy" });
  no("29/02/2025", { order: "dmy" });
  ok("29/02/2024", "2024-02-29", { order: "dmy" });
  no("00/01/2026", { order: "dmy" });
  no("31 พ.ย. 2569");
  no("12/13/2026", { order: "dmy" });
});
test("future and far past", () => {
  no("10/12/2026", { order: "dmy" });
  no("10/12/2569", { order: "dmy" });
  no("69/01/01", {});
  no("01/01/69", { order: "dmy" }); // 2069
  no("01/01/1950", { order: "dmy" });
  ok("09/12/2026", "2026-12-09", { order: "dmy" });
});
test("junk and several dates are refused, never guessed", () => {
  no("");
  no("   ");
  no("sometime in November");
  no("3/11/202", { order: "dmy" });
  no("03/11/2026 received 04/11/2026", { order: "dmy" });
  no("Nov 2026");
  assert.throws(() => parsePrintedDate("03/11/2026", {}), /today/);
});
