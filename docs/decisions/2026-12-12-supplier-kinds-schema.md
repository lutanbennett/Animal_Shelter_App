# Supplier kinds: the schema half of #skind (2026-12-12)

`0523_supplier_kinds.sql` adds `supplier_kinds`, one row per supplier and bill kind. Nothing reads it yet.

- **A declaration is a hint, not a filter, for the app half.** A supplier with matching kinds is listed first;
  everyone else stays reachable under #2296's "Set up for another kind of bill" group. A supplier with no rows
  has not said, and counts as every kind. The schema does not foreclose a filter: it only records the fact.
- **Join table**, so a kind is a real foreign key. `unique (supplier_id, kind_id)`.
- **Same shelter is enforced by composite foreign keys** `(supplier_id, shelter_id)` and `(kind_id, shelter_id)`,
  because a plain foreign key check ignores row security. They need a unique `(id, shelter_id)` on each parent.
- **Both cascade.** A declaration means nothing without its supplier or kind, and under a hint model losing one
  only widens the list. Suppliers and kinds are normally archived, so this is for wipes and hard deletes.
- **Policies** follow `0510`: read for the screens that already name a supplier, insert and delete on
  `suppliers.directory`. No update: a declaration is added or removed. No new card.
- **Kinds are not inherited here.** Whether declaring "Utilities" covers its child kinds is the app half's call;
  `BillsInbox` already treats a parent kind as matching its children for accounts.

## Found, not fixed

`0369_merch_shop_schema.sql` recreated `suppliers_select_perm` and `suppliers_update_perm` from `0335`'s text,
undoing `0338`. Measured on dev, 2026-12-12: neither policy asks `suppliers.directory`; update asks
`contacts.directory` or `merch.manage`. So the Suppliers card alone does not let a login edit a supplier, and
does not by itself let it read one. Needs its own migration. Until then a login holding only the Suppliers card
could write `supplier_kinds` but not see the supplier.
