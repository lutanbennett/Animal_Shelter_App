# The bills upload makes vet visits, narrowly (#blimp t33, t34)

Lutan, plan of 2026-12-19. Builds on `2026-12-13-upload-mapping.md` (the rule), `2026-12-13-bill-vet.md`, `2026-12-14-vet-invoice-reentry.md`.

## t33: which animals the unmatched and ambiguous names are (settled: option a)

Only a unique match gets an animal. A name that fits two or more residents, or none, loads as a bill with no animal. No sheet of names is
made. A resident code in the lines file (below) is how a person resolves one by hand, one row at a time.

## t34: `--visits` on `scripts/load-bills.mjs`

Opt-in. Without the flag the loader's SQL and counts are byte-for-byte what they were (`visitSql` returns empty text; the dry-run adds no keys).
The pure half is `scripts/lib/bills-visits.mjs` (tests: `scripts/bills-visits.test.mjs`).

A row makes ONE completed visit at 11:00 (Bangkok) on the bill's day, `clinic_id` = the bill's supplier, when ALL hold:

1. it is a Vet appointment row (the loader's "remainder" row) and no line of it is a Deposit;
2. the supplier is a clinic (`suppliers.is_clinic`);
3. the date has day precision and is not in the future;
4. exactly one animal: a **resident code** on the row (`resident_code` column of the lines file, via `LINE_OPTIONAL_COLUMNS`) wins; else the
   one resident name found as a whole word in the row's description, held by exactly one resident. Two different names, or one name on two
   residents, or none = no visit;
5. the resident is not deceased. A bill dated **after** the death is the wrong animal (`afterDeath`). A bill dated before it would be right, but
   `enforce_deceased_lock` refuses ANY new visit on a deceased record, so it is counted as `residentDeceasedRecordLocked` and not made. I did
   not set `app.deceased_lock_bypass`: a safety lock is not mine to open for a history load. **If Lutan wants those 9-ish animals' visits, that
   is his call, as a separate step.**
6. the money stays on the bill line. The visit has no cost; the bill's (unallocated, retyped) line gets `resident_id` and `clinic_visit_id`.

A resident code matching no resident **stops the load** and names the row number(s) only.

## The visit-already-there rule (for `#obvst.t2`)

Looked at by resident + Bangkok day, live visits only (not archived, not cancelled):

- **none** → create.
- **exactly one**, with no clinic or the same clinic → **attach**: the bill line is pointed at it; the visit itself is not touched. Chosen
  over "leave alone" because the money would otherwise sit on no visit, and a same-animal same-day clinic receipt is the same event. This is
  also what `#obvst.t2` needs: whichever document arrives second attaches to the visit the first recorded.
- **one at another clinic**, or **more than one** → leave alone, no link (`visitThatDayAtAnotherClinic`, `severalVisitsThatDay`). A wrong link
  is a false record; a missing one is a gap.
- Two receipts in one load for the same animal and day: the first creates, the second attaches (the planner simulates the first).
  The attach is looked up at run time in SQL, so the order inside the transaction does not matter.

## What the dry run prints

Counts only: `visitsToCreate`, `visitsToAttachTo`, `vetRowsConsidered`, and `noVisitBecause` by reason. No name, amount or description.

## Proof

Dev, one transaction ending in a deliberate `raise exception` (so everything rolled back), made-up bill rows against dev's own residents:
3 receipts for 2 animals (one animal twice) → 2 visits, all 11:00 completed, 3 bill lines naming a visit, the twice-receipted animal has 1 visit;
a non-clinic supplier and no-animal rows made none. After the rollback 0 rows were left. Nothing was written to UAT or production.

## Not done / found

- Rows with split lines (t38) are not touched: a split bill's lines have no animal yet.
- Whether every clinic is flagged `is_clinic` where this will be loaded could not be read from here. Ask: the loader's own dry run with `--visits`
  prints `noVisitBecause.supplierNotAClinic`; or `select name from suppliers where shelter_id = <lanna> and not is_clinic` and read the list for vets.
