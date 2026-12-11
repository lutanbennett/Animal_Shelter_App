// The pure half of scripts/load-suppliers.mjs: a filled supplier map in, a plan of rows to create out. No database here.
// Labels are composed with branchLabel() (src/lib/suppliers/locations.ts), the function the importer's catalogue uses, so the
// loader cannot disagree with what the importer matches. docs/decisions/2026-12-11-bills-supplier-map-two-columns.md.
import { parseCsv } from "./csv.mjs";
import { branchLabel } from "../../src/lib/suppliers/locations.ts";

const key = (s) => s.trim().toLowerCase();

/** The map's two filled columns, by header name (as the converter reads them). Returns distinct {name, location} pairs. */
export function readPairs(text) {
  const [head, ...rows] = parseCsv(text);
  const idx = (n) => {
    const i = head.map((h) => h.trim().toLowerCase()).indexOf(n);
    if (i < 0) throw new Error(`no "${n}" column (found: ${head.join(", ")})`);
    return i;
  };
  const [cName, cLoc] = ["supplier name", "supplier location"].map(idx);
  const seen = new Map();
  for (const r of rows) {
    const name = r[cName]?.trim();
    if (!name) continue;
    const location = r[cLoc]?.trim() ?? "";
    const k = `${key(name)}|${key(location)}`;
    if (!seen.has(k)) seen.set(k, { name, location });
  }
  return [...seen.values()];
}

/**
 * existing: { suppliers: [{id, name}], locations: [{supplier_id, name}] }.
 * Plan: suppliers to create (by name), locations to create (supplier name + location name), and what was already there.
 * Deliberately plans NO bill_accounts rows: the old accounts exist already, and kind_id stays null (#bbase task 5).
 */
export function plan(pairs, existing) {
  const haveSup = new Map(existing.suppliers.map((s) => [key(s.name), s.id]));
  const idToKey = new Map(existing.suppliers.map((s) => [s.id, key(s.name)]));
  const haveLoc = new Set(existing.locations.map((l) => `${idToKey.get(l.supplier_id)}|${key(l.name)}`));
  const suppliers = new Map();
  const locations = new Map();
  const already = { suppliers: 0, locations: 0 };
  const accounts = [];
  for (const { name, location } of pairs) {
    const sk = key(name);
    if (!haveSup.has(sk) && !suppliers.has(sk)) suppliers.set(sk, name);
    if (location) {
      const lk = `${sk}|${key(location)}`;
      if (haveLoc.has(lk)) already.locations++;
      else if (!locations.has(lk)) locations.set(lk, { supplier: name, name: location });
      accounts.push(branchLabel(name, location, null));
    } else accounts.push(name);
  }
  const supplierNames = new Set(pairs.map((p) => key(p.name)));
  already.suppliers = [...supplierNames].filter((k) => haveSup.has(k)).length;
  return { suppliers: [...suppliers.values()], locations: [...locations.values()], already, accounts };
}
