// The decision half of scripts/delete-stale-suppliers.mjs: rows and reference counts in, a verdict per name out.
// No database here, so every branch is testable - including the one that refuses when two rows share a name,
// which is the branch that decides WHICH row would be deleted (scripts/stale-suppliers.test.mjs).

/** What points at a supplier, and what deleting it would do to that reference. Read from the migrations, 2026-12-11. */
export const REFERENCES = [
  { table: "supplier_locations", column: "supplier_id", onDelete: "blocks the delete (no action)" },
  { table: "shelter_friends", column: "supplier_id", onDelete: "CASCADE: the friend/partner record is deleted too" },
  { table: "stock_receipts", column: "supplier_id", onDelete: "SET NULL: the receipt forgets its supplier" },
  { table: "stock_deliveries", column: "supplier_id", onDelete: "SET NULL: the delivery forgets its supplier" },
  { table: "merch_products", column: "supplier_id", onDelete: "RESTRICT: blocks the delete" },
  { table: "merch_supplier_emails", column: "supplier_id", onDelete: "RESTRICT: blocks the delete" },
  { table: "merch_order_parts", column: "supplier_id", onDelete: "RESTRICT: blocks the delete" },
];

const fold = (s) => String(s ?? "").trim().toLowerCase();

/**
 * One name's verdict.
 *   wanted: the name asked for on the command line.
 *   rows:   [{ id, name, created_at, archived }] - this shelter's suppliers, already filtered by shelter.
 *   refs:   (id) => [{ table, column, onDelete, rows }] - what points at that row; [] when nothing does.
 *   force:  --i-know-it-is-referenced.
 * `go` is true only where the script may delete.
 */
export function decide({ wanted, rows, refs, force = false }) {
  const found = rows.filter((r) => fold(r.name) === fold(wanted));
  if (!found.length) return { name: wanted, go: false, verdict: "SKIP: no supplier of that name on this shelter" };
  if (found.length > 1)
    return {
      name: wanted,
      go: false,
      verdict: `SKIP: ${found.length} rows share that name — rename one first, so the wrong row cannot be the one that goes`,
    };
  const r = found[0];
  const found_refs = refs(r.id) ?? [];
  const base = { name: r.name, id: r.id, created: r.created_at, archived: Boolean(r.archived), referencedBy: found_refs };
  if (!found_refs.length) return { ...base, go: true, verdict: "delete: nothing points at it" };
  const what = found_refs.map((x) => `${x.rows} row(s) in ${x.table} (${x.onDelete})`).join("; ");
  return force
    ? { ...base, go: true, verdict: `DELETE ANYWAY (--i-know-it-is-referenced): ${what}` }
    : { ...base, go: false, verdict: `SKIP: referenced by ${what}` };
}

/** Every name's verdict, in the order asked. */
export const planFor = ({ names, rows, refs, force = false }) => names.map((wanted) => decide({ wanted, rows, refs, force }));
