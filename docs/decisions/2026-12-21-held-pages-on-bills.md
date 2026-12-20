# A held page is shown on every bill in the list (#nodoc t52)

2026-12-21. Step zero: `src/app/bills/list/page.tsx` asked `record_files_waiting` only for bills with no photo, first 40 (grep confirmed); no decision file or commit had changed it. No migration.

## What was built
- `src/lib/bills/held-pages.ts` (`heldPagesByBill`): asks nothing while the shelter's storage is usable (`photoStorage()`, the same answer the layout uses). Held files only exist while Drive is not connected and are filed when it returns, so a connected shelter pays no calls and a reconnected one loses the line with the next load.
- While storage is not usable, **every** bill drawn is asked (the list is already capped at 100 by `SHOWN`), in batches of 25, so no bill past a limit looks as if nothing is held. The old cap of 40 is gone.
- A login's own read check still decides: `record_files_waiting('bill')` answers 0 unless the login holds `bills.all` or `reports.expenses`; the page already asks `bills.all`. No file name is shown, only a count. Nothing is offered by the line.

## What a non-Admin can learn without a database change
`held_files_summary()` answers only Admin, so there is no cheap "anything held?" probe for other logins. The gate is therefore the storage state, which every login already sees (upload buttons grey out). A bill's count is still the database's answer for that bill.

## Payment slips
A slip cannot be held: the bill upload route refuses `purpose=payment_slip` while holding (`#hldrs t4`), so a held count is only ever pages.

## Known limit
The storage probe answers "usable" if Google takes more than 3 s (`PROBE_TIMEOUT_MS`), cached for a minute, so in a slow minute the line can be missing until the next probe. That is the probe's documented design ("a passing fault does not grey out the app"); changing it is not this task.

## The other lists (reported, not changed)
| Screen | Held page shown? |
| --- | --- |
| Bills waiting card (`BillsInbox`) | yes (`heldPhotos`) |
| Maintenance job, vet visit page, resident photos, blood-test and procedure lists | yes (own `record_files_waiting` calls) |
| Bills list, bill with pages | **now yes** |
| Receipts (expense report rows), vet-visit list rows | not checked per row; one call per row is the same pattern, left for the planner to judge |
