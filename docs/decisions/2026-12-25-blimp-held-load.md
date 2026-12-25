# #blimp t44, second part: the answered held-back bills, built and dry-run on production (2026-12-25)

No figure, name or receipt detail below is tied to a person or shop: the repo is public. Counts and one total only.

- **Step zero:** nothing in `origin/main` built this load; the first part (`2026-12-25-blimp-held-fill-sheet.md`) only made the sheet. No migration.
- **What was answered:** 87 sheet rows were "done" (20 "needs search", 21 untouched). Bill 468 is on the sheet twice (the 128th row is a copy), so 86 distinct bills. One was removed by Lutan's own note (receipt not legible, write off), so **85 bills** load. Two splits of an existing receipt page make 89 import rows.
- **How the file was built (same path as the 24 December load):** the converter over the original receipts, now **with `--rules`** (the supplier rule: 24 bills named at its location, matching its own count); `bills-sheet-to-loader.mjs` over a copy of Lutan's line-items workbook with every other bill held back; then the answers laid over the result: his shop name where he gave one (else the proposal where the photo showed a shop), his date where he gave one, his resident code where he gave one. A resident he marked "predates the system / N/A" becomes "No resident" (a name that fits nobody would otherwise be refused). One bill naming two residents had its one line split into two halves, one per resident.
- **Dry run on production (counts only):** 89 rows, 0 rejected, 0 already there, 0 held as questions, 471,757.25 THB, the rule's supplier found, no account without a pair. 10 clinic visits to create and 2 to attach to; 99 stock deliveries; production held 889 bills at the time.
- **Not loaded:** the production apply was refused by auto mode, so nothing was written. The exact command is in the planner's notes folder, not here.
- **Photos not attached:** no tool attaches the Pending folder's photos yet (that is t67's). The bills load without them.
- **Judgement calls, in the PR body by sheet row number:** where a done row's own answer contradicted its photo reading, Lutan's answer wins, except one shop cell that contradicted the same row's "Agree" and the photo (the file's shop was kept).
- **The other 41 held** (20 needs search, 21 untouched) are t70's input; they stay held.
