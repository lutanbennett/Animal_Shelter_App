# 756 receipt photos were filed one bill off, and moved back (#blimp t67)

**2026-12-27.** Every photo that the "matched" run of `scripts/attach-bill-photos.mjs` attached on production on 2026-12-25 sat on the wrong bill: the next one down the spreadsheet.
Lutan sent a shop's invoice for a concrete posts bill, and the bill showed a dog food receipt.

- **Cause.** `import.csv.rows.csv` numbers import rows by **line of the file**, header = line 1. The script dropped the header and then read `importRows[n - 1]`, so line n gave line n + 1.
  The unit test passed because it built its rows by hand **with** a header entry, which the script never did.
- **Why it was not caught.** The dry run printed counts only (735 would attach), and a shifted match still finds a real bill. Nobody compared a photo with its bill.
- **Not affected.** The direct mode run of 2026-12-26 (202 photos) finds bills by the photo's own date and amount. `correct-bills-from-photos.mjs` keeps the header, so its corrections stand.
- **Repair, with Lutan's yes.** 756 attachments moved in one transaction: owner, file name and date; then the Drive files renamed and re-filed. Each target was found by the import row's date and amount
  (as the bill holds them now or held them before a correction), and the bill's own description agreed on 842 of 845 checks. Four photos were payments since folded into two larger bills.
- **Proof.** Photo amount against bill amount over all 961 attached receipts: 687 differed before, 5 after, all five explained (deposits, split bills, a hidden total). The undo list is in the main checkout's `.local/`.
- **The fix.** `importLines()` reads the file with its header kept, the script uses it, and a test now goes through real file text.
- **Rule worth keeping:** a loader that pairs things proves the PAIRS (amount against amount, a few by eye) before it writes, not only the counts.
