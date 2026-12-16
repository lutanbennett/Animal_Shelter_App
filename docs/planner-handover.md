# Planner handover — edition `797`, 2026-12-16

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `796`.** The epic rule and the bring-forward exception are unchanged; read `793` and `792` for them.

---

## Where things stand

- **Today's plan is finished: three batches, all merged.** Epic worked: **Bills and expenses (structure)**, then the upload, with two bring-forwards by Lutan (below). `.plan-day.md` was **not kept current this plan**; this edition is the record. The next plan starts from scratch.
- **Migrations `0543`–`0548` landed on `main` today** (discount/deposit, bills by email, medical inbox, receipt follows bill, medical triage card, open deposits). This edition did not read production: run `node scripts/apply-migrations.mjs --status --env production` before saying what production has. The release handover still names `0.57.3` (#2411) for what last shipped.
- **Lutan's answers given in this plan, already written into briefs and items:**
  - `#bdpst` deposits: **shape (a)**, two bills with a Deposit kind netting to zero.
  - `#vmail`: **WORKER**, not POLL. Address shape: a platform address per shelter on **cooperjaidee.org** (the product domain, on Cloudflare), a shelter's own domain forwards to it; the Director wants `bills@lannacareforanimals.org` (built as `#vmail` t5 in #2419).
  - `#bdisc` t4 (does a discount reduce VAT): **"not sure yet"**, asked 2026-12-16. Still open; discount lines carry null VAT.
- **Two bring-forwards, asked by Lutan 2026-12-16:** `#vdocl` (new item: load the vet visit documents the Director is sending over Messenger; **not part of the bills upload**, his words) and `#mdocs` (medical@, *"I would also like to be able to test"*).
- **Owed to Lutan's hands, from this plan:** `#vdocl` t2, the production load of the Director's visit documents (he saves the files into the folder #2414 names; run from the main checkout); **medical@ on production** is his deploy, steps in #2419. **`#mdocs` t2** (who holds the triage card) is the Director's; the card exists and no role holds it, so Admin tests it.
- **Expectation to watch:** the Director was told medical@ waits for recognition. What shipped is the **manual** first version, at Lutan's request; he may want to tell her.

## Streams covered (merged, planned, since `796`)

rxcap-measure (#2408), bills-money-schema (#2409), vmail-handler (#2410); visit-docs-loader (#2414); bills-money-app (#2415), bills-void-receipts (#2416); medical-triage (#2419), deposits-report (#2417 + #2421, one stream), bills-import-discounts (#2418).

**Nine streams, every usage figure read. None is owed.** The counter restarts at **0**. Batch 3 of `796`'s plan (payment-slip #2407, email-to-app-check #2405, bloodwork-visit-check #2406) counted toward `796`'s nine as that edition said; they are not counted again here.

## Measured

**Floor (`tokens − messages`): 106.8k to 115.1k** across nine. Eight sit at 106.8–108.7k; medical-triage (115.1k) carries the top alone. Up again on `796`'s 105.1–110.6k. Re-measure; do not carry forward.

**All nine ran on Sonnet 5.5 / low, matching their bands.** deposits-report is `rescoped=yes` (two PRs; it found the page unlinked and voided lines counting) and is kept out of the band readings.

| In band | Over | Under |
|---|---|---|
| rxcap-measure 174 (145-190), bills-money-app 230 (200-260), bills-void-receipts 215 (200-260) | bills-money-schema 197 (160-185), vmail-handler 283 (200-260), bills-import-discounts 253 (150-190), medical-triage 401 (270-340) | visit-docs-loader 184 (200-270) |

**Four overruns, and two read as briefing defects rather than band rows:** bills-import-discounts was banded as "cause handed over" and had to extend two test suites and measure a real sheet; medical-triage absorbed a fold (`#vmail` t5) and a real-mail proof on TEST of five message kinds. **Proposal, not applied:** a stream whose proof is **sending real mail to a deployed TEST Worker** bands as a transport path (250–320k) plus ~20k per message kind proved; vmail-handler (283k) and medical-triage (401k) both fit that shape. **visit-docs-loader came in under** with a handed-over model (`/upload-blood-work`) to copy; one reading, no change.

## Found, not yet filed by the planner

- `#bphfl` t9 (payment slip on the Expenses export and the printed bill) was next in line and did not run: first candidate for the next plan.
- `#vmail` t4 (sender domains as a fast lane) also edits `worker/index.mjs`; it now collides with nothing.
- Two migrations landed in batch 3 (`0547` medical-triage, `0548` deposits-report). The "never two in one batch" rule held only because the deposits brief said *"may need one: wait for medical-triage to merge, then sync"*, and it did. **That condition worked; keep writing it.**
- **A planner fault:** the `#vdocl` filing rewrote `docs/backlog-tasks.json`'s formatting (5,745 lines; `JSON.stringify` indent 2 against the file's 1). Restored in the next commit (`f16a49260`). **Write that file with one-space indent**, and read the diff stat before committing. `#bkfmt` is the item that would have refused it.

## Owed by the planner

- Carried from `796`: `#rmxrl` t2 and `#bdsln` t11 (production reads); the guided session with Lutan (`#orgcl` t2, `#blimp` t44/t45, `#00e3u` t2, `#stexp` t1, now also `#bdisc` t4).
- Clear today's finished worktrees (all of batches 1–3, `bill-line-kinds`, `supplier-kind-filter`, and `796`'s batch 3) once their sessions are closed; republish the backlog page after this merges.
