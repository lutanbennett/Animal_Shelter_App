# Feature test plan

## Header

| | |
|---|---|
| Feature | The `0.57.0` release record and the handover after it |
| Backlog item | n/a: release paperwork, not a backlog item (`docs/release-procedure.md` §8 and paperwork rules 2–4) |
| Branch / worktree | `claude/record-0-57-0` @ `C:\Development\Animal_Shelter_cut-release-0-57-0` (the cut's own worktree, reused per paperwork rule 2) |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch at gates time, branched from `origin/main` at `aa8cc3ba5` |

## 1. Scope and risk

- [x] Change is described in one sentence — add `docs/releases/2026-12-13-0-57-0.md` and rewrite `docs/release-handover.md` as the delta after `0.57.0`
- [x] Files/areas touched listed — those two files and this plan. Nothing else; no code, no schema, no migration
- [ ] Cards affected identified — n/a: documents only, nothing reads a card
- [x] Anything explicitly **out of scope** written down — **`docs/release-procedure.md` was NOT edited**, although the record and the handover both say it must be: its standing fact *"A major release currently mails ONE person"* is now false. **A release writes no commits beyond its own paperwork**, so the correction is named for whoever edits it next, not made here. Nor were any of the three backlog items raised in this release fixed (`#tpres`, `#tpres.t3`, `#tersr`), nor the two unfinished plans completed, nor `chooseMailLogo` wired into the release mail

## 2. Automated gates

- [x] The worktree is the cut's own, re-pointed with `git checkout -b claude/record-0-57-0 origin/main` (paperwork rule 2; `git checkout main` in a second worktree is refused)
- [x] `node scripts/check-release-handover.mjs` — *Current: the handover names 0.57.0*, against the newest record `docs/releases/2026-12-13-0-57-0.md`
- [x] `node scripts/check-test-plan.mjs --base origin/main` — **exit 0** on this plan
- [ ] `node scripts/gates.mjs` — n/a: **documents only.** No file in this PR is read by `next build`, `tsc`, `eslint` or any test. `check-docs-only.mjs` decides the same for CI, which is why the heavy jobs skip (paperwork rule 1)
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and **`audit` will show `skipped`** because this PR changes no `package.json` — which is not a pass, it means nothing was checked, on purpose

## 3. Schema and data — *skip if no migration*

- [ ] n/a: no migration. **The release's fourteen are described in the record and were applied and read back before any build**, which is that release's evidence, not this PR's

## 4. Measurements

- [x] **Every figure in the record is a command's own output**, read from the command and not through a pipe. The deploy figures are read from the three deploy logs, Lutan's decoded from UTF-16 first (`tr -d '\000'`), which is the documented shape of a log PowerShell's `tee` writes
- [x] **The one-press proof is `wrangler deployments list --env production`** reporting `(100%) 5daab1d2…`, tag `v0.57.0`, the same id the deploy printed
- [x] **The mail prediction was written into the record BEFORE the send** and is reported against what arrived: three classes, three emails, the known skip on Lanna's
- [x] **`clinic-visit-costs` output is deliberately absent** from the record and from this plan, on the check's own instruction (*"Keep its output out of PRs and test plans — this repo is public"*). It was run on both databases
- [x] **Two corrections from the Backlog session are carried as corrections, with its figures preferred over mine** — the placeholder breakdown (nine, of which six are `#tpcpy`'s and already closed) and the checker being narrowed by scope rather than by pattern, which I verified at `check-test-plan.mjs:314` and `:317` before accepting
- [x] **One correction from Lutan is carried the same way** — the shelter-logo rule was built for the password mail, so the release mail was never in its scope. My earlier framing of it as a small fix is replaced in the record, and the replacement says so in those words

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: documents only
- [x] **The record states what it cannot say**, rather than folding it into the pass: twenty plans awaiting a person, Thai on 20 of 25 notes, the two shelter emails' logo, the code-identity check vacuous for the fifth time, and nothing behind a sign-in looked at

## 6. Regression

- [x] `docs/release-handover.md` is read by the next release manager and by `check-release-handover.mjs`, which passes
- [x] `docs/releases/<date>.md` is read by `release-prs.mjs`, which takes the range start from the newest record's `**Commit**` line. **This record's first line carries `aa8cc3ba5` in that exact shape**, so the next release's range starts correctly
- [x] The record is **not** under `docs/test-plans/`, so it cannot satisfy a feature's gate (`check-test-plan.mjs` rejects it there)
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan, the record and the handover are the documentation
- [ ] `docs/decisions/` entry — n/a: the paperwork makes no design choice. The decisions this release surfaced are named in the record and belong to their items (`#tpres`, `#tpres.t3`, `#tersr`, `#mlogo`/`#rmaud`)
- [x] `README.md` still accurate — unchanged
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: release paperwork; no shelter user or Admin sees a record or a handover
- [x] Commit messages say why, not just what
- [x] **The handover is a DELTA and within its ceiling** — it cites the record rather than repeating it, and comes in under the ~100-line aim and the 150-line limit

## 8. Pre-production gate

- [ ] Tested SHA / deployed SHA / deployed to test / smoke-tested — n/a: **this PR deploys nothing.** `0.57.0` was deployed and verified before this record was written, which is what the record describes
- [ ] Release mail expected — n/a: no release is cut by this PR. `majorReleasesSince` is untouched
- [ ] New secret or env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [x] **Rollback position stated**: reverting this PR removes a record and restores the previous handover. **It changes nothing that runs**, and it does not and cannot undo the `0.57.0` deploy, the fourteen migrations or the three emails

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **`docs/release-procedure.md` carries a standing fact that is now false** — *"A major release currently mails ONE person"* | the runbook | **Named, not fixed here.** `#rmaud` made it one email per recipient class, proved by three delivered emails. A release writes no commits beyond its paperwork; the record and the handover both say to reword it |
| 2 | **I framed the shelter logo on release mail as a missed call before checking its scope** | my own reading, corrected in the record | **Corrected in place, with the correction labelled as one.** Lutan's *"that was for password emails"* is right: `chooseMailLogo()`'s only caller is the auth route, and `#rmaud` left the release mail on the product mark deliberately |
| 3 | **I ran two dev-only harness scripts against production during the pre-flight** | `check-admin-by-flag.mjs`, `check-user-roles-aal2.mjs` | **Recorded in the release record rather than dropped.** Both are `begin … raise exception` harnesses that cannot commit; both failed on a not-null constraint before their assertions; production's roles were re-read afterwards and hold no harness row |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| | | *(empty — the release's own outstanding items are listed in the record and belong to their plans, not to this one)* |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-13

### Manual verification

Manual verification by: n/a: the list above is empty — this PR adds two documents, there is no screen to look at, and the release they describe was verified before they were written

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass with accepted defects
