# Sheet bills 96, 361 and 639: line items corrected from their photographs (#blimp t64)

Read 2026-12-25 from the photographs in the main checkout's `.local/receipt-photos-PERSONAL-DATA/`. No amounts or names here; counts only.

- **Bill 96 (the clinic, six lines).** The receipt confirms the six amounts and the 4,080 total. Readable: line 3 is the vet/doctor fee (5 at 100), line 5 is a feeding tube, line 6 is pediatric care. Lines 1 and 2 and 4 have names hidden under fingers; the "puppy ..." row is cut off. Nothing is invented: unreadable lines say so. Only descriptions change; amounts and kinds do not.
- **Bill 639 (the university clinic).** The photo is receipt 931856 only: one lab line of 1,100, total 3,530. Receipt 931855 has no photo, so its 2,430 stays ONE line, described as such. The 1,100 becomes its own Lab work line. Lines still total 3,530.
- **Bill 361.** Handwritten Thai cash-sales slip, photographed sideways, 7 handwritten lines. The item names and per-line amounts could not be read reliably enough to rewrite lines from, and no fault is recorded, so **nothing is changed**. It needs a person who reads the handwriting.
- **Production.** This worktree has no production credentials, so nothing was applied. `scripts/correct-bill-lines.mjs` finds each bill by supplier, total and line shape (refuses unless exactly one match), dry-runs in begin..rollback, and applies only with `--apply --confirm 2`. Dry-run on dev found no matching bill, as expected.
- **t64 stays open** for bill 361 and for the missing receipt 931855.
