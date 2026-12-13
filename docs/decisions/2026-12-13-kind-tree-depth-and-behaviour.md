# Bill kinds nest to any depth, and a kind's behaviour is stored on it (#kmove t1)

Lutan settled both on 2026-12-12 (see `docs/backlog.md` `#kmove`). Schema half: `0535_bill_kind_tree_behaviour.sql`.

- `bill_kinds.behaviour` (`visit`, `delivery`, `job`, `utility`, `general`; not null). Back-filled with what `tailoringOf()`
  answered before: the kind's own known key, else the nearest known ancestor's, else general.
- **Utilities is `utility`, not `general`.** The task's list can be read as putting it in the general group; the code had
  `utility`, and `general` would have dropped the property rule from all six utility types.
- **A trigger (`bill_kinds_a_tree`) fills a missing behaviour on insert** (known key, else parent's, else general), so
  `seed_shelter_defaults` and the app already deployed keep working with no change. It only ever acts at creation.
- **The same trigger refuses a loop** (`bill.kind_cycle`: itself, or under its own descendant) and a parent that is not
  this shelter's (`bill.kind_parent_unknown`). Moves in one shelter take an advisory lock so two cannot make a loop together.
- **No depth limit.** Nothing that decides a form walks the tree any more.
- **`bill_lines_rules` and `lineShape()` read behaviour, not the parent's key.** Otherwise moving a kind under Utilities
  would still have changed what it asks. The vet rule stays on the kind's own key `vet_appointment`: a move cannot change
  a key, and widening it to `visit` would refuse edits to existing child-kind lines.
- `addKind` takes any existing parent and an optional `behaviour`. The form does not send one yet (`kmove.t4`).

## Found, not done here (kmove t2/t3/t4)

- `expense_report` / `expense_month_only` (0534) do not break at three levels, but return only the immediate parent's
  label. t3 needs a recursive walk (the root or the whole path) before it can subtotal by group.
- These still handle two levels only, and nothing in the screens can yet make a third: the Settings list and its Under
  picker (`BillsSettings.tsx`, grandchildren are not listed), `loadSupplierKindOptions` (drops grandchildren),
  `kindsForSupplier` and `accountFits` (match the kind and its immediate parent), the bills export's `parentType` column.
