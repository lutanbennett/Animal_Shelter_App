# Supplier locations: schema half (#slocn, migration 0510)

Lutan, 2026-12-09: *"a locations table that sits under the suppliers that we can then use for the bills"*. Evidence: 303 distinct
location strings in the shelter's 977 purchase rows are about 136 suppliers; `Mr. D.I.Y.` is written eleven ways for about five branches.

Step zero (2026-12-09): no `supplier_locations` in any migration or commit; `suppliers` (0335) has one address; `bill_accounts.supplier`
(0305, line 171) is `text not null` with no foreign key. Gap confirmed, built.

## What was created (0510)

`public.supplier_locations`: `id uuid pk`, `shelter_id uuid not null default current_shelter_id()`, `supplier_id uuid not null -> suppliers`,
`name text not null`, `branch_code text null`, `address text`, `map_url text` (same form check as suppliers), `phone text`, `notes text`,
`archived_at timestamptz`, `archived_by uuid`, `archive_reason text`, `created_at`. Unique `(supplier_id, lower(btrim(branch_code)))` where the
code is not null. Archived, never deleted (no delete policy, as suppliers). Audit trigger, 0392's three restrictive shelter policies.
`public.bill_accounts.supplier_location_id uuid null -> supplier_locations`.

Policies: read = the screens that already name a supplier (0338's set plus `bills.sites`, which the `bill_accounts` read policy holds);
write = `suppliers.directory`. No new card, no activity, no security definer function.

## Decision 1: the bill's link (deliverable 5)

**A nullable foreign key beside the text; both kept.** `bill_accounts.supplier` stays `not null` and is not touched. It is the only
record of where older bills came from until matched; dropping or nulling it would lose that. The app half sets `supplier_location_id`
as accounts are matched, and may stop requiring free text only once nothing is unmatched (a later migration, not this one).
Unmatched accounts keep working exactly as today.

## Decision 2: own or inherited contact details (deliverable 6)

**A location has its own `address`, `map_url` and `phone`, each nullable; null means inherit the supplier's.** Inherit at read time
(`coalesce(location.x, supplier.x)`), never copy, so a supplier's change reaches every branch that has not overridden it. Email, LINE, etc.
stay on the supplier (one account per chain). `branch_code` is the natural key and the thing receipts print.

## Decision 3: two ideas kept apart (deliverable 7)

A purchase's "location" is the **supplier's branch** (this table). A utility bill's "location" is the shelter's **own property**, which is
`premises` (`bill_accounts.premises_id`) and was not touched. A bill needs both. They are separate columns on purpose.

## Specification for the app half (nothing under `src/` was changed)

Every reader of `bill_accounts` selects `supplier` as text and builds a label; each should also read `supplier_location_id`, join
`supplier_locations(name, branch_code, supplier:suppliers(name))` and label as *Supplier, branch name (code)* when set, else the text:

- `src/app/bills/settings/actions.ts:93-125` `AccountInput` and the insert/update (:100-112): add `supplierLocationId`; write it; ask `bills.sites` as today.
- `src/app/bills/settings/page.tsx:24-40` select and row mapping; `src/app/bills/settings/BillsSettings.tsx:21` (`AccountRow`), `:208-222` the free-text supplier input becomes a supplier + branch picker, free text kept as fallback.
- `src/app/bills/page.tsx:94-98,124` account select and label.
- `src/app/bills/general/page.tsx:38,62` account select and label.
- `src/app/bills/utilities/page.tsx:43-46,60` account select and `accountLabel`.
- `src/lib/bills/import-load.ts:25-27,52` the history import (`#bcats`): match by `supplier_location_id`, not exact string equality.
- A branches screen under `src/app/management/suppliers/` (`page.tsx`, `actions.ts:100-112`, `SuppliersTable.tsx`): list, add, archive branches; asks `suppliers.directory` (the write policy's activity). Branch controls drawn only when `can(perms, "suppliers.directory", ...)`.
- `src/lib/permissions/` needs nothing: no new activity or card.
- Matching the 303 strings to ~136 suppliers is app/data work, not schema.
Release note: yes, in the app half.

## Proof

Dry-run and apply to dev both `ok`. `supabase/harness/supplier_locations.sql` (rolls back) proves, with `role=authenticated`/`anon` claims and an
`x-shelter-id` header so shelter policies really apply: shelter stamped from the header, duplicate branch code refused (case/space-insensitive),
null codes may repeat, a login holding `suppliers.directory` sees and writes only its shelter, the other shelter's header reads nothing, anon reads
nothing, a login with no card cannot insert, and a bill account keeps its text while pointing at a branch.
