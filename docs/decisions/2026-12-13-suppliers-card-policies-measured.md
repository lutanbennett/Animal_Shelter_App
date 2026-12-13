# What the Suppliers card can actually do (#sdcrd, dev, 2026-12-13)

Findings and a proposed change for task t2. **No migration and no `src/` change here. Production is not measured.**

## Cause

`0369_merch_shop_schema.sql` rewrote `suppliers_select_perm` and `suppliers_update_perm` from the **0335** text, not 0338's.
It dropped `suppliers.directory` from both and put `contacts.directory` back into both. No later migration touched either
(checked in the files and in dev's `pg_policies`). `suppliers_insert_perm` still asks `suppliers.directory`.
`docs/decisions/2026-11-13-merch-shop-schema.md` says insert asks `contacts.*`; that is wrong.

The other supplier tables are right: `supplier_locations` (0510) and `supplier_kinds` (0523) ask `suppliers.directory`.
`bill_kinds` (0305) does not, so the card alone gets no "kinds of bill" picker or filter.

## Measured: a login holding exactly the `suppliers` card

Headless Chrome on the screens, and the same login's token against the API, read back with the service role.

| What | Result |
|---|---|
| Suppliers list, with and without archived | Opens, "No suppliers yet" (select returns 0 rows) |
| Supplier page `/suppliers/<id>` | 404 |
| Branches page | 404 |
| **Add supplier** (pressed) | Refused: "new row violates row-level security policy". Nothing saved |
| Insert with no `returning` (API) | Saved. So it is the missing **read** that refuses the press |
| Update a supplier (API) | 0 rows |
| `supplier_locations`: read, insert, update | All allowed |
| `supplier_kinds`: read, delete, insert | Allowed by policy (the insert stopped at a foreign key: my test kind, not access) |
| `bill_kinds`, `shelter_friends` | 0 rows (neither policy asks `suppliers.directory`) |

With `suppliers` + `record_delivery` (a read, no update): the row draws; **Edit → Save** says "That supplier isn't there
any more" and **Archive** leaves the row unarchived. Both are offered and refused.
With `suppliers` + `contacts`: Edit → Save works, only because `contacts.directory` is in the update policy.

## Every control, and whether the database allows it

"Alone" is the `suppliers` card and nothing else. Every supplier action asks `suppliers.directory` at edit.

| Control | Its action asks | Database needs | Alone |
|---|---|---|---|
| New supplier / Add supplier | `suppliers.directory` edit | insert, plus select on the returned row | **Refused** |
| Add Shelter Friend button | `friends.manage` (not drawn) | not asked | n/a |
| Row Edit, Save (includes delivery method) | `suppliers.directory` edit | select and update | **Not drawn** (no rows); refused if another card shows the row |
| Archive, Restore (list and supplier page) | `suppliers.directory` edit | select and update | **Not drawn**; refused as above |
| Branches link, Add branch, archive branch | `suppliers.directory` edit | select on `suppliers` for the page; `supplier_locations` policies | **Page 404**; table writes allowed |
| Kinds picker and filter | `suppliers.directory` edit | select `bill_kinds`; `supplier_kinds` policies | **Not drawn** |
| Search, show archived | read only | select | Works, over an empty list |

## Which cards can read or update a supplier today

- **Read:** `record_delivery`, `do_purchasing`, `bills`, `correct_bills`, `view_contacts`, `publish_shelter_friends`,
  `contacts`, `run_merch_shop`, and `residents` (it grants `contacts.directory` read).
- **Update:** `contacts` and `run_merch_shop`, neither of which has a screen that edits a supplier: the API only.
- **`suppliers`:** neither.

## Proposed for t2 (one migration)

```
suppliers_select_perm using:
  suppliers.directory (read), stock.delivery, stock.purchasing, bills.general, bills.utilities,
  maintenance.bills, friends.manage, friends.view, merch.manage (read)
suppliers_update_perm using and with check:
  suppliers.directory
```

- **Drop `contacts.directory` from both.** 0338 removed it on purpose and no contacts screen reads `suppliers`.
- **Keep `merch.manage` read:** the shop pages read a supplier's name, email and delivery method.
- **Drop `merch.manage` from update** (recommended). No shop code writes `suppliers`; the delivery method is saved by
  the supplier screen, which asks `suppliers.directory`, and has one possible value. The policy cannot limit columns, so
  keeping it lets the shop card rewrite any supplier. If t2 keeps it, say why.
- **Check production first:** a role holding `contacts` or `residents` without `suppliers` loses what 0369 gave back.
- **`bill_kinds`:** whether its select policy should also ask `suppliers.directory` (read) is the same kind of gap. Put it
  in the same migration.
- **Not part of this:** `publish_shelter_friends` alone cannot use the wizard's "new business" supplier path, because insert
  asks `suppliers.directory`. That has been so since 0338.

## What is left of t1

Production only, from the main checkout: read `pg_policies` for `suppliers` and `bill_kinds`, and which cards each role
holds. `bill-receiving` owns the stock and bills files: if it changes which screens read `suppliers`, re-check the read list.
