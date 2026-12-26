# The held-documents job is judged on each shelter's own answer (#hdfls t1)

Production recorded `holding-drain` as failed 579 times with "unrecognised result: nothing waiting", because `runHoldingDrain()` returned lines `summariseStage()` did not know, and a shelter's own answer only went to the log.

- `runHoldingDrain()` now returns `holding-drain: 200 nothing waiting`, `holding-drain: 200 N shelter(s) drained`, or `holding-drain: failed, <shelter id>: <why>; ...`. A shelter fails if its drain answered non-2xx or its pass reported `failed > 0` (`judgeShelterDrain`, `worker/writer-runs.mjs`).
- A shelter whose Drive is not connected (`skipped`) is not a filing failure: its files stay held and the daily notice already speaks of them.
- `summariseStage()` is unchanged: the new lines use shapes it already knew (`200 …`, `failed, …`). The old bare lines ("nothing waiting", "N shelter(s)") now count as failed, as any unrecognised line does.
- **Corrected the same day, before any release carried it (`claude/hdfls-verdict`).** #2810's `runHoldingDrain()` read a `failures` list that nothing created and never called `judgeShelterDrain`, so every run with a file waiting would have been recorded as failed ("failures is not defined"), though the files were still filed. Its tests called the judge directly and so passed. The whole verdict is now `drainLine()` in `worker/writer-runs.mjs`, which the Worker calls and a test runs. An ESLint `no-undef` pass over `worker/` and `logo-worker/` finds no other name like it.
