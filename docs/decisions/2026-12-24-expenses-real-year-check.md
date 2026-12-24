# Management, Expenses on a real year (#expac t9), 2026-12-24

**Result: it loads, the totals agree, and nothing in `src/app/management/expenses/` needed changing.**

- **UAT carries the accordion.** UAT answers `/api/version` 0.59.3; the accordion shipped in 0.57.0 and the timeout fix (0539) in the release after it.
- **The database half, measured on UAT** (a rolled-back probe with a throwaway login holding only `view_expenses`; nothing kept): 932 live bills, 2,305 bill lines. `expense_report` for a whole year took 70 to 128 ms (1,306 rows for 2026), the other three reads about 22 ms together. Machine load about 20% CPU. Before 0539 the same read was 6,040 ms.
- **The page half, measured on dev** with 1,000 disposable bills added (note `expac-real-year-fixture`, left in dev on purpose): 1,061 rows for 2026, `expense_report` 76 ms on dev. In `next dev` the page took 13 to 23 s to render, all of it in the server's own code, not the database; `next dev` is unoptimised and was compiling, so it says nothing about the built page.
- **Totals agree:** Month first, Type first and Supplier first all add up to the page's "Total for the year" (847,782), and that equals the By type table. Every fold opens (89, 87 and 445 folds); no console errors.
- **Not covered:** a phone and Thai (t6, Lutan's own look). UAT's sign-in is Google only, so UAT itself was read through the database, not the screen.
