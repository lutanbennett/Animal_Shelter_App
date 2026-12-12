# #dtreq: the required-and-empty date rule applied (2026-12-12)

Lutan, 2026-12-10: a date field is required and starts empty; only a resident photo's date defaults to today.

**Applied (A):** All 23 rows of the audit's section A (24 inputs: the hand-over has a start and an end), none skipped. Intake, edit-resident move, move, death, hospital send (blank unless a linked visit gives the date), hospital return, rehome, return-to-shelter, adoption update, immunization, weight, blood test, procedure, prescription (the four clinical forms keep the linked visit's date, otherwise blank), diet, delivery, donation, outing (also made `required`: the server already refused empty), recurring job, hand-over range (start/end, now required), meme share, reel share, reel upload.
**(B):** Event date, Project date (OptionalDateInput replaced by required DateInput; save refuses empty) and Maintenance-bill date (required in form, checked before save, refused by `addJobBill`).
**(D):** `maintenance/bills-actions.ts` no longer turns an empty date into today. `bills/actions.ts` (#bdate) untouched.
**Judgement calls:** reel batch upload still sends today to create the reel (the server needs a date at upload); each row's date box starts empty and an untouched row keeps that upload-time date. Existing project folders with no date must now be given one the next time their info card is saved.
**Not touched:** section C (waits for Lutan), resident photo dates, `src/lib/bills/`, suppliers.
