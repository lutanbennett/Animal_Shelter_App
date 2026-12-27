# What each receipt says: the store, and how the full read is run (#rcsim t1)

**Store (0649).** `attachment_texts`, one row per bill receipt (`attachments` owner `bill`, purpose `bill`): text, phones,
shop names, each marked `extracted` or `typed`, plus the model and time of the reading. A database trigger keeps a typed
value against any later extraction. Read asks `bills.all`, what reading a bill asks. No login can write; there is no
screen that types into it yet, and one would need its own migration. The attachment table also lets a login read a bill
photo from a visit it may open; that route does not reach this text.

**Supplier clues.** No new columns. `suppliers`, `supplier_locations.phone` and `supplier_payees` hold what a person typed
or a slip taught, with one phone each or payee names only. The clues a receipt prints are derived instead, in the view
`supplier_receipt_clues` (supplier, phone or shop name, how many bills carry it), so they cannot go stale or overwrite
anyone's entry.

**Audit.** The table is audited like the others, so the audit log (Admin only) holds a copy of each text.

## Running the full read (not done in this change)

A Claude session on spare usage, in the main checkout, in batches of about 25:

1. `node scripts/load-receipt-texts.mjs --env production --list 25 --out <scratchpad>/work.json` lists receipts not yet read
   (attachment id, Drive file id, file name). Slips, voided bills and anything naming a salary are left out.
2. For each, fetch the file from the shelter's Drive by its id (`scripts/lib/shelter-drive.mjs`), into the scratchpad, and
   read it. If it is a bank slip or a salary slip, record only `"type": "bank_slip"` or `"salary_slip"`.
3. Write `[{attachment_id, text, phones, shop_names}]` to the scratchpad. Text as printed, Thai included; phones and shop
   names only as printed, never guessed.
4. Run `--env production --in <file> --model <model>` (dry run), then the same with `--apply`.

A skipped slip has no row, so `--list` offers it again: after step 4, a run that lists only skipped files is finished.

**Never in the repository, which is public:** worklists, images and texts stay in the scratchpad. The loader refuses a file
inside the checkout other than `.local/`.
