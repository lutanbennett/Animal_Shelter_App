# The bills tally: what had to be fixed, counted from the data (#blimp t21)

The converter's report has a tally section that Lutan feeds back to the two people who did the categorising. It has two groups:
what the next person could do differently, and what was not their fault. This change finishes it. Counts only: the file is
financial data and the repo is public.

## Three choices that are not obvious

- **"Shops written more than one way" is counted per branch.** A shop with two branches, each written one way, is two places.
  That is not a mistake. A shop counts only when one branch (name, location and code from the filled supplier map) has more than
  one text. The line also gives the number of bills written **other than that branch's commonest way**. Those are the bills a
  person had to recognise as the same shop, which is what the feedback is about. On the real file this reads 34 shops and 409 of
  their 689 bills. The hand count in the task was 44 and 425. It was made before the map existed and is not reproduced here.
- **A quarantined or no-name map entry is not a shop.** These entries carry no supplier name, so `reviewSheets()` folds them all
  into one nameless "supplier" with many texts (229 bills on the real file). The tally skips any entry with no name. The review
  sheet still shows that blank row. It is filed as #blimp t43, not fixed here.
- **The two category names "our routing refuses" are a named constant, `CATEGORIES_WE_TRANSLATE`: `Vehicle` and
  `Police protection`.** The 2026-12-11 decision (`2026-12-11-bills-import-preview-and-image-join.md`) found that the importer
  would reject both as typed. "Vehicle" is a heading that holds no bills on the shelter's list, and the list spells "Police
  Protection" with a capital P. So we translate them. Every other category also maps to a kind with a different label (for
  example, "Food supplies" maps to "Food"), so no rule can find these two from the data. Naming them is the honest version. The
  rows are counted from the data: 20 and 16. They go in the "not your fault" group, because the fault is ours.

## The undated count now agrees with the reconciliation

`tallyLines()` used to count only "not legible" and blank dates (77). The reconciliation counted every shape (117). Both now read
`rec.undatedShape`, which counts each emitted row by the shape **as written**, so the two cannot disagree. The tally splits that
count by shape. On the real file the split is 77 not legible, 33 month only, 6 year only and 1 day and month with no year.

The note to the categorisers was written from one run on the real file. It is on Lutan's Desktop and is not in the repo.
