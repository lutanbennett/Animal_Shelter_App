# Feature test plan

## Header

| | |
|---|---|
| Feature | The `0.55.2` release record and the handover after it |
| Backlog item | n/a: release paperwork, not a backlog item (`docs/release-procedure.md` §8 and paperwork rules 2–4) |
| Branch / worktree | `claude/record-0-55-2` @ `C:\Development\Animal_Shelter_cut-release-0-55-2` (the cut's own worktree, reused per paperwork rule 2) |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-10 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch at gates time, cut from `d030dfa70` |

## 1. Scope and risk

- [x] Change is described in one sentence — add `docs/releases/2026-12-10-0-55-2.md` and rewrite `docs/release-handover.md` as the delta after `0.55.2`
- [x] Files/areas touched listed — those two files and this plan. Nothing else; no code, no schema
- [ ] Cards affected identified — n/a: documents only
- [x] Anything explicitly **out of scope** written down — **the record describes a release that has already shipped and verified; it is not a gate.** Nothing in this PR changes what is live. **`#mdryr`'s fix is NOT built here** (a release writes no commits beyond its cut and the one that unblocked it), and **`#stgpr`'s stale wording is still the planner's**

## 2. Automated gates

- [x] `node scripts/gates.mjs` — **all four gates SKIPPED, exit 0, because only documents changed.** That is by design (paperwork rule 1: a documents-only PR skips the heavy jobs, and CI's `check` job skips a docs-only diff too), and **`skipped` is not a pass** — nothing was compiled, linted, tested or built, on purpose. It is recorded in those words rather than as "four gates green", which is what an earlier draft of this plan said before the run:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

**`--all` would force them.** It was not used: there is no code in this diff for them to judge, and the release's own code was gated on the cut (`typecheck=0 lint=0 test=0 build=0`) and on the `0512` fix.

```
GATESBLOCK
```

- [x] `node scripts/check-release-handover.mjs` — exit 0, *the handover names 0.55.2* (advisory; it prints STALE when the handover does not name the newest record)
- [x] `node scripts/check-docs-only.mjs` — this PR is documents only, so CI gates everything except `test-plan` on it. **That is why `audit` and the heavy jobs will read `skipped`, and `skipped` is not a pass** — nothing was checked, on purpose
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and the record PR is explicitly **not a gate**

## 3. Schema and data — *skip if no migration*

n/a: no migration, no data. The release's own five (`0511`–`0515`) are applied to all three databases and recorded in the file this PR adds.

## 4. Measurements

**Every figure in the record is a command's own output, and the record says so wherever something was read from a FILE rather than measured against a database.** The three places that matters:

- `0511`'s check constraint cannot fail on existing rows **because the same `do` block drops `bill_date`'s `not null` immediately before adding it** — read in the file, not proved against rows
- `0513`'s backfill is proved by **its own `not null` and `unique` in the same transaction**, because **there is no read-only check that reads the `shelters` table**; the record says so rather than omitting the before-picture silently
- the dollar-quote balance check added after `0512` broke is a **necessary and not a sufficient** condition, and is written that way

- [x] **The verification sweep was run across all eight hosts on BOTH endpoints**, not one endpoint: `/api/version` (answered by the app the Pi runs) and `/api/releases/current` (out of the Worker bundle). All eight answer `0.55.2` from SHA `d030dfa70`, all eight served by `pi`
- [x] **The production deploy was confirmed from Cloudflare, not from "it finished"** — `wrangler deployments list --env production`, **reading the LAST block because it prints oldest first** (`0.55.1`'s handover §8): `8bc3732f-d789-49a6-9dbd-30e7209d5913` at **100%**, tag `v0.55.2`, matching the `Current Version ID` in Lutan's own log
- [x] **His log is UTF-16, so it was decoded before grepping** (`tr -d '\000'`); the byte-order mark `377 376` was read first. An un-decoded grep returns nothing and reads as an empty log
- [x] `--drift` re-read on **production, UAT and dev** after the deploys — *No drift* on each

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: documents only
- [x] **The handover is a DELTA and within its ceiling** — **147 lines against a limit of 150**. Anything durable was promoted into the runbook or left in the record and cited rather than recopied
- [x] **The two test-gap themes are stated once each, not per plan** — Thai (three plans, four notes disclosing it in their own text) and the delivered production email (two plans, which a minor release cannot provide)

## 6. Regression

- [x] Neither file is read by any code path. `docs/release-handover.md` is read by `check-release-handover.mjs`, which ran and exited 0
- [ ] Any other regression surface — n/a: two markdown files and this plan; no code path, route, query or setting is touched

## 7. Documentation

- [x] This PR **is** the documentation
- [ ] `docs/decisions/` entry — n/a: the record and handover are the durable record. The one judgement a future session needs — that a cross-file reference inside a `plpgsql` body is **not** a dry-run dependency — is in the handover §2, where the next release manager looks
- [x] `README.md` still accurate — unchanged
- [x] Commit messages say why, not just what
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: a release record and a handover are internal documents; no shelter user, Admin or product administrator sees either
- [x] **Claims were measured, not reasoned** — and where a claim is a reading of a file rather than a measurement, §4 names it as such

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header
- [ ] Deployed SHA matches the tested SHA — n/a: documents only; nothing in this PR is deployed
- [x] **Deployed to test** — the release itself is on test, UAT and production and verified before this PR exists
- [x] **Smoke-tested** — all eight hosts on both endpoints, all served by the Pi, both cache zones purged and byte-compared, three Server Actions key pairs matched within their environments, three asset checks with the exit code read per clone
- [x] **No release mail was expected and none was sent** — all three deploys said so in words, and his log carries *no major release new to production (was 0.55.1), so no email*
- [ ] Timezone-sensitive behaviour — n/a: nothing in this PR reads a clock; the record's dates are the release's own, already fixed
- [ ] Boundary or banding change — n/a: no threshold, limit or band exists in a document
- [x] **Evidence pasted into the record is the tool's actual output, unedited**
- [x] **Public pages re-checked after the cache purge** — both zones purged with exit 0 and every one of the eight hosts re-fetched its stylesheet byte-identical to its own build. **Seven `CF MISS`, one `CF HIT`** (`lannacareforanimals.org`, the same single host as `0.55.1`), recorded as a repeat rather than smoothed over

### Deploy safety

- [x] `deploy: production → Supabase project dbkodyyxxhtygxcxmfcu (d030dfa70)` read in his decoded log
- [x] `strip-baked-env: removed 23 env var(s)` seen on **all three** deploys — the predicted figure
- [x] No new secret or env var; `--secrets` not needed, established by reading the Worker (23 secrets)

### Migration ordering — *skip if no migration*

n/a: this PR carries none.

### Rollback

- [x] Rollback position stated, including what it does not cover — reverting this PR removes two documents and changes nothing that is live. **The release's own rollback position is in the record**: `./scripts/pi/deploy-pi.sh --ref 0ebad0b6e` on each clone plus a Worker redeploy from that commit returns everything to `0.55.1`, and **it does not cover the five migrations**, which are additive

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **`0512` could not parse, and the release was stopped at the apply.** One character, already on `main` | `supabase/migrations/0512_views_expose_labels.sql:26` | **Fixed in PR #2266** before the apply. Nothing reached any database and nothing was deployed while it stood |
| 2 | **Nothing in CI parses migration SQL, so nothing could have caught defect 1** | CI | **Found, not fixed. Filed as `#mdryr`** on the backlog branch with two tasks and a recommendation |
| 3 | **Both halves of the release's own dry-run prediction were wrong**, in opposite directions — and the plpgsql half is a correction to the method, not a slip | the cut plan's §3 | **Accepted and written into the handover §2** as the split rule: top-level reference → expect a failure; inside a `plpgsql` body → expect none |
| 4 | **This release manager filed a backlog-branch commit mid-release**, which a daily sync could have carried into `main` during the production build | process | **Accepted and recorded.** Nothing merged it and `main` never moved, but Lutan was told the risk at hand-over. File backlog items after the deploy |
| 5 | **A test plan names a migration file that does not exist** (`0511_bill_date_precision_harness.sql`) — a `check-test-plan.mjs` warning, not a failure | `docs/test-plans/bill-date-precision-schema.md` | **Accepted, recorded, not fixed.** `0511` itself is correct; a release writes no commits beyond its cut and the unblocking fix |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| **A Thai speaker reading the new strings in four of the seven notes** | a Thai speaker | Nobody in the release can read them, and no release can close it |
| **A delivered production email opened in Gmail** (two plans) | Lutan, after the next MAILING release | This release sent none, by instruction |
| Whether any production shelter is ticked `uses_platform_storage` | the planner | No read-only check reads that flag |
| A read-only check that reads the `shelters` table | the planner | `0513` had no before-picture; its own constraints stood in |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-10

### Manual verification

Manual verification by: pending: the four items above. All four are gaps Lutan asked to be told about rather than things this release could close; **only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass
