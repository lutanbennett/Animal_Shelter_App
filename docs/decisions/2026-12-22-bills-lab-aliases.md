# The sheet's short lab marks are read as the blood test type's full name (#blimp t61)

2026-12-22. Lutan, rehearsal read-back: *"CBC means CBC (Complete Blood Count)"* and *"PCr is UPCR"*. Step zero: no alias existed; `lineFromRow` took the lab mark as written and refused anything that was not a type's exact name (7 lines on 6 bills in the UAT rehearsal).

- `LAB_ALIASES` in `scripts/lib/bills-sheet-load.mjs`: `cbc` -> `CBC (Complete Blood Count)`, `pcr` -> `UPCR`, case-insensitive.
- A mark that is already a type's own name is left alone. An alias is used only when the shelter actually has the type it names, so a shelter without a UPCR type still gets `labNotABloodTestType` on PCR, not a silent rename. With no type list given the alias is applied anyway, and `load-bills.mjs` still checks the exact name later.
- Test: `scripts/bills-sheet-load.test.mjs` (both aliases, a real type name, a missing target type, no type list).
- Not done: the rehearsal's blood tests were not created by this, because those 6 bills have no visit (Medicine pickups, "No resident", or a vet supplier not flagged as a clinic, #vetfl). This only stops the sheet's own spelling being refused.
