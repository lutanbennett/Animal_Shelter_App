# Feature test plan

## Header

| | |
|---|---|
| Feature | Correct one false claim in the `0.57.0` release record: `main` DID move during verification |
| Backlog item | n/a: release paperwork, not a backlog item |
| Branch / worktree | `claude/record-0-57-0-fix` @ `C:\Development\Animal_Shelter_cut-release-0-57-0` |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | branched from `origin/main` at `9946ab2ce` |

## 1. Scope and risk

- [x] Change is described in one sentence — the record said *"`main` did not move once from the cut's merge to the end of verification"*; it did move, so the claim is replaced with the measurement and the narrower true statement, and the handover gains the lesson
- [x] Files/areas touched listed — `docs/releases/2026-12-13-0-57-0.md`, `docs/release-handover.md`, and this plan. No code, no schema
- [ ] Cards affected identified — n/a: documents only
- [x] Anything explicitly **out of scope** written down — **nothing else in the record is restated or re-verified.** The deploy, the migrations and the three emails are unchanged and were measured at the time. **No other claim was re-audited**, so this PR does not assert that the rest is correct, only that this one line was not

## 2. Automated gates

- [x] `node scripts/check-release-handover.mjs` — *Current: the handover names 0.57.0*
- [x] `node scripts/check-test-plan.mjs --base origin/main` — exit 0 on this plan
- [x] **The handover is back within its ceiling** — 150 lines after the correction, having gone to 154; two paragraphs were compressed rather than the lesson dropped
- [ ] `node scripts/gates.mjs` — n/a: documents only; no file here is read by `next build`, `tsc`, `eslint` or any test
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. **`audit` will show `skipped`** (no `package.json` change), which is not a pass

## 3. Schema and data — *skip if no migration*

- [ ] n/a: no migration

## 4. Measurements

- [x] **The error was found by reading `git log` on `main` after the record merged**, not by review: `b6d3a2ca4 Merge branch 'backlog'` is dated **`2026-12-13T15:06:12Z`**
- [x] **The deploy's own timing is what makes the correction a narrowing rather than a retraction** — the production Worker version was created at **14:59:18Z**, seven minutes before that merge, and the deploy printed `checkout still the one cleared: aa8cc3ba56a9, tree clean.`
- [x] **So the merge landed in the verification-and-paperwork window, not the build-and-upload window**, which is what the hold existed to protect
- [x] **The correction is labelled as a correction in the record**, in the place the wrong sentence stood, rather than silently rewritten

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: documents only
- [x] **The handover carries the lesson, not just the fix**: claim the hold narrowly and check it with one `git log` before writing it

## 6. Regression

- [x] `check-release-handover.mjs` still passes, so the handover still names the newest record
- [x] The record's `**Commit**` line is untouched, so `release-prs.mjs` still reads `aa8cc3ba5` as the next release's range start
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This is itself a documentation correction
- [ ] `docs/decisions/` entry — n/a: no design choice
- [x] `README.md` still accurate — unchanged
- [ ] **Release notes.** Would a shelter user notice? — n/a: nobody outside the release sees a record or a handover
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested / deployed / smoke-tested / release mail / migration ordering — n/a: **this PR deploys nothing and changes nothing that runs.** `0.57.0` was deployed and verified before the record was written, and this corrects one sentence in the description of it
- [x] **Rollback position stated** — reverting restores the wrong sentence. It affects nothing that runs

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **The release record claimed `main` never moved, and it had** | `docs/releases/2026-12-13-0-57-0.md` | **Fixed here, and labelled as a correction in place.** The claim was checkable in one `git log` and I wrote it from the hold being agreed rather than from the log. The narrower claim — nothing moved between the cut's merge and the end of the upload — is true and is what the record now says |
| 2 | **The hold was not lifted in words before the Backlog session resumed merging** | process, not a file | **Recorded, not charged to anyone.** The merge came after the deploy finished, so nothing was at risk; but I had said I would message when merges could resume and had not yet done so when it merged. Lifting the hold explicitly is the step to keep |
| 3 | **A SECOND false claim from the same grep: the record said `chooseMailLogo` has no callers anywhere** | `docs/releases/2026-12-13-0-57-0.md`, `docs/release-handover.md` | **Fixed here, labelled as a correction.** A careful re-grep shows `shelterMailLogoUrl` (its wrapper) has **four** callers — the auth mail, the adopter invite, the supplier email and the status alerts. **The rule is live; the release mail is the one mail that does not use it.** The corrected finding is sharper than the wrong one, and names why: `deploy.mjs` is a Node script and cannot import `@/lib/shelter-settings` |
| 4 | **The same unreliable grep produced both false claims, and I did not notice the first time** | my method, not a file | **Recorded.** The first run searched `.` with `--include` filters and returned nothing; a scoped re-run returned seven hits. **A grep that returns ZERO is a result to re-run from a different angle before writing it down**, especially when it is about to become the basis of a finding |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| | | *(empty)* |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-13

### Manual verification

Manual verification by: n/a: the list above is empty — two documents change, there is no screen to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass
