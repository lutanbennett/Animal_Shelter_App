# bills-import-convert: `--only general|utility` (#bbase task 1)

Lutan, 2026-12-11: two uploads. The shop and vet bills (general) go first; the utility bills wait until the properties are settled.

- `node scripts/bills-import-convert.mjs <in> <out> --only general` writes only the general rows; `--only utility` only the utility rows. **Absent = both, exactly as before** (chosen so no existing run changes).
- Rows of the other kind are left out of every output file and counted as `held back` in the report line, not as `dropped`, so a held-back row cannot be mistaken for a rejected one. TOTAL and bad-amount rows are still dropped.
- Any other value is refused with exit 2 before anything is written.
- Both values cost the same work: the filter is one line, so the utility half was built too. It needs no extra column or rule.
- Run over the real file (counts only): 1134 rows read, 1 dropped, `--only general` 977 emitted / 156 held back, `--only utility` 156 emitted / 977 held back, no flag 1133. Matches the planner's expected 977 and 156.
