// The pure half of scripts/load-suppliers.mjs: a filled supplier map in, a plan of rows to create out. No database here.
// Labels are composed with branchLabel() (src/lib/suppliers/locations.ts), the function the importer's catalogue uses, so the
// loader cannot disagree with what the importer matches. docs/decisions/2026-12-11-bills-supplier-map-two-columns.md.
import { parseCsv } from "./csv.mjs";
import { branchLabel } from "../../src/lib/suppliers/locations.ts";

const key = (s) => s.trim().toLowerCase();

/** The map's filled columns, by header name (as the converter reads them). Returns distinct {name, location, code?, suburb?} pairs. */
export function readPairs(text) {
  const [head, ...rows] = parseCsv(text);
  const idx = (n) => {
    const i = head.map((h) => h.trim().toLowerCase()).indexOf(n);
    if (i < 0) throw new Error(`no "${n}" column (found: ${head.join(", ")})`);
    return i;
  };
  const [cName, cLoc] = ["supplier name", "supplier location"].map(idx);
  const opt = (n) => head.map((h) => h.trim().toLowerCase()).indexOf(n);
  const [cCode, cSub] = [opt("branch code"), opt("suburb")];
  const seen = new Map();
  for (const r of rows) {
    const name = r[cName]?.trim();
    if (!name) continue;
    const location = r[cLoc]?.trim() ?? "";
    const code = (cCode >= 0 ? r[cCode]?.trim() : "") ?? "";
    const suburb = (cSub >= 0 ? r[cSub]?.trim() : "") ?? "";
    // A branch code is the branch's identity (0510 makes it unique per supplier): the same code is one branch however its row is spelt,
    // and the same location name under two codes is two branches.
    const k = code ? `${key(name)}|#${key(code)}` : `${key(name)}|${key(location)}`;
    const have = seen.get(k);
    if (!have) seen.set(k, { name, location, ...(code ? { code } : {}), ...(suburb ? { suburb } : {}) });
    else if (suburb && !have.suburb) have.suburb = suburb;
  }
  return [...seen.values()];
}

/**
 * existing: { suppliers: [{id, name}], locations: [{supplier_id, name, branch_code?, suburb?}] }.
 * A location already there is matched by its code when the pair has one, else by its name; one that exists WITHOUT the pair's code or
 * suburb is planned as an update that fills the blank, never one that overwrites a value somebody entered.
 * Plan: suppliers to create (by name), locations to create (supplier name + location name), and what was already there.
 * Deliberately plans NO bill_accounts rows: the old accounts exist already, and kind_id stays null (#bbase task 5).
 */
export function plan(pairs, existing) {
  const haveSup = new Map(existing.suppliers.map((s) => [key(s.name), s.id]));
  const idToKey = new Map(existing.suppliers.map((s) => [s.id, key(s.name)]));
  const haveLoc = new Set(existing.locations.map((l) => `${idToKey.get(l.supplier_id)}|${key(l.name)}`));
  const updates = [];
  const suppliers = new Map();
  const locations = new Map();
  const already = { suppliers: 0, locations: 0 };
  const accounts = [];
  for (const { name, location, code, suburb } of pairs) {
    const sk = key(name);
    if (!haveSup.has(sk) && !suppliers.has(sk)) suppliers.set(sk, name);
    if (location) {
      const lk = code ? `${sk}|#${key(code)}` : `${sk}|${key(location)}`;
      const there = existing.locations.find((l) => idToKey.get(l.supplier_id) === sk && (code && l.branch_code ? key(l.branch_code) === key(code) : key(l.name) === key(location) && (!code || !l.branch_code)));
      if (there) {
        already.locations++;
        const fill = {};
        if (code && !there.branch_code) fill.branch_code = code;
        if (suburb && !there.suburb) fill.suburb = suburb;
        if (Object.keys(fill).length) updates.push({ supplier: name, name: there.name, ...fill });
      } else if (!locations.has(lk)) locations.set(lk, { supplier: name, name: location, ...(code ? { code } : {}), ...(suburb ? { suburb } : {}) });
      accounts.push(branchLabel(name, location, code || null, suburb || null));
    } else accounts.push(name);
  }
  const supplierNames = new Set(pairs.map((p) => key(p.name)));
  already.suppliers = [...supplierNames].filter((k) => haveSup.has(k)).length;
  return { suppliers: [...suppliers.values()], locations: [...locations.values()], updates, already, accounts };
}
