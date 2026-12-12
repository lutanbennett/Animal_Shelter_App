// The pure half of scripts/load-bills.mjs: the converter's import file and its two sidecars in, the rows to write out. No database here.
// The row checks are the importer's own (src/lib/bills/import.ts), so the loader refuses exactly what Bills -> Import would.
import { parseCsv } from "./csv.mjs";
import { branchLabel } from "../../src/lib/suppliers/locations.ts";

/** "<out>.no-name.csv" / "<out>.vat.csv": a row column and a value column. Returns Map<import-file line, value>. */
export function readSidecar(text, column, expectRows) {
  const [head, ...rows] = parseCsv(text);
  const ci = head?.map((h) => h.trim()).indexOf(column) ?? -1;
  if (ci < 0 || head[0].trim() !== "row") throw new Error(`sidecar has no "row" and "${column}" columns (found: ${head?.join(", ")})`);
  const map = new Map();
  for (const r of rows) if (r[0]?.trim()) map.set(Number(r[0]), (r[ci] ?? "").trim());
  if (expectRows !== undefined && map.size !== expectRows) throw new Error(`${column}: ${map.size} rows beside a file of ${expectRows}; re-run the converter, never mix files from two runs`);
  return map;
}

/** The label each filled pair composes, and what to create for it. pairs from readPairs(); state from the database. */
export function planAccounts(pairs, wanted, state) {
  const idOf = new Map(state.suppliers.map((s) => [s.name.trim().toLowerCase(), s.id]));
  const byLabel = new Map();
  for (const p of pairs) {
    const label = p.location ? branchLabel(p.name, p.location, p.code || null, p.suburb || null) : p.name;
    byLabel.set(label, p);
  }
  const have = new Set(state.accounts.map((a) => a.label));
  const create = [];
  const missing = { label: [], supplier: [], location: [] };
  for (const label of wanted) {
    if (have.has(label)) continue;
    const p = byLabel.get(label);
    if (!p) { missing.label.push(label); continue; }
    const supplierId = idOf.get(p.name.trim().toLowerCase());
    if (!supplierId) { missing.supplier.push(label); continue; }
    let locationId = null;
    if (p.location) {
      const l = state.locations.find((x) => x.supplier_id === supplierId && (p.code ? (x.branch_code ?? "").trim().toLowerCase() === p.code.toLowerCase() : x.name.trim().toLowerCase() === p.location.toLowerCase()));
      if (!l) { missing.location.push(label); continue; }
      locationId = l.id;
    }
    create.push({ label, supplier: p.name, supplierLocationId: locationId });
  }
  return { create, missing };
}

const q = (v) => (v === null || v === undefined || v === "" ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const num = (v) => (v === null || v === undefined || v === "" ? "null" : String(Number(v)));

/** One insert per route and chunk. noName/vat are the sidecars, keyed by the import file's line. Never true beside an account. */
export function billInserts(good, { noName, vat, accountIds, addedBy }, chunk = 150) {
  const out = [];
  for (const route of ["general", "utility"]) {
    const rows = good.filter((g) => g.route === route);
    for (let i = 0; i < rows.length; i += chunk) {
      const values = rows.slice(i, i + chunk).map((g) => {
        const acct = g.accountId ? accountIds.get(g.accountId) ?? g.accountId : null;
        const flag = route === "general" && noName.get(g.line) === "true" && !acct;
        const cols = [g.kindId, g.placeId, acct, num(g.amount), g.dateColumns.bill_date, g.dateColumns.bill_period, g.dateColumns.date_precision, g.note, vat.get(g.line) || null, addedBy];
        const sql = [q(cols[0]) + "::uuid", q(cols[1]) + "::uuid", q(cols[2]) + "::uuid", cols[3], q(cols[4]) + "::date", q(cols[5]) + "::date", q(cols[6]), q(cols[7]), num(cols[8]), q(cols[9]) + "::uuid"];
        if (route === "utility") sql.push(q(g.coversMonth) + "::date");
        else sql.push(flag ? "true" : "false");
        return `(${sql.join(", ")})`;
      });
      const tail = route === "utility" ? "covers_month" : "no_name_on_receipt";
      out.push(`insert into ${route}_bills (kind_id, premises_id, account_id, amount, bill_date, bill_period, date_precision, note, vat_amount, added_by, ${tail}) values\n${values.join(",\n")};`);
    }
  }
  return out;
}
