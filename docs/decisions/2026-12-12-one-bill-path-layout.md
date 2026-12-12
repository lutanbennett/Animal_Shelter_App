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

## 2. Recorded then reviewed, and reject but keep

`bills_inbox` stays the holding table and gains: `supplier_id`, `delivery_id`, `bill_id` (set when
finalised), `rejected_at`, `rejected_by`, `reject_reason`. Today filing **deletes** the card; instead it is
kept and stamped. The queue is `bill_id is null and rejected_at is null`, so `bills/waiting.ts`,
`expense_waiting_count()` and the Bills page all change their filter. Photos move to the bill on finalising
and stay on the card when rejected.

A Bills card holder types straight into `bills`: final at once, no card. Anyone else writes only a card
(photo, amount, short note) and can never write `bills`. An unreviewed card is in no expense figure because
no report reads this table except the waiting count.

## 3. Stock received

`stock_receipts` is unchanged as the record of goods: it counts at once, and stocktakes, usage and
forecasts keep reading `quantity`. `stock_deliveries` stays as "what arrived together" (`supplier_id`,
`received_at`) and loses its money: `amount`, `bill_date`, `kind_id`, `premises_id`, `account_id`, and the
view `stock_delivery_totals`. An invoice entered while receiving creates a card with `delivery_id`; the
reviewer finalises it into a bill whose lines point at those receipts. A Bills card holder receiving stock
writes the bill at once.

`stock_receipts.cost` today feeds `item_latest_delivery_cost` and so the forecasts (`0199`, `0211`). Money
must live in one place: the view reads the line amount divided by the receipt quantity, non-voided bills
only, and `cost` is dropped after the cut-over. What a receiver types before review is question 4.
Described (non-stock) receipts stay as they are; promoting one to a medication or diet is unchanged.

## 4. Cards

Admin passes through `has_permission()` and needs no card. Today:

| Card | What it does now | After |
|---|---|---|
| `bills` | `maintenance.bills`, `maintenance.job_picker`, `bills.utilities`, `bills.general` | the one Bills card: one activity `bills.all`, plus `maintenance.job_picker` |
| `correct_bills` | `bills.correct` plus the two bill activities | keeps `bills.correct`, gains `bills.all` (question 3) |
| `bill_sites` | `bills.sites`: places, accounts, kinds | unchanged |
| `record_delivery` | `stock.delivery`: receive goods, type costs and the amount | receives goods and records a card; no longer writes money |
| `medical_records`, `book_clinic_visits`, `record_vet_care` | `medical.visits` edit: visit cost, match a card to a visit | enter the visit; money comes from bill lines |
| `view_expenses` | `reports.expenses` | unchanged |

`bills.utilities`, `bills.general` and `maintenance.bills` retire. `can_use_bills_inbox()` and
`canUseBills()` become: `bills.all`, or the activity for recording a card (question 2). Who holds
`bills` today gets the wider card; nothing else is granted by the migration. Every button asks the activity
its action asks.

## 5. Every reader of the old tables

Found by `git grep` over `src`, `scripts`, `worker` and the migrations on 2026-12-12. `worker` has none.

**Screens and actions:** `bills/page.tsx`, `BillsInbox.tsx`, `BillRowActions.tsx`, `actions.ts`,
`correct-actions.ts`, `name-actions.ts`, `general/page.tsx`, `utilities/page.tsx` + `actions.ts`,
`import/actions.ts`, `settings/page.tsx` + `actions.ts`; `api/bills/new/route.ts`;
`deliveries/page.tsx`, `actions.ts`, `promote-actions.ts`; `maintenance/bills-actions.ts`;
`management/expenses/page.tsx`, `management/stock-usage/page.tsx`, `management/suppliers/actions.ts`;
`UploadCentreSheet.tsx`, `upload-centre-actions.ts`; clinic visit edit and detail pages, `ClinicHub.tsx`,
the resident clinic-visits section (`clinic_visits.cost`).

**Libraries:** `bills/{access,import,import-load,kinds,utility,waiting}`, `maintenance/bills`,
`management/{delivery-lines,receipts-server,stock-receipts,stock-usage,stock,clinic-forecast}`, `units`,
`units-server`, `suppliers/{suppliers,locations,match-groups}`, `uploads/attach-older`,
`audit/recent-changes`, `permissions/{cards,catalogue,jobs,fixed-for-now}`, both dictionaries, the manual.

**Database:** `expense_report`, `expense_less_precise`, `expense_month_only`, `expense_waiting_count`;
`maintenance_job_cost`, `stock_delivery_totals`, `item_latest_delivery_cost`, `diet_forecast` and the
stocktake views; `bill_owner_can`, `record_attachment`, `can_use_bills_inbox`, `can_see_bill_catalogue`;
the stamp, cost-only, account and void triggers; `meter_readings.utility_bill_id` and its trigger; the
trial-wipe and shelter-seed functions (`0485`, `0416`).

**Scripts and checks:** `load-bills`, `load-bills-inbox`, `load-suppliers`, `bills-import-convert`,
`bills-refile-by-bill-date`, `bills-rekind-by-supplier`, `reset-uat-bills`, `reset-test-data`,
`delete-stale-suppliers`, `move-partner-friends`, `dev-fixtures`, `lib/{keep-and-clear,permission-probes,
readonly-checks,stale-suppliers,supplier-load}`, `check-{bills-delivery-lines,maintenance-bills-page,
pack-sizes,security-schema-fold,stock-receipts,unit-conversions,who-does-what}`,
`prove-bills-sites-schema`, `throwaway-clear-uat-stock`, and their tests.

## 6. Build order

No bills are loaded until the end, but other screens are in use on production, so each step switches its
screen and that screen's readers together and leaves `main` releasable.

| # | Step | Migration |
|---|---|---|
| 1 | Schema: owner type `bill` (its own file), then `bills`, `bill_lines`, `save_bill`, triggers, inbox columns, `unallocated` kind, `bills.all`. `expense_report` and its two siblings read old tables **and** the new ones. Prove the total rule in a rollback harness | yes |
| 2 | Bill entry and list: one screen with typed lines, replacing general and utility entry; correct, void, name; lookalike warning; meter readings move to a line | yes (`meter_readings.bill_line_id`) |
| 3 | Inbox: record, review, finalise, reject; `/api/bills/new`, upload centre, waiting counts, the recording card | yes (grants) |
| 4 | Receiving stock without money; latest cost read from lines | yes |
| 5 | Maintenance job bills and job cost from lines | yes |
| 6 | Vet costs: treatment lines, visit cost totals; move the few existing vet bills and visit costs by hand, then stop entering `clinic_visits.cost` (`orgcl` reconciliation) | yes (function) |
| 7 | Expense page, export and pivots over lines, one row per line | yes |
| 8 | Importer, converter and load scripts: one bill with one line each; reload UAT | no |
| 9 | Count what is left in the old tables on production (read-only), then drop them, the old activities and the dead checks | yes |

Then `blimp.7` (the description splitter) and the 977 load.

## 7. Questions only Lutan can answer

1. When you type a price on a bill line, does it include VAT? (Recommended: yes.)
2. Should photographing a bill for someone to review be its own card that you hand out? (Recommended: yes.)
3. Should correcting and voiding stay on the separate Correct bills card? (Recommended: yes.)
4. When stock is received, should the person still type prices for the reviewer to confirm? (Recommended: yes, and they count nowhere until reviewed.)
5. If part of a vet or utility bill is left over, may the Unallocated line name no animal or property? (Recommended: yes.)
6. Should people who can see medical visits still see what each visit cost? (Recommended: yes.)
7. Is "Treatments" the existing "Vet appointment" type under a new name? (Recommended: yes.)

## 8. The two streams running now

- **`bills-export` (#xlexp):** let it merge. Its Bills export reads `general_bills` and `utility_bills`
  (rewritten in step 2) and its Expenses export reads `expense_report` (step 7: a row becomes a line). The
  CSV helper in `lib/bills/export.ts` stays.
- **`supplier-kinds-app` (#skind):** let it merge. The supplier picker and `supplier_kinds` are what step 2
  uses to offer line types and type the Unallocated line. Its filtering in `BillsInbox` and `UtilityForm`
  is replaced by steps 2 and 3.
