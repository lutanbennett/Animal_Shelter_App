# List fixes (2026-12-20)

- **Ticking at phone width (#rsslo t5): the test missed, the app is not at fault.** The Residents list draws its tick boxes only from the `md`
  breakpoint (768 px) up, on purpose (the comment above the table says phones pick residents from the forms). At 390 px there is no box
  (21 in the page, 0 visible), so a test cannot tick one. From 800 px the tick, untick, select all and Export with two ticked all work.
  Only change: the box sits in a 44 px label, so a tablet finger need not hit a 16 px square; a label is still left alone by the row click.
- **Each add-file button followed (#nodoc t50).** Driven as a login holding exactly the card that draws it. Bill, clinic visit: the page opens and
  the file control is there. Blood test and photo went to the resident's overview, one more tap away from the place that takes the file, so
  they now go straight to `/residents/<id>/blood-tests#blood-test-<id>` and `/residents/<id>/photos`; the blood test row gained an `id`.
  The bill button also asks `bills.all`, which the page it opens asks, so it is never drawn and then refused.
- **An old bill.** All bills lists the newest 100, so `#bill-<id>` could name a bill that is not there. The link now carries `?bill=<id>`; the
  page reads that one bill under the same policies and shows it first when it is not among those listed. Dev has under 100 bills, so this was
  proved with a search that matches nothing: bill absent without `?bill=`, present with it.
- **Search box (#nodoc t51).** It takes its own row below 640 px (358 px at 390, English and Thai, no sideways scroll).
