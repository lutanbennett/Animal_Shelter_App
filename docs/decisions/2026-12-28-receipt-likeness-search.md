# How receipts are compared (#rcsim t2)

`suggestFromReceipt()` (`src/lib/bills/suggest-from-receipt.ts`) reads with the caller's own session; the ranking is the pure
`rankReceipts()` (`receipt-likeness.ts`). No screen calls it yet (t4). No migration: every text is read and compared in memory,
which is fine for about 1,100 receipts. If it gets slow, narrow by phone and name in the database first.

- **Order:** a phone (100) beats a shop name (10), which beats words (0 to 1). A supplier scores as its best receipt.
- **Phones:** digits only, `+66` read as `0`. A stored phone also counts when it is printed anywhere in the new text.
- **Names:** equal after dropping case, spaces and punctuation, or (5 characters and up) printed inside the new text.
- **Words:** split with `Intl.Segmenter` (Thai has no spaces), numbers dropped, rare words weighing more. Below 0.2 they
  suggest nobody: offering nothing is better than a guess.
- **A phone or name on more than 2 suppliers' receipts is ignored.** It is likely the shelter's own number or a landlord's.
- **Bill type and split** come from the matching receipts' bill lines: the share each kind takes, one vote a bill.

The thresholds (0.2, 2 suppliers) are first guesses that t3's test on 200 bills should check. That test passes
`excludeBillIds` so a bill does not find itself.

Built ahead of t1 (reading the real receipts), with the planner's agreement: dev holds only invented samples, all of one supplier.
