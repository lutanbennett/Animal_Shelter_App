# Feature test plan

## Header

| | |
|---|---|
| Feature | The `0.57.3` release record and the handover after it |
| Backlog item | n/a: release paperwork, not a backlog item (`docs/release-procedure.md` §8 and paperwork rules 2–4) |
| Branch / worktree | `claude/record-0-57-3` @ `C:\Development\Animal_Shelter_cut-release-0-57-3` (the cut's own worktree, reused per paperwork rule 2) |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-16 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch, branched from `origin/main` at `76e5da880` |

## 1. Scope and risk

- [x] Change is described in one sentence — add `docs/releases/2026-12-16-0-57-3.md` and rewrite `docs/release-handover.md` as the delta after `0.57.3`
- [x] Files/areas touched listed — those two files and this plan. No code, no schema, no migration
- [ ] Cards affected identified — n/a: documents only
- [x] Anything explicitly **out of scope** written down — **dev's two orphan `schema_migrations` rows were NOT cleared** (`#vmail` t6/t7 hold the `--forget` pass, and clearing a row is a write to a database, not paperwork). **`docs/test-plans/vmail-handler.md` was NOT edited** — there was nothing wrong with it, as the record says. **`docs/release-procedure.md`'s false standing fact was NOT corrected** (fourth release). **The new `semver` advisory was NOT assessed**, nor `terser`. **No backlog item was filed**: filing is the backlog manager's, and both findings are already on `#vmail`

## 2. Automated gates

- [x] The worktree is the cut's own, re-pointed with `git checkout -b claude/record-0-57-3 origin/main` (paperwork rule 2)
- [x] `node scripts/check-release-handover.mjs` — *Current: the handover names 0.57.3*, against the newest record
- [x] `node scripts/check-test-plan.mjs --base origin/main` — **exit 0** on this plan
- [ ] `node scripts/gates.mjs` — n/a: **documents only.** `check-docs-only.mjs` decides the same for CI, so the heavy jobs skip (paperwork rule 1)
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and **`audit` will show `skipped`** because this PR changes no `package.json` — not a pass, it means nothing was checked, on purpose

## 3. Schema and data — *skip if no migration*

- [ ] n/a: no migration in this PR. **The release's five are described in the record**, applied to UAT then production before any build, read back as 545 applied / 0 pending with matching checksums on both

## 4. Measurements

- [x] **Every figure in the record is a command's own output.** Lutan's production log was decoded from UTF-16 first (`tr -d '\000'`)
- [x] **The one-press proof is `wrangler deployments list --env production`** reporting **(100%) `eb15516f`**, tag `v0.57.3`, the same id his deploy printed as its `Current Version ID`
- [x] **The `bill_kinds` prediction was written in the cut plan BEFORE the apply and is reported against what happened** — 42 → 46 on each database, two kinds per shelter across two shelters
- [x] **The migration finding was corrected twice before it was written down**, and the record keeps the order: `EDITED AFTER APPLY` on dev → production and UAT checksums matching and the edit an ancestor of the release SHA → `pg_policy` on all three → **`--drift test` naming two orphan rows, one of them a file that has never existed in git** (`git log --all -- "supabase/migrations/0545*"` returns nothing). The first two explanations were wrong and are shown as such
- [x] **The code-identity check is reported as a real pass, not a trivial one** — the allow-listed diff between `8f035c467` and `76e5da880` is empty, the only differing file being `docs/backlog-tasks.json`
- [x] **A correction of mine is carried as a correction**: I reported `vmail-handler.md` as naming the wrong migration; the Backlog session read line 13 and I was wrong. The record says I grepped the name and did not read the line

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: documents only
- [x] **The record states what it cannot say**: nothing behind sign-in looked at, no Thai read, no browser cache check, and neither the UAT refresh nor an incoming mail exercised end to end

## 6. Regression

- [x] `docs/release-handover.md` is read by the next release manager and by `check-release-handover.mjs`, which passes. **110 lines**, inside the ~100 aim's tolerance and well under the 150 limit
- [x] `docs/releases/<date>.md` is read by `release-prs.mjs`, which takes its range start from the newest record's `**Commit**` line. **This record's first line carries `8f035c467` in that exact shape** — the release SHA, not the commit the Workers built from, which is what the next range must start at
- [x] The record is **not** under `docs/test-plans/`, so it cannot satisfy a feature's gate
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan, the record and the handover are the documentation
- [ ] `docs/decisions/` entry — n/a: the paperwork makes no design choice. The judgement worth keeping — that `--status` cannot tell *edited* from *applied from a file that was never committed*, and `--drift` can — is the handover's §1
- [x] `README.md` still accurate — unchanged
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: release paperwork; no shelter user or Admin sees a record or a handover
- [x] Commit messages say why, not just what
- [x] **The handover is a DELTA and within its ceiling**

## 8. Pre-production gate

- [ ] Tested SHA / deployed SHA / deployed to test / smoke-tested — n/a: **this PR deploys nothing.** `0.57.3` was deployed and verified before this record was written
- [ ] Release mail expected — n/a: no release is cut by this PR
- [ ] New secret or env var — n/a: none. The release used no `--secrets`; the Worker read 24 secrets on both sides of it
- [ ] Migration ordering — n/a: no migration
- [x] **Rollback position stated**: reverting this PR removes a record and restores the previous handover. **It changes nothing that runs**, and cannot undo the deploy or the five migrations

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **An applied migration was edited in place, and the policy it adds reached dev as a migration that was never committed** — `0544` edited by `235dd0fce`; dev holds a `schema_migrations` row for `0545_bills_email_refusals_definer_all.sql`, a file absent from every branch | dev's `schema_migrations`, and `CLAUDE.md`'s *applied files are never edited* | **Recorded in full rather than filed, because filing is the backlog manager's and both halves are already `#vmail` t6/t7.** The outcome is sound everywhere — the policy is present on all three databases and both deployed ones match `main` — **because the edit landed before they were applied, which is the order being lucky.** The durable lesson is in the handover: `--drift` distinguishes what `--status` cannot |
| 2 | **I reported a test plan as wrong and it was not** — `vmail-handler.md` names `0544` on the row that states what it carries | my own reading, corrected in the record | **Corrected in place and labelled as mine.** The Backlog session checked rather than accepting it; before calling a plan wrong, read the row that says what it carries |
| 3 | **A NEW moderate advisory is in the production tree** — `semver` 7.8.5, *ReDoS in range parsing*, via `next → sharp`; four moderates now unassessed, `terser` for the fifth release | `npm run audit:prod` | **Accepted and named.** Moderate, so neither gate acts on it; `sharp` parses its own version strings. A stream's work, not a release's |
| 4 | **`docs/release-procedure.md` still carries *"A major release currently mails ONE person"***, false since `#rmaud` | the runbook | **Named, not fixed — fourth release.** This release mailed nobody, so nothing depended on the wrong sentence |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| | | *(empty — the release's own outstanding items are listed in the record and belong to their plans, not to this one)* |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-16

### Manual verification

Manual verification by: n/a: the list above is empty — this PR adds two documents, there is no screen to look at, and the release they describe was verified before they were written

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass with accepted defects
