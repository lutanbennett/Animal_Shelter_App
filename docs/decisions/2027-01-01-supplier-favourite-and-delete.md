# Supplier favourite and delete: the database half, and the specification for spfav-picker

`#spfav` t1, migration `0685_supplier_favourite_and_delete.sql`. No `src/` code reads it yet.

## Specification

**Favourite.** `suppliers.is_favourite boolean not null default false`. One shared mark for the shelter. It orders lists only: it is
in no select policy and never decides who sees a supplier or saves a bill.

- Set it with a plain update: `supabase.from("suppliers").update({ is_favourite: true }).eq("id", id).select("id")`.
- Show the star to `can(perms, "suppliers.directory", "edit")` (Admin included). Anyone else changing it, the Contacts card included,
  gets error message `suppliers.favourite_not_allowed` (code `42501`). A login with no update policy at all changes **0 rows** with no
  error, so read back what `.select()` returns.

**Delete.** `supabase.from("suppliers").delete().eq("id", id).select("id")`, same card.

- 0 rows and no error: not allowed, or not this shelter's.
- Refused because records use it: message `suppliers.delete_blocked`, code `23503`, `details` like `bills=3,deliveries=1`.
- To say what is linked **before** asking: `supabase.rpc("supplier_delete_blockers", { p_id })` returns `{ kind, n }` rows, empty when
  it can be deleted. It raises `suppliers.delete_not_allowed` without the card. The counts include records the login cannot itself read.
- Archive is the fallback when blocked, as today.

| `kind` | Blocks because |
|---|---|
| `bills` | bills from it |
| `bill_accounts` | a bill account points at one of its branches |
| `inbox_waiting` | Bills inbox cards waiting for review (not rejected, not yet a bill) |
| `held_files_waiting` | held emailed files not yet filed |
| `deliveries`, `stock_receipts` | goods received |
| `clinic_visits`, `bulk_appointments` | vet visits |
| `shop_products`, `shop_order_parts`, `supplier_emails` | merch shop |
| `shelter_friend` | it is listed as a Shelter Friend (take that off first) |

**Goes with it:** types, vet details, doctor links, branches, remembered payee names. A rejected inbox card, a card already made into a
bill under another supplier, and a filed held file are kept and lose the link.

## Choices

- **A trigger for the favourite, not a function.** It guards every write path and the screen keeps using a plain update.
  `suppliers_update_perm` also admits `clinics.list` on vets, so a row policy cannot make the difference.
- **A trigger for delete as well as the policy.** Deliveries, receipts and inbox cards are `ON DELETE SET NULL`, so the foreign keys
  alone would detach real records silently. It applies to the service role and scripts too.
- **`supplier_delete_blockers` is security definer** (owned by `rls_definer`), because a Suppliers card holder need not be able to read
  bills or visits and an invisible record must still block. It returns counts only, for the caller's shelter, behind the card.
- **Shelter Friend blocks** although its foreign key cascades: it is a public website entry somebody made, not the supplier's own detail.
- **Branches and payee names** changed from no action to `ON DELETE CASCADE`.
- **Not covered:** `bill_accounts.supplier` is free text. An account that only types the supplier's name, with no branch link, does not
  block; there is no key to follow.
- **Scripts that delete suppliers** (`delete-stale-suppliers`, `move-partner-friends`, `reset-uat-bills`) meet the same trigger: one with
  a record in the table above now rolls back where it used to detach it. So `delete-stale-suppliers --i-know-it-is-referenced` no longer
  forces a referenced supplier through. Found, not changed.
