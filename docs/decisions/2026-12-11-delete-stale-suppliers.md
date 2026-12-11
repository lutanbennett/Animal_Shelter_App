# Deleting stale supplier rows: a one-off script, not a delete button and not a temporary policy

**2026-12-11.** The production suppliers load (`#bbase`) left nine stale rows: two spelling duplicates
of names it created, four look-alikes Lutan then confirmed were the same businesses, and three whose
bills he remapped onto other suppliers. He asked for them **deleted rather than archived**, *"given
they were stale records"*, and then: *"Can we just adjust this temporarily to enable the delete and
then re-enable the policy"*.

## Suppliers are archived, never deleted — and that is still true

`0335` created `suppliers_delete_perm`. **`0338` dropped it on purpose**, with the comment *"Suppliers
are archived, never deleted (see above)."* With no delete policy, RLS refuses a delete for **every
login, Admin included** — Admin's bypass lives inside `has_permission()`, which only a policy ever
calls. The app offers create, update, archive and restore, and no delete.

**That decision stands.** This script does not change it, does not add a card, and adds no delete
path any user can reach.

## Why not temporarily re-add the policy

It was asked for directly, and it is the worse option:

- A policy is not scoped to nine rows. While it existed, **everyone holding `suppliers.directory`
  could delete any supplier**, and nothing would record that the window had been opened.
- It is two migrations, and the second one is the one somebody forgets. A permission that was meant to
  last ten minutes is exactly the shape of thing that is still there a year later.
- It is unnecessary. `0335` grants `all on suppliers to service_role`, and **the service role bypasses
  RLS**, so a script run by hand from a developer's machine can delete without any policy existing.

## What the script actually guards, because the policy was never the risk

Every foreign key to `suppliers` fires the same way for a service-role delete as for any other, and
**two of them lose data quietly**:

| Reference | On delete | What that means |
| --- | --- | --- |
| `supplier_locations.supplier_id` | no action | the delete is blocked; a branch holds the row |
| `shelter_friends.supplier_id` | **CASCADE** | **the friend or partner record is deleted with it** |
| `stock_receipts.supplier_id` | **SET NULL** | **the receipt silently forgets who supplied it** |
| `stock_deliveries.supplier_id` | **SET NULL** | the same |
| `merch_products`, `merch_supplier_emails`, `merch_order_parts` | RESTRICT | blocked |

The CASCADE matters here more than it looks: four of the rows in this very exercise turned out to be
**friends and partners rather than suppliers** (Lutan, 2026-12-11), so a careless delete of a
"supplier" is how a partner record disappears.

So the script **reads all seven references first and skips any row that has any of them.**
`--i-know-it-is-referenced` lets one through and prints what it is about to break. It is dry-run by
default and names every row it would remove.

## Two further refusals, and one of them is the important one

- **A name no row carries is skipped**, never guessed at.
- **A name carried by two rows is refused outright**, because that is the branch that decides *which*
  row goes, and picking either would be picking blind. This case is live right now: archiving the old
  `PetMart` and renaming the keeper to `PetMart` leaves two rows sharing the name.

## Why the decision half is its own module

`scripts/lib/stale-suppliers.mjs` holds `decide()` and `planFor()` with no database in them, so all
four verdicts — including the two-rows refusal — are proved by `scripts/stale-suppliers.test.mjs`
without a connection. The inline version could only have been exercised against whatever rows
happened to exist, and the two-rows case did not exist on dev: dev's only same-named pair belongs to
the tenancy canary's second shelter and is correctly filtered out by the shelter clause, so the first
attempt to test it passed for the wrong reason.

## The recovery route

`suppliers` carries the `audit_suppliers` trigger (`0335`), so `audit_log` keeps the whole deleted row
with the actor and the time. `stock_receipts`, `stock_deliveries` and `shelter_friends` are audited
too, so even a cascade or a null-ing is recorded. Reading any of it needs an Admin: `audit_log` is
Admin-only in RLS.
