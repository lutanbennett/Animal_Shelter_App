# Slip review sheet, one answer per payee (`#slgap` t8, t10, t2)

Counts only. Payees, amounts and notes live in the private folder and on Lutan's Desktop; this repository is public. Builds on `2026-12-20-slip-review-sheet.md`.

## What changed
`slips-review-PERSONAL-DATA.xlsx` now opens on a first sheet, **Payees**: 444 rows (473 spellings joined to 444), biggest first, with slips, total, first and last date, up to four notes as examples, a `looks like` hint, a `may be the same as` hint, an answer drop-down (Shelter, Personal, Not sure), notes, and an optional supplier name with the 25 proved suggestions beside it. A line at the top counts payees and slips still to answer.

## How one answer fills the rows: formulas, not a re-run
Chosen because he is not a developer and must not have to run anything. On `To review` each row carries `Answer from its payee` (a lookup on the payee number into Payees), `Answer in effect` (his own answer on the slip if there is one, else the payee's) and `Answered by` (`by hand`, `by payee`, `ask this one on its own`, `not answered yet`, coloured). The numbers in the stored values match what Excel calculates, and the workbook is flagged to recalculate on opening. Lookups use a payee NUMBER, not the name, because Excel treats `*` and `?` in a name as wildcards and some payees carry them. Not opened in Excel itself and not tried on a phone: Excel for the web, Excel on a phone and Google Sheets all recalculate formulas and show drop-downs, but that is not measured here. If a viewer shows no values for an unopened file the stored values are the fallback.

## Rules
- An answer on one slip always wins over its payee's.
- Never filled by a payee answer (1,248 slips can be; 335 cannot): the note says `me` 223, the note could not be read 43, the payee's slips look like both kinds 40 (hinted slips are a third or more of that payee), a person named in the note 8, a gateway 13, no payee 7, no transaction id 1. These sit first on `To review`, and the Payees row counts them. Wages and lump-repayment slips are hints only and are filled like any other.
- Spellings join only when certain: case, spaces, punctuation, a company suffix, and named banner text (reference number, amount, fee, optional, the Thai conference banner). 20 payees carry more than one spelling. 164 payees show a `may be the same as` hint (a shared word of five letters or more found in three payees at most); none is joined.
- The Kbank kind (last two letters of the transaction id: QR, PM, PP, OR, TF) is one more hint in `looks like`; slips with no payee, date or transaction id are questions. `#slgap` t10 ticked.

## Answers needed now
316 payee answers plus 335 one-by-one answers, 651 in all, against 1,583 before. Fewer is not honest: 223 of the one-by-one slips carry a note of `me`, which he has already said may be a real shelter cost.

## Nothing typed is lost
Proved on a copy of the real file (never the Desktop file): 3 answers and 2 notes typed in the OLD layout were all kept; then a payee answer, note and supplier, a second supplier, and a slip answer overriding its payee were typed in the NEW layout and kept across a second run, with the progress line and every count unchanged. Payee answers are found again by a stored match key, slip answers by transaction id. The Desktop file held no answer when it was rebuilt; a dated copy of it is in the private folder (`desktop-copies/`).

## Checks
Ten payees' counts and totals were checked against their own `To review` rows (10 of 10). The Payees, `To review` and the one-by-one block were rendered to pictures in Chrome and read: widths, Thai, the answer column and the first screen. Unit tests on invented rows cover joining, grouping, the one-by-one rules, the override and the Kbank hint.

## Not done
- Supplier pairs are not loaded into any database (`#slgap` t2 keeps that, and the default description).
- No bill is created or changed.
- `scripts/match-slips.mjs --out <file>` was added for trial runs that touch neither the private folder nor the Desktop.
