# Learned names schema (`#lrnnm` t2, migration 0602)

The schema half of `docs/decisions/2026-12-20-learned-names-design.md` (section 8). Nothing in `src/` reads it yet. This file is the specification for t4 (the animals half).

## What exists

- **`learned_name_key(text)`**: the tidy rule. NFC, zero-width characters removed (U+200B/C/D, U+2060, U+FEFF), whitespace runs collapsed to one space, surrounding punctuation and spaces stripped, case-folded. Thai and English are tidied alike and never folded together. Immutable. Exact match on this key is the only automatic match. A TypeScript twin is still to be written by whoever first reads it, tested against the same cases (the harness has two).
- **`resident_names`**: `id`, `shelter_id` (default `current_shelter_id()`), `printed_name`, `resident_id` (real FK, `on delete cascade`), `source` (`typed` | `learned`), `note`, `created_by` (set null when the login goes), `created_at`. Unique on (`shelter_id`, `learned_name_key(printed_name)`, `resident_id`): one name per animal, but one name may point at several animals (t4 must turn that into a question, never a pick).
- **`stock_item_names`**: same columns, but the target follows `stock_receipts` (0096): `item_kind` (`medication` | `diet_type`) with `medication_id` / `diet_type_id`, exactly one set (check), both real FKs with cascade. There is no single stock-item table, hence two keys. Unique per shelter on the tidied name plus each target (two partial indexes).
- **`remembered_names`** (view, `security_invoker`): `kind` (`supplier` | `resident` | `stock_item`), `id`, `shelter_id`, `printed_name`, `record_id`, `record_label` (the record's own name), `source`, `created_at`, `writing_activity` (the activity that writes, and so deletes, that kind), `differs_from_record` (tidied printed name differs from the tidied record name). Supplier rows exclude processors. Each branch is filtered by its own table's policies, so a login sees only the kinds it may read. Deceased marking and "not the current name" are for the page to derive from `record_id`.
- `supplier_payees` is untouched.

## Who may read and write (by the activity the record's own save asks)

| Table | Read | Insert / update / delete | Source of the activity |
|---|---|---|---|
| `resident_names` | `resident.record` (read) | `resident.record` (edit) | `can(perms, "resident.record")` in `src/app/residents/[id]/edit/page.tsx`; the residents policies in 0144 ask the same |
| `stock_item_names` | `stock.delivery` or `stock.purchasing` | the same two | the design's section 7 |
| `supplier_payees` | as 0573 | `suppliers.directory` | unchanged |

Every table also has the restrictive per-shelter policies of 0392/0573, an audit trigger, no anon grant, and the `rls_definer` policy where that role exists. The view has no anon or write grants. No new card or activity.

## For t4

Insert with `source = 'learned'` only on a person's confirmed correction; never update a row; treat `23505` (already held) as success; read the writing activity from the action, not the label. Two animals for one tidied name: ask, showing both. The page's Delete is drawn when `can(perms, <writing_activity>)`.

## Proof

`supabase/harness/0602_learned_names_harness.sql` (run with `node scripts/run-harness.mjs`, ends in `HARNESS OK 0602`): tidy rule; a second row for the same tidied name and record is refused (resident and stock); the same name on another shelter is allowed; a stock row with no item is refused; anon (claims `role=anon`) is refused on all three relations; an admin login sent to shelter B's header reads none of shelter A's rows in either table or the view. Not asserted here, left to t4: a login without the card (policies copy the 0573 shape), merge re-pointing (no merge function touches these tables yet).
