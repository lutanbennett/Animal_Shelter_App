// The pure half of scripts/check-bills-sheet.mjs: the "Line items" tab of the splitting workbook in, what would NOT survive a load out.
// Read-only and database-free. It reports COUNTS and sheet row numbers, never a supplier, a description or one bill's figure: the data is
// financial and this repository is public. The only money it prints is the workbook's own grand totals, so a person can see it tallies.
//
// A cell arrives as exceljs gives it, flattened by the CLI: a string, a number, a Date, null, or { formula: true, result } for a formula
// (result undefined when the file carries no cached value).

const satang = (n) => Math.round(n * 100);
const text = (v) => (v == null || typeof v === "object" ? "" : String(v));
const isBlank = (v) => v == null || (typeof v === "string" && v.trim() === "");

/** The columns the checker cannot run without, by heading. */
export const REQUIRED = ["bill", "position", "line description", "line amount", "bill total"];

/** Findings that are information, not faults: the loader copes with them. Everything else would not survive a load. */
export const INFORMATIONAL = ["kindBlank_fallsBackToTheBills", "amountStoredAsText", "billIdIsText", "dateIsARealDateValue_notText"];

/** A cell's number: a number, or a formula's stored result, else null. why = "text" | "formula" | "bad" | null. */
function amountOf(cell) {
  if (cell && typeof cell === "object" && !(cell instanceof Date) && "formula" in cell) {
    return typeof cell.result === "number" ? { value: cell.result, why: null } : { value: null, why: "formula" };
  }
  if (typeof cell === "number") return { value: cell, why: null };
  if (isBlank(cell)) return { value: null, why: null };
  if (typeof cell === "string") {
    const t = cell.replace(/[,\s]/g, "");
    return /^-?\d+(\.\d+)?$/.test(t) ? { value: Number(t), why: "text" } : { value: null, why: "bad" };
  }
  return { value: null, why: "bad" };
}

/**
 * header: the heading cells; rows: the body rows (sheet row 2 onward). opts:
 *   kinds       Set of cost type labels a line may use (the exact spelling the loader matches), or null to skip that check
 *   importRows  Map<import-file line, bill total> from the converted import file, or null (then "no such bill" cannot be answered)
 *   residents   Set of resident codes that exist, or null (then only the shape R-0000 is checked)
 *   residentCol heading of the resident column (default "resident code"); kindCol (default "kind"); dateCol (default "date")
 */
export function checkBillsSheet(header, rows, opts = {}) {
  const { kinds = null, importRows = null, residents = null, residentCol = "resident code", kindCol = "kind", dateCol = "date" } = opts;
  const names = header.map((h) => text(h).trim());
  const col = (n) => names.indexOf(n);
  const missingColumns = REQUIRED.filter((n) => col(n) < 0);
  const repeatedColumns = [...new Set(names.filter((n, i) => n && names.indexOf(n) !== i))];
  if (missingColumns.length) return { missingColumns, repeatedColumns, cannotCheck: true, skipped: [], findings: {}, summary: null };

  const c = { bill: col("bill"), pos: col("position"), desc: col("line description"), amt: col("line amount"), total: col("bill total"), kind: col(kindCol), res: col(residentCol), date: col(dateCol) };
  const skipped = [];
  if (c.kind < 0) skipped.push(`kind column "${kindCol}" not found`);
  if (c.res < 0) skipped.push(`resident column "${residentCol}" not found`);
  if (c.date < 0) skipped.push(`date column "${dateCol}" not found`);
  if (!kinds) skipped.push("no cost type list given: kind names not matched");
  if (!importRows) skipped.push("no import file given: bill ids and totals not matched to bills");
  if (!residents) skipped.push("no resident list given: resident codes checked for shape only");

  const found = {}; // finding -> sheet row numbers
  const note = (k, r) => (found[k] ??= []).push(r);
  const bills = new Map(); // bill id -> { totals: Set(satang), sum, priced, positions, first }
  let lines = 0, grand = 0, blankAmount = 0;
  rows.forEach((cells, i) => {
    const r = i + 2;
    if (cells.every(isBlank)) return;
    lines++;
    const idRaw = cells[c.bill];
    const idText = typeof idRaw === "number" ? String(idRaw) : text(idRaw).trim();
    if (!/^\d+$/.test(idText)) return note("billIdNotAWholeNumber", r);
    const id = Number(idText);
    if (typeof idRaw === "string") note("billIdIsText", r);
    if (importRows && !importRows.has(id)) note("billIdMatchesNoBill", r);
    const b = bills.get(id) ?? { totals: new Set(), sum: 0, priced: 0, positions: [], first: r };
    bills.set(id, b);

    const t = amountOf(cells[c.total]);
    if (t.value == null) note("billTotalMissingOrNotANumber", r);
    else {
      b.totals.add(satang(t.value));
      if (t.why === "text") note("amountStoredAsText", r);
    }
    const a = amountOf(cells[c.amt]);
    if (a.why === "formula") note("amountFormulaHasNoStoredValue", r);
    else if (a.why === "bad") note("amountNotANumber", r);
    else if (a.why === "text") note("amountStoredAsText", r);
    if (a.value == null) blankAmount++;
    else {
      if (a.value < 0) note("amountNegative", r);
      if (Math.abs(a.value * 100 - Math.round(a.value * 100)) > 1e-6) note("amountMoreThanTwoDecimals", r);
      b.sum += satang(a.value);
      b.priced++;
      grand += satang(a.value);
    }
    const pos = cells[c.pos];
    b.positions.push({ r, p: typeof pos === "number" ? pos : Number(text(pos).trim()) });

    const d = text(cells[c.desc]);
    if (d !== d.trim() || /\s{2,}/.test(d)) note("strayOrDoubleSpacesInDescription", r);
    if (c.kind >= 0) {
      const k = text(cells[c.kind]);
      if (k !== k.trim() || /\s{2,}/.test(k)) note("strayOrDoubleSpacesInKind", r);
      if (!k.trim()) note("kindBlank_fallsBackToTheBills", r);
      else if (kinds && !kinds.has(k.trim())) note("kindMatchesNoCostType", r);
    }
    if (c.res >= 0) {
      const raw = text(cells[c.res]);
      if (raw) {
        if (raw !== raw.trim()) note("strayOrDoubleSpacesInResidentCode", r);
        const code = raw.trim().toUpperCase();
        if (!/^R-\d{4}$/.test(code)) note("residentCodeNotInTheShapeR-0000", r);
        else if (residents && !residents.has(code)) note("residentCodeMatchesNoResident", r);
      }
    }
    if (c.date >= 0) {
      const v = cells[c.date];
      if (v instanceof Date) note("dateIsARealDateValue_notText", r);
      else if (typeof v === "number") note("dateIsAnExcelSerialNumber", r);
    }
  });

  let over = 0, exact = 0, short = 0, unpriced = 0, remainder = 0;
  for (const [id, b] of bills) {
    if (b.totals.size > 1) note("billTotalDiffersBetweenItsRows", b.first);
    const total = b.totals.size === 1 ? [...b.totals][0] : null;
    if (importRows?.has(id) && total != null && satang(importRows.get(id)) !== total) note("billTotalDiffersFromTheImportFile", b.first);
    if (b.priced === 0) unpriced++;
    else if (total != null) {
      if (b.sum > total) { over++; note("linesExceedTheBillTotal", b.first); }
      else if (b.sum === total) exact++;
      else { short++; remainder += total - b.sum; }
    }
    b.positions.forEach((x, i) => { if (x.p !== i + 1) note("positionNotRunning1_2_3", x.r); });
  }
  return {
    missingColumns,
    repeatedColumns,
    cannotCheck: false,
    skipped,
    findings: found,
    summary: {
      lines,
      bills: bills.size,
      linesWithAnAmount: lines - blankAmount,
      linesWithNoAmount: blankAmount,
      billsFullyAccountedFor: exact,
      billsPartlySplit_remainderGoesToUnallocated: short,
      billsWhoseLinesExceedTheTotal: over,
      billsWithNoPricedLine: unpriced,
      totalOfLineAmountsBaht: grand / 100,
      leftUnallocatedBaht: remainder / 100,
    },
  };
}

/** The cost type names in the list file on Lutan's Desktop: the block of lines after the "Data >" instruction, ended by a blank line. */
export function readCostTypeList(fileText) {
  const lines = fileText.split(/\r?\n/);
  const at = lines.findIndex((l) => /^\s*Data >/.test(l));
  if (at < 0) throw new Error("the cost type list has no 'Data >' instruction line before its names: wrong file");
  const out = new Set();
  for (const l of lines.slice(at + 1)) {
    const t = l.trim();
    if (!t) { if (out.size) break; continue; }
    out.add(t);
  }
  if (out.size === 0) throw new Error("the cost type list holds no names");
  return out;
}
