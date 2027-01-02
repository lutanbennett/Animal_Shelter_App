# One status chip on the Blood tests card (#btcrd t1)

2027-01-02. The resident hub's Blood Tests card carries one chip; the card's own tone stays neutral (Lutan: a "little red
mark" instead of the whole card going red).

## The rule, in order (first that fits wins)

`bloodStatus()` in `src/lib/medical/blood-status.ts`, pinned by `blood-status.test.mjs`:

0. Deceased or adopted: no chip.
1. **Never done** (amber, `attention` colour from #redus): no blood test of any type.
2. **Overdue** (amber): last CBC date + `residents.blood_test_interval_months` is before today (shelter day,
   `todayIso()`), with the date it was due; or there are blood tests but never a CBC ("Overdue: no CBC yet").
   Overdue beats the results: results that old no longer count. Due *on* today is not overdue (the same `<` as the SQL).
3. **Out of range** (red): any value on the latest test date, all tests of that day together, outside its printed
   range by `rangeFlag()` (the same call the Blood tests list makes).
4. **In range** (green with a tick): values typed in, none outside.
   A latest day with no values typed in shows **no chip**: it is never called in range on the strength of nothing.

The CBC is found by `isCbcType()` on the stored type name, exactly as the Log blood test form does (not the translated
label). Month arithmetic clamps to the month's last day, as Postgres `date + interval 'n months'` does.
Every chip carries words; colour never carries the meaning alone.

## Reading it

The card's existing query in `residents/[id]/page.tsx` (inside the page's `Promise.all`, only when the card's read is
open) now embeds `blood_test_types(name)` and `blood_test_values(...)` and drops its `limit(1)`, so there is no second
round trip. Timed on dev (animal with 24 tests, admin, 7 loads each, median): after 3400 ms, before 3827 ms, after
again 1530 ms, with CPU load 76 %, 99 %, 94 % (other streams building): noisy, but not slower in either bracket.

## A difference from `blood_test_next_due` (0593)

`blood_test_next_due`, behind the Health schedule page and the residents list's "blood tests due" filter, counts a blood
test of **any** type as the last test. This chip counts only a **CBC** for "overdue", as Lutan specified. So an animal
whose latest test is a chemistry (or other non-CBC) panel, with an older or no CBC, can read "Overdue" here and "not due"
there. On dev on 2027-01-02, 2 animals had blood tests but never a CBC. The two are not reconciled in this change.
