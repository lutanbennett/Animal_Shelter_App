# A slow Drive answer is "unknown", not "working" (#nodoc t53)

2026-12-22. Step zero: `photo-storage.ts` counted an answer slower than 3 s as usable and remembered it for 60 s; nothing on `main` had changed that (grep of `PROBE_TTL_MS`, decision `2026-12-21-held-pages-on-bills.md`). No migration.

## Rule chosen
`probeConnection` (`src/lib/google/photo-storage-probe.ts`): a slow or failed check still answers `usable: true` (a passing fault must not grey out the app), but is flagged `unknown: true` and remembered **5 s**, not 60 s. `photoStorage()` returns `unknown`. A held-page line asks when storage is `!usable || unknown`. Tested with a stubbed never-answering check (`photo-storage-probe.test.mjs`).

## Lists checked
- **Receipts**: these are bills; the Bills list is the receipt list, covered by `#nodoc t52` and now by the unknown rule.
- **Vet-visit list rows** (resident Vet visits section): had no held line. Added, using `heldPagesByBill` and the Bills wording, gated the same way. Each row asks `record_files_waiting('clinic_visit')`, which applies the visit's own read check.
- Procedures and blood-test lists already ask per row with no storage gate, so a slow probe cannot hide them.

## Not done
The Bills wording says "photo"; a vet-visit page may be a report. Reusing the string was chosen over a new translation; the planner may want a visit-specific one.
