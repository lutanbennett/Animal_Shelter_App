# A marked bill line makes a blood test, and either order meets (#blimp t50, #obvst t2)

Lutan, 2026-12-15: *"add blood tests based on invoice values that I will identify."* The third of a kind: a bill stands for a visit
(`--visits`), a stock delivery (`--ingredients`) and now a blood test (`--blood-tests`).

## The mark: a `lab` column on the lines file
`LINE_OPTIONAL_COLUMNS` gained `lab`. Accepted values: `yes` (also `y`, `true`, `1`, `x`) = the shelter's default panel, **CBC (Complete
Blood Count)** (`blood_tests.blood_test_type_id` is NOT NULL, so a test must name a panel, and CBC is what 0050 made the form's default); or
the **exact name of one of the shelter's blood test types**. Blank = not a lab line. Anything else stops the load and names the row number.
**Not established:** whether Lutan's spreadsheet already carries marks; he will name the column when he fills it, so this is the name to
tell him. Needs `--visits` (the test is linked to the bill's visit) and is off without `--blood-tests`: the load is then exactly as before.

## ONE test per bill, per animal, per day
Decided by the planner's recommendation, **not by Lutan's explicit answer**: his task said "ask him"; he was told this rule would be used
unless he said otherwise and started the streams without changing it. B1's nine lab lines are one blood draw. The marked lines'
descriptions go into the test's `results` as `Ordered (from the bill): a; b`, which is how it "names what was measured". A bill that
splits across animals gives each animal its own test (the marked line's own animal, from the vet-lines split). The test's panel is the
first marked line's. The test carries no cost: the bill line is the only money.

## No duplicate, either order (`scripts/lib/bills-bloodtests.mjs`)
- **Bill second:** a test for that animal dated the bill's day or the day before (the blood work loader's own window) is THE test: nothing
  is added; the visit link comes from `visitSql`'s existing update. Two bills for one animal and day in one load make one test. A test
  2..7 days off is counted and left alone (ambiguous: a person decides), further away is no obstacle.
- **Report second:** `upload-blood-work.mjs` looks for this animal's tests on the report day or the day before that hold no file and whose
  results are empty or the bill's `Ordered` note. A panel of the report with the same type as one of them **attaches to it** (results
  replaced by the report's, visit kept or filled) instead of inserting. A bill-made test of another type than every panel is counted
  (`billMadeTestsOfAnotherTypeLeftAlone`) and left alone, never guessed at; the dry run prints it.
- **Known gap, for the planner's t3 measurement:** a bill dated AFTER the draw by more than the day-before window leaves two tests. The
  window is the existing one; widen it only on the real invoice-versus-draw gap measured in `obvst.t3`.

## Left alone and counted
A marked line whose bill has no visit (animal not settled, not a vet bill, any `--visits` doubt) makes nothing: `billHasNoVisit`; a line
on a split bill that names no animal: `lineNamesNoAnimal`. The dry run prints counts only: `billsWithLabLines`, `bloodTestsToCreate`,
`bloodTestsMatchedToAnExistingOne`, `bloodTestsNearButLeftAlone_lab`, `labLinesLeftAloneBecause`.

## Awaiting its document
A bill-made test with no file already shows in `records_awaiting_document` as a `blood_test` (a test is satisfied by any file on it; see
`2026-12-19-awaiting-document-marker.md`). Nothing added, no second flag.

## obvst.t2's owed proof (dev, rolled back, made-up data)
Drove the real SQL (`visitSql` and `reportTestsSql`) against dev inside `begin … rollback`, one resident of the dev shelter on 2020-01-15
(empty beforehand, zero everywhere after rollback):
- naive report after a bill (what the match prevents): visits 1, **tests 2**.
- **bill then report (matched):** visits 1, tests 1, one report file, test on the visit, results = the report's.
- **report then bill:** visits 1, tests 1, one report file, test on the visit.
One visit and one test at the end of each order. `obvst.t2` ticked; `obvst.t3` (production measurement) left.
