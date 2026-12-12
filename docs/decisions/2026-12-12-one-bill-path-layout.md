# One bill path: table layout and build order (#bdsln)

2026-12-12. Layout only: no migration, no `src/` change. The behaviour is the DESIGN DECIDED block on
`#bdsln` and is not re-opened here. Anything that block does not settle is in section 7, as a question.

## 1. The tables

### Recommendation: a new `bills` table, not a widened `general_bills`

`general_bills` puts the kind, the place and the account on the bill (`0305`). In the decided shape those
belong to lines. No bills are loaded until this is built and the old paths need not keep working, so a new
table costs nothing now, and widening would leave columns that mean the wrong thing under a wrong name.
UAT holds the 977 rehearsal bills; reload them after the cut-over (`scripts/reset-uat-bills.mjs`, rewritten).

### `bills` (the header)

| Column | Note |
|---|---|
| `id`, `shelter_id` | `unique (id, shelter_id)` for the lines' composite key |
| `supplier_id` | real key to `suppliers (id, shelter_id)`; null only when the receipt names nobody. This is also `#expac`'s supplier task |
| `supplier_location_id` | the branch (`0510`), optional |
| `no_name_on_receipt` | as `0517` |
| `bill_date`, `date_precision`, `bill_period` | as `0511`, same check |
| `amount numeric(12,2) not null, >= 0` | the gross, as printed |
| `vat_amount` | as `0519`, `<= amount` |
| `note`, `added_by`, `created_at` | |
| `correction_reason`, `voided_at/by`, `void_reason`, `duplicate_of` | as `0519`/`0520`, with `bills_void_once` |

Every row in `bills` is final. Unreviewed and rejected entries never reach it (section 2), so no report
has to remember a status filter.

### `bill_lines`

| Column | Note |
|---|---|
| `id`, `shelter_id`, `bill_id` | `(bill_id, shelter_id)` references `bills`, cascade; `position` for order |
| `kind_id not null` | `bill_kinds`; drives what the line asks for |
| `description` | free words; "Unallocated" on the remainder line |
| `amount numeric(12,2)` | null = not priced, 0 = free |
| `vat_amount` | optional, `<= amount` |
| `is_unallocated boolean` | set only by the save function |
| `premises_id` | required on a utility line, optional elsewhere (general bills carry a place today) |
| `account_id` | `bill_accounts`: the meter or account. Keeps `bill_account_premises_in_step` |
| `covers_month` | utility lines |
| `stock_receipt_id` | the goods this line paid for; unique, one line per receipt |
| `maintenance_id` | optional job |
| `resident_id` | required on a treatment line |
| `clinic_visit_id` | optional; its resident must equal `resident_id` |

At most one of `stock_receipt_id`, `maintenance_id`, `resident_id`, `account_id` is set. A line with none
is just a description. A "delivery" is not a kind of bill: the lines point at the goods received.

### How the total rule is enforced

- One function, `save_bill(header, lines)`, is the only writer (the app cannot hold a transaction across
  requests). It refuses lines totalling more than the bill, and when they total less it adds the
  Unallocated line: the supplier's kind if `supplier_kinds` gives exactly one, otherwise a seeded
  `unallocated` kind, hidden from pickers. It replaces all lines together.
- A deferred constraint trigger on `bill_lines` and `bills.amount` asserts at commit: at least one line, and
  `sum(coalesce(amount, 0)) = bills.amount`. A check constraint cannot span rows; this also stops any script
  that writes around the function.
- The line's own rules (utility names a property, treatment names a resident) are a trigger, because they
  depend on the kind. The Unallocated line is exempt (question 5).

### Row rules

Both tables: restrictive `shelter_scope_*` policies, `definer_all`, `record_audit()`, as `0523`.
`bills` and `bill_lines` read and insert ask the Bills activity; update and void also ask `bills.correct`.
Vet-cost readers (`medical.visits`) do not read bills; a definer function returns each visit's line
amounts, voided bills excluded (question 6). Photos hang on a new attachment owner type `bill`.
