# Slip reader: payment slips read into a spreadsheet (#slgap t1)

Counts only. The reading itself (payees, amounts, slip text) lives in the main checkout's `.local/slip-match-PERSONAL-DATA/`; this repository is public.

## Method (agreed by Lutan, 2026-12-20)
`scripts/read-slips.mjs` asks Google Drive to read each slip image: `files.copy` to a Google Doc (Thai reading hint), export as plain text, then delete the copy. No model is called. Copies live in one temporary folder of their own, every id is recorded before use and only recorded ids are deleted (also on Ctrl-C or a crash, and swept at every start). Each run ends by listing that folder.
`scripts/lib/slip-parse.mjs` turns the text into fields for both layouts (Bangkok Bank app, Kbank K+), tested on invented text. A value it cannot find is left empty and named in `needs_look`.

## Figures
- 3,358 files, 1,855 distinct images by checksum (names never used to drop anything), 1,855 read, 0 failed. Reconciles: seen-times add up to 3,358.
- Originals: 3,358 before and 3,358 after, modified times and checksums unchanged. Temporary folder: 0 files after every run.
- Read per bank: Bangkok Bank 1,123 (2024: 25, 2025: 532, 2026: 566), Kbank 730 (2025: 200, 2026: 530), 2 images that are not slips (a QR code to receive money).
- Empty: no payee 6, no date 2, no transaction id 3, no amount 4 (the 2 QR images plus 2 Kbank slips). Flagged for a look: 677 (mostly merchant or biller payees, 501, and payees that run long, 172). Printed date vs file-name date disagreed on 1. Amounts with odd separators: 0 after the defensive parse.
- Transaction ids shared by 2 images: 1 (listed for a person; nothing dropped). The 11 Messenger-named files were read like the rest.
- `slip-kind.ts` marked 405 rows (wages 99, personal 238, lump 52, gateway 16); every row stays in. "personal" is high because Lutan's own slips say "me" in the memo.

## Measurement on 62 images (looked at by eye before comparing)
Amount: 60 right, 0 wrong, 2 empty (the QR images). No wrong amount went through. Dates: all right. Transaction id: all right after one fix (Kbank ids read letter O for digit 0; the digit positions are fixed so the parser repairs them). Payee: most right; the first pass was wrong on merchant and biller payments (took the biller id or the bank name), a wrapped two-line name, and stray icon letters ("www", a lone "B"). Fixed in the parser and re-checked. Still imperfect: Thai text is sometimes read as look-alike letters (seen in a payee and a note), and a banner printed over a Kbank slip can leak into the payee. Those are caught by the length flag, not by amount.
Decision: run everything, because no wrong amount got through in the sample. The amount is also guarded: Kbank takes the first of two "Baht" values and flags when only one is seen (101 rows).
What the sample cannot prove: the other 1,793 were not looked at. A wrong amount that is also unflagged is possible but was not seen; the next stage matches amounts against bills, and a slip matching no bill is already held for a person.

## Kbank's three-letter codes
Yes, they sort the slips. The id is 12 digits, 3 letters, 5 characters; the last two letters are the kind: QR (QR payment: mostly shops), PM (payment to a merchant or biller: mixed), PP (PromptPay to a person), OR (to another bank account: people), TF (transfer: people). The first letter (A to D) is a batch letter, not a kind. Counts over the 730 Kbank slips fit that in the payee text (QR mostly businesses, PP/OR/TF mostly people).

## Other documents, and the local model (for #z04wr t10)
Drive's own text reading was good enough for these two screen layouts (clean digital screenshots, ~99% of amounts right on sight in 62) and cost nothing but time (about 3 slips per 6 seconds with three at a time, about an hour for all). It struggles with Thai script and over printed banners; it would not suit photographs of paper bills. For clean screenshots it makes a local model unnecessary; for paper photos it is not tested here.

## Output
`slips-read-PERSONAL-DATA.csv` in the private folder: the importer's own ten columns plus bank, dates (file and printed), time, transaction id, bank reference no., raw amount, slip kind, seen-times, `read_by` (always machine) and `needs_look`. `raw-PERSONAL-DATA.jsonl` keeps the original text beside each row so a better reader can be re-run without overwriting a person's edit.
