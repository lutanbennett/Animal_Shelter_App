// Pure selection logic for scripts/bills-refile-by-bill-date.mjs (#bldat t7). No I/O, so it is tested directly.
// Copy of billFolderPath() in src/lib/bills/date-precision.ts (plain node cannot load the @ alias). Keep in step.
export const billFolderPath = (c) => c.date_precision === "day" && c.bill_date ? [c.bill_date.slice(0, 4), c.bill_date.slice(0, 7)] : c.date_precision === "month" && c.bill_period ? [c.bill_period.slice(0, 4), c.bill_period.slice(0, 7)] : c.date_precision === "year" && c.bill_period ? [c.bill_period.slice(0, 4)] : ["Undated"];

// current: folder names under Bills/ (e.g. ["2026","2026-11"]). bill: { date_precision, bill_date, bill_period }.
// Returns { action: "move" | "right" | "skip", target, why }.
export function planLoadedBillPhoto(bill, current) {
  const target = billFolderPath(bill);
  const same = current.length === target.length && current.every((s, i) => s === target[i]);
  if (bill.date_precision === "none" || target[0] === "Undated") {
    return { action: "skip", target, why: "bill has no date: left where it is" };
  }
  if (same) return { action: "right", target, why: "right already" };
  // A month or year bill may sit in a deeper folder that still holds its date (e.g. year-only bill in <yyyy>/<yyyy-mm>)? No: a year bill asks for <yyyy> only.
  // But a coarser precision whose folder is a prefix of where the photo is, and the photo's month is unknowable, is not a fault for the bill's month/year to judge.
  if (bill.date_precision === "year" && current[0] === target[0]) {
    return { action: "right", target, why: "right already (year-only bill; its year folder holds the photo)" };
  }
  if (bill.date_precision === "month" && current.length === 2 && current[1] === target[1]) {
    return { action: "right", target, why: "right already" };
  }
  const why = bill.date_precision === "day" ? `bill date ${bill.bill_date} now asks for ${target.join("/")}` : `bill ${bill.date_precision} ${bill.bill_period?.slice(0, 7)} now asks for ${target.join("/")}`;
  return { action: "move", target, why };
}
