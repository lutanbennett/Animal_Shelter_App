# Feature test plan

## Header

| | |
|---|---|
| Feature | The `0.54.2` release record, the handover edition after it, and one superseded caveat in the runbook |
| Backlog item | n/a: release paperwork (`docs/release-procedure.md` §8, paperwork rules 2 and 3) |
| Branch / worktree | `claude/cut-release-0-54-2` @ `C:\Development\Animal_Shelter_cut-release-0-54-2` — **the cut's own worktree, reused after its PR merged**, per paperwork rule 2 |
| Dev server | n/a: three markdown files, nothing served |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch |

## 1. Scope and risk

- [x] Change is described in one sentence — record `0.54.2`, write the handover delta after it, and supersede one dated caveat in `docs/release-procedure.md` §6
- [x] Files/areas touched listed — `docs/releases/2026-12-07-0-54-2.md` (new), `docs/release-handover.md` (rewritten), `docs/release-procedure.md` (§6 caveat), and this plan. **Nothing under `src/`, `worker/` or `supabase/`**, so `check-docs-only.mjs` should mark this documents-only and the heavy CI jobs should skip
- [ ] Cards affected identified — n/a: nothing here is read, granted or served
- [x] Anything explicitly **out of scope** written down — **the storage backfill was not run** and **its two owed notes are not written** (`#dfnrg`); **`#ckast`'s fix is not made** (it is that item's, and copying #2160's `runMain()`/`bail()` shape is not a release's work); and **`CLAUDE.md`'s nine-second framing was NOT edited** even though §2 of the handover corrects the reading — `CLAUDE.md` is Lutan's file and the correction belongs in the record and handover first

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — fast-forwarded onto `main` after the cut PR merged, and again as `main` moved
- [x] `node scripts/check-release-handover.mjs` — *Current: the handover names 0.54.2*
- [x] `node scripts/gates.mjs` — **all four SKIPPED by name with reasons**, the documents-only scoping working. **A skip is not a pass and is recorded as a skip:**

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [x] `node scripts/check-test-plan.mjs --base origin/main` — ok
- [ ] CI green on the PR — n/a: not yet. Merge-on-green applies, and `audit` is expected to show **skipped**, which is nothing checked, on purpose

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: no migration here. The release's two (`0496`–`0497`) were applied before the deploys, with `--status` and `assert-schema` read back on all three databases, and are recorded with the dry-run analysis in the record

## 4. Functional checks

- [x] **Every figure in the record was read from a tool.** The PR count from `release-prs.mjs` (re-run after `main` moved), the plan counts from the plans, the migration state from `--status` and `assert-schema`, all three Worker versions from `wrangler deployments list`, the deploy lines from the decoded logs, the live versions from the hosts, and the purge proof from `check-assets.mjs` **with its exit code on each clone**
- [x] **The record carries four corrections of its own claims, each in its own text rather than quietly fixed.** On a record that is the check that matters: (1) the guard's nine-second framing, corrected by the Backlog session to *any* HEAD move during the build; (2) `SUPABASE_DB_URL` read as absent because the check looked in `.env.production.local` instead of the `.env.deploy.production` overlay — **a wrong check of mine nearly contradicted a correct peer report**; (3) production's `/api/version` reporting the **Pi's** SHA, which looks like a mismatch and is not; (4) the dry-run method's limit — production is the test, UAT only the instance
- [x] **The handover is a delta and within its ceiling** — 114 lines against an aim of ~100 and a limit of 150. It cites the record rather than repeating it
- [x] **One runbook caveat superseded in place, on two releases' evidence, exactly as the previous edition instructed.** §6 told a release manager to expect exit 1 on the production purge and to purge a zone by hand; two consecutive releases purged both zones with exit 0. **What still holds was kept** rather than deleted with it
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: nobody using the app can see a release record, a handover or the runbook. **No shipped behaviour changed on this branch** — `0.54.2`'s one note shipped in the cut, which is this same branch's earlier commit and has already merged

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: no page, nav entry, manual topic or dictionary is touched

## 6. Regression

- [ ] Any regression surface — n/a: no code path changed. `docs/release-procedure.md` is read by people, not parsed

## 7. Documentation

- [x] This plan, the record and the handover **are** the documentation, and `check-release-handover.mjs` confirms they name each other
- [ ] `docs/decisions/` entry — n/a: no design choice here. The two judgements worth keeping — the backfill not run, and `trial-host-actions` settled as stale — are in the record and on `#dfnrg`

## 8. Pre-production gate

- [ ] Every line — n/a: **this PR ships nothing.** The release it describes is deployed and verified, and the record PR is not a gate

## Defects found

None in this PR. The release's own are in the record: `#dfnrg` reproducing the same day, both Pi build caches blowing their ceiling, and the permission classifier erring mid-release.

## Left for manual verification

| # | What | Who |
|---|---|---|
| 1 | **Nothing in this PR** — three markdown files with no surface | n/a |
| 2 | The release's five `pending:` plans and its one unseen note are listed in the record | per that record |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-07

### Manual verification

Manual verification by: n/a: three internal markdown documents — nothing is served, imported or rendered to a user, and the release they describe was verified on the deployed build rather than here

### Result

Result: pass
