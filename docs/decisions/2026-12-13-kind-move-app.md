# Moving bill kinds, deeper trees and group subtotals (#kmove t2, t3, t4)

Builds on `2026-12-13-kind-tree-depth-and-behaviour.md`.

- **Move.** `moveKind` in `src/app/bills/settings/actions.ts`, gated on `bills.sites` like the other kind actions. It writes
  `parent_id` only. The database refuses a loop or a foreign parent; the screen also leaves the kind and everything under it
  off the list.
- **One tree walker.** `src/lib/bills/kind-tree.ts`. Every screen that reads the tree uses it.
- **What "fits" means at depth:** the kind **and every group above it**. A supplier or account set up for a group covers
  everything under it, which is what the two-level version already meant. Setting up for a sub-type still does not offer
  its group. `accountFits` / `splitByKind` take the ancestor list (no screen calls them today; only their tests).
  The supplier list's kind filter matches every group above and everything below the chosen kind.
- **Subtotals are by every level, top group first.** The "by type" table has a row for each group and type, indented, each
  including what is under it, and the accordion nests the same way. Subtotalling only the immediate parent would have
  split one top group into several rows, and the accountant's ask was to put several groups under one.
- **The page walks the tree, but needs migration `0536_expense_kinds.sql`.** `bill_kinds` cannot be read with the expenses
  card (its select policy does not ask `reports.expenses`, 0305), so the brief's "the page can read it" was not so.
  `expense_kinds()` returns id, label and parent to `reports.expenses`, owned by `rls_definer` so shelter policies apply.
  Widening the table's policy was rejected: it would hand that card the whole row. `expense_report` is unchanged.
- **Both spreadsheets' group column** holds the whole path above the type, joined with " › ". Two levels read as before.
