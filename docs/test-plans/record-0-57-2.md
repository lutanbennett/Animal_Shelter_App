# Feature test plan

## Header

| | |
|---|---|
| Feature | The `0.57.2` release record and the handover after it |
| Backlog item | n/a: release paperwork, not a backlog item (`docs/release-procedure.md` §8 and paperwork rules 2–4) |
| Branch / worktree | `claude/record-0-57-2` @ `C:\Development\Animal_Shelter_cut-release-0-57-2` (the cut's own worktree, reused per paperwork rule 2) |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch, branched from `origin/main` at `84567ec8a` |

## 1. Scope and risk

- [x] Change is described in one sentence — add `docs/releases/2026-12-14-0-57-2.md` and rewrite `docs/release-handover.md` as the delta after `0.57.2`
- [x] Files/areas touched listed — those two files and this plan. No code, no schema, no migration
- [ ] Cards affected identified — n/a: documents only, nothing reads a card
- [x] Anything explicitly **out of scope** written down — **`docs/release-procedure.md` was NOT edited**, and its standing fact *"A major release currently mails ONE person"* is still false, now named by three consecutive records. **The first real UAT refresh was NOT run** (`#uatrf` t3/t10/t12, his press). **No tag was printed on the `tg.` hosts.** **The auth-mail pair was NOT set.** **`terser` was NOT assessed.** **No backlog item was filed** for the load-sensitive end-to-end test; it is named in the record for whoever grooms next

## 2. Automated gates

- [x] The worktree is the cut's own, re-pointed with `git checkout -b claude/record-0-57-2 origin/main` (paperwork rule 2; `git checkout main` in a second worktree is refused)
- [x] `node scripts/check-release-handover.mjs` — *Current: the handover names 0.57.2*, against the newest record `docs/releases/2026-12-14-0-57-2.md`
- [x] `node scripts/check-test-plan.mjs --base origin/main` — **exit 0** on this plan
- [ ] `node scripts/gates.mjs` — n/a: **documents only.** No file in this PR is read by `next build`, `tsc`, `eslint` or any test; `check-docs-only.mjs` decides the same for CI, which is why the heavy jobs skip (paperwork rule 1)
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and **`audit` will show `skipped`** because this PR changes no `package.json` — not a pass, it means nothing was checked, on purpose

## 3. Schema and data — *skip if no migration*

- [ ] n/a: no migration in this PR **and none in the release**. All three databases read 540 applied, 0 pending throughout, which the record states rather than leaves implied

## 4. Measurements

- [x] **Every figure in the record is a command's own output.** Lutan's production log was decoded from UTF-16 first (`tr -d '\000'`), the documented shape of a log PowerShell's `tee` writes
- [x] **The one-press proof is `wrangler deployments list --env production`** reporting **(100%) `8a4e1938`**, tag `v0.57.2`, the same id his deploy printed as its `Current Version ID`
- [x] **The no-mail claim is the deploy's own line on all three environments**, paired in the cut with `majorReleasesSince("0.57.1") → []` **and** its presence control
- [x] **The purge finding was PREDICTED before the press and confirmed twice** — exit 1 before his deploy, exit 0 after it, both having purged both zones. The failing line is quoted verbatim in the record, and the general shape (a release that adds a host to a **production** route cannot pass the purge until his deploy runs) is stated as the lesson
- [x] **The re-cut's premise was measured, not accepted** — `git merge-base --is-ancestor 044077582 e8a593f5e` is yes, and the same check was run inside the discarded worktree before it was removed. The record says he was told and chose to re-cut anyway
- [x] **The `--force` used to remove the discarded worktree is disclosed** in the record, the handover and the cut plan, with the reason `done` refused without it
- [x] **The clone stylesheet difference is reported with the comparison that matters** — *identical to the build* within each clone — and against `0.55.2`'s note that differing is normal, rather than as a new fault

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: documents only
- [x] **The record states what it cannot say**: nothing behind sign-in looked at, no Thai read, no browser cache check, the code-identity check vacuous for the seventh time, and **no claim that a refresh now completes** — only that the Worker carries the call and the secret is present

## 6. Regression

- [x] `docs/release-handover.md` is read by the next release manager and by `check-release-handover.mjs`, which passes. **123 lines**, inside the ~100 aim's tolerance and under the 150 limit
- [x] `docs/releases/<date>.md` is read by `release-prs.mjs`, which takes the range start from the newest record's `**Commit**` line. **This record's first line carries `84567ec8a` in that exact shape**
- [x] The record is **not** under `docs/test-plans/`, so it cannot satisfy a feature's gate
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan, the record and the handover are the documentation
- [ ] `docs/decisions/` entry — n/a: the paperwork makes no design choice. The two judgements worth keeping — that an empty `unreleased` can still owe a note, and that a production purge cannot pass before the last deploy on a release that adds a host — are the handover's §1 and §2
- [x] `README.md` still accurate — unchanged
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: release paperwork; no shelter user or Admin sees a record or a handover
- [x] Commit messages say why, not just what
- [x] **The handover is a DELTA and within its ceiling** — it cites the record rather than repeating it

## 8. Pre-production gate

- [ ] Tested SHA / deployed SHA / deployed to test / smoke-tested — n/a: **this PR deploys nothing.** `0.57.2` was deployed and verified before this record was written
- [ ] Release mail expected — n/a: no release is cut by this PR
- [ ] New secret or env var — n/a: none. The release used no `--secrets` and the Worker read 24 secrets on both sides of it
- [ ] Migration ordering — n/a: no migration
- [x] **Rollback position stated**: reverting this PR removes a record and restores the previous handover. **It changes nothing that runs**, and it cannot undo the `0.57.2` deploy

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **`docs/release-procedure.md` still carries *"A major release currently mails ONE person"***, false since `#rmaud` | the runbook | **Named, not fixed — third release running.** Neither release today mailed, so nothing depended on the wrong sentence. Correcting a standing fact is a commit of its own, and a release writes no commits beyond its paperwork |
| 2 | **An end-to-end test is indistinguishable from a real fault while the machine is loaded** — `scripts/pi/ups-shutdown.e2e.test.mjs` | the gates | **Recorded in the release record rather than filed, because filing is the backlog manager's and this is a release.** Four runs are the evidence: one red under load, three green since, plus 7 of 7 solo |
| 3 | **The code-identity check was vacuous for the seventh consecutive release** | the release itself | **Recorded as vacuous rather than as a pass.** `0.54.2` is the last real exercise |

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
