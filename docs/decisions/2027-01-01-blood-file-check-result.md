# Blood test files checked against the records (#btchk t1, t3)

Production, read only, 1 January 2027. Nothing was changed. Counts only: the named list is in the main checkout at
`.local/btchk/blood-file-check-PERSONAL-DATA.md`.

The task said 74 files and 5 tests with none. The 31 December bulk load had grown that to **418 tests on 141 animals,
234 files, 3 tests with no file**. All 234 were checked.

| Result | Files |
|---|---|
| Right | 202 |
| Right animal, one detail differs (sex, clinic or date) | 7 |
| Can't tell (shared name, or no name on the picture) | 21 |
| Wrong | 4 |

None of the four wrong ones is another animal's report under a clearly different name: they are a wrong-dated report
(twice), a second copy of one report as a later test, and a blood count filed as a pancreatitis test.

**Method and limits.** Each picture's header was read from contact sheets and each PDF's text. Dates were compared by
eye. A lab date one day after the test date was treated as the day the sample arrived, except where the report prints
the collection date itself. Estimated ages were not counted as differences, except one far apart.

**The 3 tests with no file (t3).** The shelter's Drive was searched by name and text: only bills, no report. Gmail was
searched in Lutan's account only; the shelter's own mailbox was not reachable.
