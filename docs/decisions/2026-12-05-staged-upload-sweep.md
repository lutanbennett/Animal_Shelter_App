# Staged-upload sweep: report only, run on request (#stgor)

**Step zero, confirmed.** `STAGED_TYPES` is `[...DOCUMENT_TYPES]` (all eight stage, #2092) and no sweep existed. An *orphan* is now a Drive file in
`Uploads/<yyyy-mm>` that **no `document_uploads` row points at**: somebody uploaded and never picked a type. A row with `record_id is null` and
`discarded_at is null` is a different animal (a person mid-filing, the app's to finish) and is never listed. Filing moves the file out of `Uploads/`
under the same id, so anything still there without a row has no owner.

**Question 1: where it runs. Neither the 15-minute tick nor a new cron: a script run on request (`scripts/report-staged-orphans.mjs`).** The tick's
spare budget is already alternated between the calendar sweep and translations/label drafts (2026-11-30-cron-subrequest-budget.md); a Drive listing
is the kind of cost that killed a tick. A script spends none of it, so it cannot starve either group. A console press can follow when removal is built.

**Measured cost (dev, one shelter, 1 month folder):** 5 requests: 1 token, 3 Drive lists (Uploads, months, one per month), 1 database read.
Grows by one list per month folder (plus one per further 1000 files) per shelter; run per shelter, so linearly in shelters.

**Age: 30 days** (the item suggested ~14; nobody has measured a real gap, and the cost of waiting is a few files, of deleting early is someone's
document). A file with no readable date counts as young. Discarded rows still count as "referenced".

**Not built: the deletion.** Report first, delete later (the item's own rule); the report has no delete flag. `#stgor` stays open for the removal.
No migration, no card, no screen, so no release note.
