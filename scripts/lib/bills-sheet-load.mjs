// The pure half of scripts/bills-sheet-to-loader.mjs (#blimp t54, t61): the splitting workbook's "Line items" tab plus the converter's
// ORIGINAL import file in, the import file and its sidecars out, exactly as scripts/load-bills.mjs reads them. No file or database here.
//
// What the sheet adds to the converter's file:
//   t54  a bill numbered N.2 / N.3 is its own bill: a copy of row N appended to the import file, with the sum of its own lines as its amount.
//        When a bill is split, N's amount becomes the sum of ITS lines too (else N would show the combined figure with half its lines).
//   t61  the hand-entered columns become line fields: resident code or vet appointment (the animal), product/qty/weight/unit (a delivery),
//        lab work / blood test (the lab mark). Prescription, notes, "not yet named" and "look at?" are ignored.
// Held-back bills are left out (and their .2 parts with them); every later row moves up, so every sidecar is rebuilt by the NEW row number.
// Nothing here prints a name or an amount: the counts and sheet row numbers are all that leave this file.

const raw = (v) => (v == null ? "" : typeof v === "object" && !(v instanceof Date) ? String(v.result ?? v.text ?? "") : String(v)).trim();
/** "N/A" and a lone dash are the person saying nothing applies: blank, in every hand-entered column. */
const text = (v) => (/^(n\/?a|-|—)$/i.test(raw(v)) ? "" : raw(v));
const satang = (n) => Math.round(n * 100);

/** The loader's name for a resident code, from R0064 or R-0179 alike: "R-0064". Returns "" for blank, null for something that is not a code. */
export function normaliseResidentCode(v) {
  const t = text(v).replace(/\s+/g, "");
  if (!t) return "";
  const m = /^R-?(\d{1,6})$/i.exec(t);
  return m ? "R-" + m[1].padStart(4, "0") : null;
}

/** Unit spellings made one: KG/kg/Kg -> kg, and the count units the sheet uses. Returns "" for blank; an unknown spelling is kept lower-cased. */
export function normaliseUnit(v) {
  const t = text(v).toLowerCase().replace(/\./g, "");
  if (!t) return "";
  const table = { kg: "kg", kgs: "kg", kilo: "kg", kilos: "kg", kilogram: "kg", g: "g", gram: "g", grams: "g", l: "l", litre: "l", liter: "l", litres: "l", liters: "l", ml: "ml",
    can: "can", cans: "can", ea: "ea", each: "ea", pc: "ea", pcs: "ea", piece: "ea", pieces: "ea", tablet: "tablet", tablets: "tablet", tab: "tablet", tabs: "tablet" };
  return table[t] ?? t;
}

/** "824" -> { n: 824, part: 1 }, "824.2" -> { n: 824, part: 2 }; null when it is neither. */
export function parseBillId(v) {
  const t = text(v);
  const m = /^(\d+)(?:\.(\d+))?$/.exec(t);
  return m ? { n: Number(m[1]), part: m[2] ? Number(m[2]) : 1, id: t } : null;
}

const NO_RESIDENT = /^no\s+resident$/i;
const num = (v) => {
  const t = text(v).replace(/,/g, "");
  return t === "" ? "" : /^-?\d+(\.\d+)?$/.test(t) ? t : null;
};

/**
 * One sheet row to a line. cols = heading -> index. Returns { line, problems: [..] }.
 * The animal: the resident code wins over the vet-appointment name; both given and the code's animal is not the named one is the loader's to
 * count (the sidecar carries both). "No resident" is carried as the name so the loader can tell "no animal" from "nobody said".
 */
/** The sheet's short lab marks, and the blood test type each one means (Lutan, 2026-12-22: CBC is "CBC (Complete Blood Count)", PCR is UPCR). */
export const LAB_ALIASES = { cbc: "CBC (Complete Blood Count)", pcr: "UPCR" };

/** The sheet's words for a procedure, and the procedure type each one means (Lutan, 2026-12-24: Dental X-Ray is an X-ray). Keys lower-cased. */
export const PROCEDURE_ALIASES = {
  "diagnostic vision": "Diagnostic Vision Test", "x-ray": "X-ray", xray: "X-ray", "dental xray": "X-ray", "dental x-ray": "X-ray", "dental x ray": "X-ray",
  "teeth clean": "Teeth cleaning", euthenasia: "Euthanasia",
};

export function lineFromRow(cells, cols, labTypes = null, procTypes = null) {
  const get = (h) => (cols[h] == null ? "" : text(cells[cols[h]]));
  const problems = [];
  const description = get("line description");
  const amountRaw = cols["line amount"] == null ? "" : cells[cols["line amount"]];
  let a = text(amountRaw && typeof amountRaw === "object" ? amountRaw.result : amountRaw).replace(/,/g, "");
  // a float left over from a sum (99.99999999999999) is the figure it nearly is, never a refusal
  if (/^-?\d+\.\d{3,}$/.test(a) && Math.abs(Number(a) * 100 - Math.round(Number(a) * 100)) < 1e-6) a = (Math.round(Number(a) * 100) / 100).toFixed(2);
  if (a !== "" && !/^-?\d+(\.\d{1,2})?$/.test(a)) problems.push("badAmount");
  const line = { description, amount: a === "" || problems.includes("badAmount") ? "" : Number(a).toFixed(2) };
  const kind = get("kind");
  if (kind) line.kind = kind;
  const code = normaliseResidentCode(cells[cols["resident code"]] ?? "") ;
  if (code === null) problems.push("badResidentCode");
  const code2 = cols["residet"] == null || NO_RESIDENT.test(text(cells[cols["residet"]])) ? "" : normaliseResidentCode(cells[cols["residet"]]);
  if (code2 === null) problems.push("badResidentCode");
  const codes = [code, code2].filter(Boolean);
  if (new Set(codes).size > 1) problems.push("twoResidentCodes");
  if (codes.length && !problems.includes("twoResidentCodes")) line.resident_code = codes[0];
  // "No resident" written in the residet column says the same as in the vet appointment column
  const vet = get("vet appointment") || (cols["residet"] != null && NO_RESIDENT.test(text(cells[cols["residet"]])) ? "No resident" : "");
  if (vet) line.animal_name = NO_RESIDENT.test(vet) ? "No resident" : vet;
  // the delivery reading
  const product = get("product");
  if (product) {
    line.product = product;
    const q = num(cols["qty"] == null ? "" : cells[cols["qty"]]);
    const w = num(cols["weight"] == null ? "" : cells[cols["weight"]]);
    if (q === null || w === null) problems.push("badQuantity");
    else { if (q !== "") line.qty = q; if (w !== "") line.weight = w; }
    const u = normaliseUnit(cols["unit of measure"] == null ? "" : cells[cols["unit of measure"]]);
    if (u) line.unit = u;
    if (!line.qty && !line.weight) problems.push("productWithNoQuantity");
  } else if (["qty", "weight", "unit of measure"].some((h) => get(h))) problems.push("quantityWithNoProduct");
  // the lab mark: a blood test type's name, or yes
  const lab = get("lab work") || get("blood test");
  if (lab) {
    const isYes = /^(yes|y|x|true|1)$/i.test(lab);
    // The sheet's short forms (CBC, PCR) are read as the type's full name; a mark that is already a type's own name is left alone.
    const alias = LAB_ALIASES[lab.toLowerCase()];
    const named = labTypes?.has(lab.toLowerCase()) ? lab : alias && (!labTypes || labTypes.has(alias.toLowerCase())) ? alias : lab;
    if (labTypes && !isYes && !labTypes.has(named.toLowerCase())) problems.push("labNotABloodTestType");
    else line.lab = isYes ? "yes" : named;
  }
  // the procedure: a procedure type's name, or one of the sheet's own words for it. Nothing is guessed: a word that is neither is a finding.
  const proc = get("procedure");
  if (proc) {
    const hit = procTypes?.get(proc.toLowerCase());
    const alias = PROCEDURE_ALIASES[proc.toLowerCase()];
    const named = hit ?? (alias && (!procTypes || procTypes.has(alias.toLowerCase())) ? (procTypes?.get(alias.toLowerCase()) ?? alias) : null);
    if (procTypes && !named) problems.push("procedureNotAType");
    else line.procedure = named ?? proc;
  }
  return { line, problems };
}

const CSV_CELL = (s) => (/[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
/** Rows of strings to the same CSV text the converter writes (BOM, CRLF). */
export const toCsv = (rows) => "\uFEFF" + rows.map((r) => r.map((c) => CSV_CELL(String(c ?? ""))).join(",")).join("\r\n") + "\r\n";

export const LINE_FIELDS = ["kind", "resident_code", "animal_name", "lab", "product", "qty", "weight", "unit", "procedure"];

/**
 * header, rows: the sheet (rows from sheet row 2). base: { header: [..], rows: [[..]] } the original import file (rows WITHOUT the header);
 * baseSidecars: { noName: Map<row, value>, vat: Map<row, value>, lines: Map<row, [{description, amount, kind?}]> } keyed by the original line number.
 * holdBack: Set<number>; labTypes: Set<lower-cased name> or null.
 * Returns { out: { importRows, header, noName, vat, lines }, counts, findings: [{ sheetRow, bill, why }] }.
 */
export function convertSheet({ header, rows, base, baseSidecars, holdBack = new Set(), labTypes = null, kinds = null, procTypes = null }) {
  const kindByLower = kinds ? new Map([...kinds].map((k) => [k.toLowerCase(), k])) : null;
  const names = header.map((h) => text(h).toLowerCase());
  const cols = {};
  names.forEach((n, i) => { if (n && cols[n] == null) cols[n] = i;
  });
  const need = ["bill", "line description", "line amount"].filter((n) => cols[n] == null);
  if (need.length) throw new Error(`the sheet has no column called: ${need.join(", ")}`);
  const findings = [];
  let kindRespelt = 0;
  const note = (sheetRow, bill, why) => findings.push({ sheetRow, bill, why });
  const baseCount = base.rows.length;
  // group by bill id, in sheet order
  const bills = new Map();
  rows.forEach((cells, i) => {
    const sheetRow = i + 2;
    if (cells.every((c) => text(c) === "")) return;
    const id = parseBillId(cells[cols.bill]);
    if (!id) return note(sheetRow, text(cells[cols.bill]), "billNumberNotRecognised");
    if (id.n < 2 || id.n > baseCount + 1) return note(sheetRow, id.id, "billNotInTheImportFile");
    const g = bills.get(id.id) ?? { ...id, lines: [], sheetRows: [], desc: "" };
    const { line, problems } = lineFromRow(cells, cols, labTypes, procTypes);
    // A cost type is matched by its exact label at load, so a spelling that differs only in capitals is made the shelter's own; one that is no type at all is a finding.
    if (kindByLower && line.kind) {
      const own = kindByLower.get(line.kind.toLowerCase());
      if (!own) problems.push("kindNotACostType");
      else if (own !== line.kind) { line.kind = own; kindRespelt++; }
    }
    problems.forEach((p) => note(sheetRow, id.id, p));
    if (problems.includes("labNotABloodTestType")) { /* the line loads without the mark */ }
    g.lines.push(line);
    g.sheetRows.push(sheetRow);
    if (!g.desc && cols["whole bill description"] != null) g.desc = text(cells[cols["whole bill description"]]);
    bills.set(id.id, g);
  });
  // which numbers are split: any N that has an N.k part
  const split = new Set([...bills.values()].filter((b) => b.part > 1).map((b) => b.n));
  const held = (n) => holdBack.has(n);
  const heldBills = new Set();
  const outRows = []; // { src: original line | null, part, g }
  for (let n = 2; n <= baseCount + 1; n++) {
    if (held(n)) { heldBills.add(n); continue; }
    outRows.push({ n, part: 1, g: bills.get(String(n)) ?? null });
  }
  const parts = [...bills.values()].filter((b) => b.part > 1 && !held(b.n)).sort((a, b) => a.n - b.n || a.part - b.part);
  for (const p of parts) {
    if (!bills.has(String(p.n))) note(p.sheetRows[0], p.id, "partWithNoFirstBill");
    outRows.push({ n: p.n, part: p.part, g: p });
  }
  const bi = base.header.map((h) => h.trim());
  const ix = (n) => bi.indexOf(n);
  const importRows = [], noName = [], vat = [], lineRows = [];
  const counts = { importRows: 0, billsInSheet: bills.size, splitBillsMade: 0, heldBack: heldBills.size, heldBackNotInTheImportFile: [...holdBack].filter((n) => n < 2 || n > baseCount + 1).length,
    linesFromTheSheet: 0, linesKeptFromTheImportFile: 0, withAnimalCode: 0, withVetName: 0, noResident: 0, withProduct: 0, withLabMark: 0, withProcedure: 0, amountsSetFromLines: 0, vatDroppedOnSplitBills: 0 };
  outRows.forEach((o, k) => {
    const newRow = k + 2;
    const orig = base.rows[o.n - 2].slice();
    const isPart = o.part > 1;
    const isSplit = split.has(o.n);
    if (o.g) {
      const total = o.g.lines.reduce((s, l) => s + (l.amount === "" ? 0 : satang(Number(l.amount))), 0) / 100;
      if (isSplit) { orig[ix("amount")] = total.toFixed(2); counts.amountsSetFromLines++; }
      if (isPart) {
        if (o.g.desc && ix("description") >= 0) orig[ix("description")] = o.g.desc;
        if (ix("photo_filename") >= 0) orig[ix("photo_filename")] = "";
        if (ix("invoice_number") >= 0) orig[ix("invoice_number")] = "";
        counts.splitBillsMade++;
      }
      o.g.lines.forEach((l, j) => {
        counts.linesFromTheSheet++;
        if (l.resident_code) counts.withAnimalCode++;
        if (l.animal_name && l.animal_name !== "No resident") counts.withVetName++;
        if (l.animal_name === "No resident") counts.noResident++;
        if (l.product) counts.withProduct++;
        if (l.lab) counts.withLabMark++;
        if (l.procedure) counts.withProcedure++;
        lineRows.push([String(newRow), String(j + 1), l.description, l.amount, ...LINE_FIELDS.map((f) => l[f] ?? "")]);
      });
    } else {
      (baseSidecars.lines.get(o.n) ?? []).forEach((l, j) => {
        counts.linesKeptFromTheImportFile++;
        lineRows.push([String(newRow), String(j + 1), l.description, l.amount == null ? "" : Number(l.amount).toFixed(2), ...LINE_FIELDS.map((f) => l[f] ?? "")]);
      });
    }
    importRows.push(orig);
    noName.push([String(newRow), baseSidecars.noName.get(o.n) ?? "false"]);
    const keepVat = !isSplit;
    if (isSplit && (baseSidecars.vat.get(o.n) ?? "") !== "") counts.vatDroppedOnSplitBills++;
    vat.push([String(newRow), keepVat ? baseSidecars.vat.get(o.n) ?? "" : ""]);
  });
  counts.importRows = importRows.length;
  counts.kindsRespeltToTheShelterLabel = kindRespelt;
  return {
    out: {
      header: base.header,
      importRows,
      noName: toCsv([["row", "no_name_on_receipt"], ...noName]),
      vat: toCsv([["row", "vat_amount"], ...vat]),
      lines: toCsv([["row", "position", "description", "amount", ...LINE_FIELDS], ...lineRows]),
      rowMap: outRows.map((o, k) => [String(k + 2), o.part > 1 ? `${o.n}.${o.part}` : String(o.n)]),
    },
    counts,
    findings,
  };
}
