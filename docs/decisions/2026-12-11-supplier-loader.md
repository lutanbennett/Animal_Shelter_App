# The supplier loader (#bbase tasks 5 and 6)

`scripts/load-suppliers.mjs` reads a filled supplier map (the `supplier name` and `supplier location` columns of the converter's
`<out>.suppliers.csv`) and creates `suppliers` and `supplier_locations` rows. The pure planning half is `scripts/lib/supplier-load.mjs`.

## What the importer needs (read off `import.ts` and `import-load.ts`)

The importer matches the file's account text against **`bill_accounts` rows**, never against `suppliers` directly. A matched
account's label is `branchLabel(supplier, location, code)`; an unmatched one is its typed `supplier` text; the typed text is kept
as an alias. So `suppliers` + `supplier_locations` alone are **not enough**: an old `bill_accounts` row must also be pointed at
the branch, which is what Bills settings → Match old suppliers (`matchAccountsToBranch`) does. The loader deliberately writes **no
`bill_accounts`**, so `kind_id` is never set (the dropdown-narrowing fault `#bkmak` stays Lutan's). A map row with a supplier and no
location composes to the bare supplier name, which only matches a `bill_accounts` row whose text is exactly that.

## Behaviour

Matched by `lower(btrim(name))` (a supplier) and supplier + `lower(btrim(location))` (a branch), so a re-run creates nothing.
Dry run is the default; `--apply` writes in one transaction. Branch codes are never set: they go in before the import or after it is
finished, never between runs (`2026-12-11-bills-supplier-map-two-columns.md`). The script leaves things on the **before** side.
Production is run by the planner, not from a worktree.
