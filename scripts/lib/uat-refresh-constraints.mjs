// Which CHECK constraints does the UAT refresh's emptying of login columns reach? (#uatrf t13)
//
// The copy empties every column worker/uat-refresh-plan.mjs lists as a "null" login, plus its `alsoEmpty` companions. A CHECK
// constraint that names an emptied column can reject the row the copy writes: 2026-12-14 the refresh failed on
// adoption_update_submissions (reviewed_at is null) = (reviewed_by is null), and merch_orders_paid_stamped waited for the first
// paid order. NOT NULL was already checked; a CHECK slipped past it. Pure: the catalogue read from the migrations in, problems out.
import { mentions } from "./schema-from-migrations.mjs";

/** Columns the copy leaves empty on a table. A "stand-in" login is filled, so it is not emptied. */
export function emptiedColumns(entry) {
  return new Set([...Object.entries(entry.logins ?? {}).filter(([, rule]) => rule === "null").map(([c]) => c), ...(entry.alsoEmpty ?? [])]);
}

/** `(a is null) = (b is null)`: satisfied whenever a and b are emptied together. */
function pairedNull(expr) {
  const m = expr.replace(/\s+/g, " ").match(/^\(?(\w+) is null\)? = \(?(\w+) is null\)?$/);
  return m ? [m[1], m[2]] : null;
}

/**
 * Every constraint reached by an emptied column that is neither a pair emptied together nor acknowledged (table.constraint -> why
 * it is safe). Also returns acknowledgements that no longer match anything, so the list cannot rot.
 */
export function constraintProblems(catalog, entries, acknowledged) {
  const problems = [];
  const used = new Set();
  for (const e of entries) {
    const t = catalog.get(`public.${e.table}`);
    if (!t) continue;
    const emptied = emptiedColumns(e);
    for (const c of t.checks ?? []) {
      const hit = [...emptied].filter((col) => mentions(c.expr, col));
      if (!hit.length) continue;
      const id = `${e.table}.${c.name ?? c.expr}`;
      const pair = pairedNull(c.expr);
      if (pair && pair.every((col) => emptied.has(col))) continue;
      if (id in acknowledged) { used.add(id); continue; }
      problems.push(`${id}: CHECK (${c.expr}) names ${hit.join(", ")}, which the copy empties. Empty its partner too (alsoEmpty), fill the login with "stand-in", or acknowledge why the emptied row passes.`);
    }
  }
  for (const id of Object.keys(acknowledged)) if (!used.has(id)) problems.push(`${id}: acknowledged but no longer a check naming an emptied column; delete the acknowledgement`);
  return problems;
}
