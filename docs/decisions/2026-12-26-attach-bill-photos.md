# Attaching the matched receipt photos to bills already loaded (#blimp t67)

**2026-12-26.** The bill loader creates bills only, so production's bills show no image. `scripts/attach-bill-photos.mjs` attaches; it never creates a bill.

- **Finding a bill.** Nothing on a bill records its spreadsheet row, so a photo's bill is found the way the importer's own "already there" check finds one: the date and amount of the import row(s) behind that sheet bill (`import.csv.rows.csv` maps sheet bill to import rows, so a split page, 597 and 597.2, reaches every bill it was split into). Date and amount that name **no** bill, or **more than one**, are reported (`noBillFound`, `ambiguous`) and left: nothing is guessed. Logic is pure in `scripts/lib/bill-photo-match.mjs` with a test.
- **Where the file goes.** Through `scripts/lib/shelter-drive.mjs` (the shelter's own Drive account), into `Finances/Bills/<yyyy>/<yyyy-mm>` by the bill's own date, named by the app's `uploadFileName` ("yymmdd - Bill - original name"), and recorded as an `attachments` row (owner_type bill, purpose bill, date_taken only when the day is known), the same fields `record_attachment` writes. A failed row trashes the uploaded file. It does not use `load-bills-inbox.mjs`'s path (old Google account).
- **Idempotent.** A bill that already holds a bill photo of that original name is `alreadyAttached` and gets nothing (proved on UAT: second run, 3 already attached, 0 to attach).
- **'Matched' to 'Done'.** With `--apply` a photo file moves into a `Done` folder beside its own folder only when every bill it belongs to holds it. A dry run moves nothing.
- **Production dry run, 2026-12-26 (counts):** 835 photos; would attach 735 (per bill); no bill found 98; ambiguous 21; photo missing 0. The 98 are mostly bills not in production yet (the held-back load); the 21 are bills identical in date and amount.
- **UAT:** its shelter's recorded Drive root was production's (the refresh carries it, "found, not fixed" in `2026-12-18-uat-refresh-blank-drive-ids.md`) and neither it nor UAT's env root opens with UAT's Drive account. For the proof, UAT's `lanna` root was set to the account's own `UAT` folder. A UAT refresh will overwrite it again.
- **Novel receipts for bills 984843-984847:** not in the matching file, so not covered; left.

## Direct mode: the electricity, water and held-back photos (#blimp t72, 2026-12-26)

- **Why a mode, not a new script.** Those loads have no "rows" file. But their photos sit in the matches file's `Pending` folder with their own **bill date and amount**, so `--direct` finds the bill by that date and amount alone (same index, same "exactly one or leave it" rule as before). Matching, upload, attachments row and Done-folder move are the same code.
- **Held bills not loaded yet** have no bill to fit, so they come out as "no bill fits" and are left; a later run picks them up once loaded. **Voided bills** are never in the index (`voided_at is null`), so a voided copy cannot receive a photo.
- **`--unmatched-list <file>`** writes the photos placed on no bill or several, with the receipt's date, amount, shop and the reason. The path must contain `PERSONAL-DATA`; it goes under the main checkout's `.local/`, never git. It works in both modes (so the 91 matched photos that could not be placed can be listed).
- **Novel files (Receipt.pdf, expenses-SUA1GIGI1TIA.pdf): not built.** Bills carry no invoice-number column to find "984843 to 984847" by, and the tool uploads JPEGs only. Needs Lutan to name the bills, then a small explicit attach. Left on t72.
