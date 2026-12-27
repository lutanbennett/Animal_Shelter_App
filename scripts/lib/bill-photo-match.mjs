// Pure matching for scripts/attach-bill-photos.mjs (#blimp t67). No I/O, so a test can run it.
//
// A photo's "bill no" is the spreadsheet's row number. The bills are already in the database, and nothing on a bill records its row,
// so a bill is found the way the importer's own "already there" check finds one: by the date and the amount the import row carried.
// One sheet bill may have been SPLIT into several import rows (sheet bill 597 and 597.2): the photo then belongs to each of them.

/** Parse CSV text (quotes, doubled quotes, CRLF, BOM) into rows of cells. */
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  const t = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quoted) {
      if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows;
}

/** An import row's date as the database holds it: { precision, value } where value is the day, or the first of the month or year. */
export function dateKey(text) {
  const t = String(text ?? "").trim();
  let m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t))) return { precision: "day", value: t };
  if ((m = /^(\d{1,2})\/(\d{4})$/.exec(t))) return { precision: "month", value: `${m[2]}-${m[1].padStart(2, "0")}-01` };
  if (/^\d{4}$/.test(t)) return { precision: "year", value: `${t}-01-01` };
  return null;
}

export const billKey = (precision, value, amount) => `${precision}|${value}|${Number(amount).toFixed(2)}`;

/** Photos from the matches file that are in the "Matched" folder: [{ photo, billNo }]. */
export function matchedPhotos(matchesCsv) {
  const [head, ...rest] = parseCsv(matchesCsv);
  const col = (n) => head.indexOf(n);
  return rest.filter((r) => r.length > col("bill no") && /^matched/i.test(r[col("folder")])).map((r) => ({ photo: r[col("photo")], billNo: r[col("bill no")].trim() }));
}

/** sheet bill number (the part before any ".N") -> import row numbers; import row n is line n of import.csv (the header is line 1). */
export function importRowsBySheetBill(rowsCsv) {
  const out = new Map();
  for (const [importRow, sheetBill] of parseCsv(rowsCsv).slice(1)) {
    if (!importRow || !sheetBill) continue;
    const k = String(sheetBill).split(".")[0];
    out.set(k, [...(out.get(k) ?? []), Number(importRow)]);
  }
  return out;
}

/** The import file as resolvePhoto wants it: one { date, amount } per line of the file, the header kept as line 1. */
export function importLines(importCsv) {
  const all = parseCsv(importCsv);
  const head = all[0].map((h) => h.trim());
  return all.map((r) => ({ date: r[head.indexOf("date")], amount: r[head.indexOf("amount")] }));
}

/**
 * For one photo: each of its import rows resolved to one bill, or a reason it cannot be.
 * importRows is the import file as importLines() gives it: one entry per LINE, HEADER INCLUDED, so line n is importRows[n - 1]. Dropping the
 * header puts every photo on the next bill down: on 2026-12-25 that filed 756 receipts on the wrong bill (docs/decisions/2026-12-27-receipts-one-bill-off.md).
 * bills: [{ id, precision, value, amount }]. Returns [{ importRow, bill?: id, reason?: "noBill"|"ambiguous"|"noRow" }].
 */
export function resolvePhoto(billNo, rowsBySheet, importRows, billIndex) {
  const nums = rowsBySheet.get(billNo) ?? [];
  if (!nums.length) return [{ importRow: null, reason: "noRow" }];
  return nums.map((n) => {
    const row = importRows[n - 1];
    const d = row && dateKey(row.date);
    if (!row || !d) return { importRow: n, reason: "noBill" };
    const found = billIndex.get(billKey(d.precision, d.value, row.amount)) ?? [];
    if (found.length === 1) return { importRow: n, bill: found[0] };
    return { importRow: n, reason: found.length ? "ambiguous" : "noBill" };
  });
}

/** Bills indexed by billKey. Rows: { id, precision, bill_date, bill_period, amount }. */
export function indexBills(bills) {
  const ix = new Map();
  for (const b of bills) {
    const k = billKey(b.precision, b.precision === "day" ? b.bill_date : b.bill_period, b.amount);
    ix.set(k, [...(ix.get(k) ?? []), b.id]);
  }
  return ix;
}

// ---- Direct mode (#blimp t72): the photos in the Pending folder (electricity, water, held bills) carry their own bill date and amount in
// the matches file, and their loads have no "rows" file, so the bill is found by that date and amount alone. ----

/** A matches-file date as the database holds it: dd/mm/yyyy (day), mm/yyyy (month) or yyyy (year). */
export function sheetDateKey(text) {
  const t = String(text ?? "").trim();
  let m;
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t))) return { precision: "day", value: `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` };
  if ((m = /^(\d{1,2})\/(\d{4})$/.exec(t))) return { precision: "month", value: `${m[2]}-${m[1].padStart(2, "0")}-01` };
  if (/^\d{4}$/.test(t)) return { precision: "year", value: `${t}-01-01` };
  return null;
}

/** Photos of the matches file whose folder is exactly `folder` and that carry a date and an amount: [{ photo, date, amount, status, shop }]. */
export function directPhotos(matchesCsv, folder = "Pending") {
  const [head, ...rest] = parseCsv(matchesCsv);
  const col = (n) => head.indexOf(n);
  return rest.filter((r) => r.length > col("why") && r[col("folder")] === folder).map((r) => ({ photo: r[col("photo")], date: r[col("bill date")], amount: r[col("bill amount")], status: r[col("bill status")], shop: r[col("shop")] }));
}

/** One photo -> one bill by its own date and amount: [{ bill }] or [{ reason: "noBill"|"ambiguous", candidates }]. Never guesses. */
export function resolveDirect({ date, amount }, billIndex) {
  const d = sheetDateKey(date);
  if (!d || amount === "" || !Number.isFinite(Number(amount))) return [{ reason: "noBill", candidates: 0 }];
  const found = billIndex.get(billKey(d.precision, d.value, amount)) ?? [];
  if (found.length === 1) return [{ bill: found[0] }];
  return [{ reason: found.length ? "ambiguous" : "noBill", candidates: found.length }];
}

/** CSV text for the photos that could not be placed on exactly one bill. rows: [{ photo, folder, date, amount, reason, candidates, shop }]. */
export function unmatchedCsv(rows) {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["photo", "folder", "bill date on the receipt", "amount on the receipt", "why not placed", "bills that fit", "shop"];
  return "\uFEFF" + [head, ...rows.map((r) => [r.photo, r.folder, r.date, r.amount, r.reason === "ambiguous" ? "several bills fit" : r.reason === "noRow" ? "no import row" : "no bill fits (not loaded yet, or date/amount differ)", r.candidates ?? 0, r.shop])].map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
}
