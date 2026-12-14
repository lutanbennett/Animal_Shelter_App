# Feature test plan

## Header

| | |
|---|---|
| Feature | The `0.57.1` release record and the handover after it |
| Backlog item | n/a: release paperwork, not a backlog item (`docs/release-procedure.md` §8 and paperwork rules 2–4) |
| Branch / worktree | `claude/record-0-57-1` @ `C:\Development\Animal_Shelter_cut-release-0-57-1` (the cut's own worktree, reused per paperwork rule 2) |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch at gates time, branched from `origin/main` at `7de6401cc` |

## 1. Scope and risk

- [x] Change is described in one sentence — add `docs/releases/2026-12-14-0-57-1.md` and rewrite `docs/release-handover.md` as the delta after `0.57.1`
- [x] Files/areas touched listed — those two files and this plan. Nothing else; no code, no schema, no migration
- [ ] Cards affected identified — n/a: documents only, nothing reads a card
- [x] Anything explicitly **out of scope** written down — **`docs/release-procedure.md` was NOT edited**, and its standing fact *"A major release currently mails ONE person"* is **still false**, named by `0.57.0`'s record and handover and now by this one. **A release writes no commits beyond its own paperwork.** Nor was `UAT_REFRESH_ACCESS_TOKEN` pushed (§1 of the handover), nor the auth-mail pair settled, nor `#tpres`/`#tpres.t3`/`terser` fixed, nor any of the twelve items awaiting Lutan's eyes closed

## 2. Automated gates

- [x] The worktree is the cut's own, re-pointed with `git checkout -b claude/record-0-57-1 origin/main` (paperwork rule 2; `git checkout main` in a second worktree is refused)
- [x] `node scripts/check-release-handover.mjs` — *Current: the handover names 0.57.1*, against the newest record `docs/releases/2026-12-14-0-57-1.md`
- [x] `node scripts/check-test-plan.mjs --base origin/main` — **exit 0** on this plan
- [ ] `node scripts/gates.mjs` — n/a: **documents only.** No file in this PR is read by `next build`, `tsc`, `eslint` or any test. `check-docs-only.mjs` decides the same for CI, which is why the heavy jobs skip (paperwork rule 1)
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and **`audit` will show `skipped`** because this PR changes no `package.json` — which is not a pass, it means nothing was checked, on purpose

## 3. Schema and data — *skip if no migration*

- [ ] n/a: no migration. **The release's three were applied to production and UAT, read back as `0 pending` with matching checksums, and judged by the two card checks on both sides**, which is that release's evidence and not this PR's

## 4. Measurements

- [x] **Every figure in the record is a command's own output**, read from the command and not through a pipe. Lutan's production log was decoded from UTF-16 first (`tr -d '\000'`), the documented shape of a log PowerShell's `tee` writes
- [x] **The one-press proof is `wrangler deployments list --env production`** reporting `(100%) 7c010af9`, tag `v0.57.1`, the same id the deploy printed as its `Current Version ID`
- [x] **The no-mail claim is the deploy's own line**, on all three environments — *no major release new to <env> (was 0.57.0), so no email* — paired in the cut with the assertion `majorReleasesSince("0.57.0") → []` **and** its presence control
- [x] **The `main did not move` claim is CHECKED, not asserted** — `git log` and `git status -sb` both read `7de6401cc` from the cut's merge to the end of the upload, which is the claim `0.57.0`'s record got wrong by seven minutes. It holds because the Backlog session was asked to hold its merges and confirmed in writing
- [x] **My own `--secrets` reading was corrected before it could cost anything, and the correction is labelled as one** in the record and as §1 of the handover: the cut plan said the deploy took `--secrets`, and `--plan --secrets` showed it exits 2 and would push two secrets production deliberately lacks

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: documents only
- [x] **The record states what it cannot say**, rather than folding it into the pass: nothing behind sign-in looked at, no Thai read, no browser cache check, the code-identity check vacuous for the sixth time, and no claim about what the auth-mail route would have done had `--secrets` run

## 6. Regression

- [x] `docs/release-handover.md` is read by the next release manager and by `check-release-handover.mjs`, which passes. **123 lines**, inside the ~100 aim's tolerance and well under the 150 limit
- [x] `docs/releases/<date>.md` is read by `release-prs.mjs`, which takes the range start from the newest record's `**Commit**` line. **This record's first line carries `7de6401cc` in that exact shape**, so the next release's range starts correctly
- [x] The record is **not** under `docs/test-plans/`, so it cannot satisfy a feature's gate (`check-test-plan.mjs` rejects it there)
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan, the record and the handover are the documentation
- [ ] `docs/decisions/` entry — n/a: the paperwork makes no design choice. The judgement worth keeping — run `--plan --secrets` before handing a command over — is the handover's §1 and belongs to `#uatrf` t8, where the Backlog session has recorded it
- [x] `README.md` still accurate — unchanged
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: release paperwork; no shelter user or Admin sees a record or a handover
- [x] Commit messages say why, not just what
- [x] **The handover is a DELTA and within its ceiling** — it cites the record rather than repeating it

## 8. Pre-production gate

- [ ] Tested SHA / deployed SHA / deployed to test / smoke-tested — n/a: **this PR deploys nothing.** `0.57.1` was deployed and verified before this record was written, which is what the record describes
- [ ] Release mail expected — n/a: no release is cut by this PR. `majorReleasesSince` is untouched
- [ ] New secret or env var — n/a: none. **The release's own new secret was deliberately not pushed**, which the record and the handover both explain
- [ ] Migration ordering — n/a: no migration
- [x] **Rollback position stated**: reverting this PR removes a record and restores the previous handover. **It changes nothing that runs**, and it does not and cannot undo the `0.57.1` deploy or the three migrations

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **My cut plan said the production deploy took `--secrets`, and that was wrong** — `--plan --secrets` exits 2 (three Google secrets are `.env.local`-only) and would additionally push `SEND_EMAIL_HOOK_SECRET` and `RESEND_API_KEY`, which production deliberately lacks | `docs/test-plans/cut-release-0-57-1.md` §5 and §8 | **Caught before the hand-over and corrected in the record and the handover rather than quietly dropped.** The plain command went over; the cut plan is left as it merged, because a release writes no commits beyond its paperwork and the correction is more useful attached to the outcome than hidden in a tidied plan |
| 2 | **`docs/release-procedure.md` still carries *"A major release currently mails ONE person"***, false since `#rmaud` | the runbook | **Named, not fixed here — second release running.** It is a standing fact in the runbook, so correcting it is a commit of its own; this release mailed nobody, so nothing it did depended on the wrong sentence |
| 3 | **The code-identity check was vacuous for the sixth consecutive release** — all six builds came from one SHA, so there is no pair to diff | the release itself | **Recorded as vacuous rather than as a pass**, as the runbook requires. `0.54.2` is the last real exercise |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| | | *(empty — the release's own outstanding items are listed in the record and belong to their plans, not to this one)* |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-14

### Manual verification

Manual verification by: n/a: the list above is empty — this PR adds two documents, there is no screen to look at, and the release they describe was verified before they were written

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass with accepted defects
