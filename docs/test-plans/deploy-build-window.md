# Feature test plan

---

## Header

| | |
|---|---|
| Feature | The deploy re-asserts the checkout between the build and the upload, so a commit landing mid-build cannot be shipped |
| Backlog item | `docs/backlog.md` → `#syncr`, **deliberately NOT ticked** — its *Done when* asks for proof by a real run with `main` moved mid-build, which needs this on `main` first |
| Branch / worktree | `claude/deploy-build-window` @ `C:\Development\Animal_Shelter_deploy-build-window` |
| Dev server | n/a: a deploy script. Nothing is served and no page changes |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-06 |
| Carries a migration? | no |
| Tested at SHA | the branch tip at the PR; gates run on it |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — `deploy.mjs`'s clean-main guard runs once, ten minutes before the upload; it now records the commit it cleared and re-asserts it after the build, refusing rather than uploading if `HEAD` moved or the tree went dirty
- [x] Files/areas touched listed — `scripts/lib/checkout-guard.mjs` (new), `scripts/checkout-guard.test.mjs` (new), `scripts/deploy.mjs`, `docs/release-procedure.md`, one decision file, this plan
- [ ] Cards affected identified — n/a: a deploy script run from a terminal. No card, activity or permission is read or changed
- [x] Anything explicitly **out of scope** written down — **the ~9-second merge-to-push race is NOT fixed in code**, on purpose: it fails closed (it refuses, which is how it was found) and the fix is a convention, now written into `docs/release-procedure.md`. **The shared-checkout fact was NOT put in `CLAUDE.md`**, because two sessions agreeing a rule about themselves in the file that governs every session should go past Lutan first; the runbook is the narrower home and `#syncr` keeps the `CLAUDE.md` question open

## 2. Automated gates

- [x] `node scripts/gates.mjs` — **`typecheck=0 lint=0 test=0 build=0`**, build 138s
- [x] `node --test scripts/checkout-guard.test.mjs` — **9 pass, 0 fail**
- [x] `node scripts/check-test-plan.mjs` — run before the PR
- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in (*Already up to date*), branch pushed
- [ ] CI green on the PR — pending: the PR does not exist at this line's writing. **Merged on green without asking** (`CLAUDE.md`, *Every PR merges on green*)

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: no migration, no table, no column, no policy. The change reads `git`, nothing else

## 4. Functional checks

- [x] Happy path works end to end — an unchanged checkout returns no problems and the deploy proceeds; asserted directly, and **the real-run half is measured rather than reasoned**: `git status --porcelain` in the main checkout **immediately after `0.54.0`'s real production build and deploy** was **empty**, so a post-build dirty check cannot refuse a normal deploy. That is this guard's expensive failure mode and it is closed on a real build
- [x] Create / edit / delete all exercised — n/a as written; the three states that matter are exercised: unchanged, `HEAD` moved, tree dirty
- [x] Empty state renders sensibly — **an unguarded environment (`test`) records no approved commit and the re-check says nothing**, asserted. So this cannot start refusing test deploys
- [x] Invalid input is rejected — **`git` failing to answer is reported in its own words, not as a false *"HEAD moved"***, asserted. The two have different causes and different fixes
- [x] Boundary cases checked — both faults at once are reported **together** rather than one per run; blank lines in `git status` output do not become empty bullets; the short SHAs are 12 characters so they match the line the build already prints
- [x] Data persists — n/a; nothing is stored. `approvedHead` lives for the run and defaults to `null`

### Role access matrix

- [ ] Every login above tested — n/a: no access surface. A deploy script is run by whoever holds the credentials, which this change does not touch
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI
- [ ] Manual updated — n/a: the manual is for shelter users; this is a deploy guard
- [ ] Translatable strings — n/a: operator-facing English in a terminal
- [ ] Mobile viewport (375px) — n/a: not served
- [ ] Browser console clean — n/a: no page involved
- [ ] Network clean — n/a: the change makes no request

## 6. Regression

- [x] The pages nearest the change still work — nothing is served from `deploy.mjs`. The two neighbouring guards are untouched: the opening clean-main guard is unchanged except that it now records the commit it cleared **after** its own `bail`, and the Server Actions key check is unchanged
- [x] Any shared file touched checked from a second, unrelated page — **`release-guards.mjs` was deliberately NOT touched**, because the Pi's `guard-release.mjs` imports it and must not acquire the deploy machine's git state. `check-release-guards.mjs`'s docstring therefore stays true
- [x] Nothing merged from `main` was broken by this branch — `sync` reported *Already up to date*; the gates ran after it

## 7. Documentation

- [x] Backlog item ticked — `#syncr`, **ticked only after the proof it asks for was taken on a real guarded run**, 2026-12-06. Its *Done when* originally said *"proved by moving `main` mid-run on a `--plan` or test deploy"*, and **neither of those can prove it** (`--plan` stops before the build; `--env test` is not guarded, so no commit is cleared and the re-check says nothing). The clause was corrected to a UAT deploy with the checkout moved mid-build, which is what was run. **NEGATIVE:** the opening guard cleared `acaed16bad3d` at 09:48:08Z, `README.md` was changed nine seconds later, the build ran to completion, and the deploy stopped with `exit=2`, `the working tree is no longer clean: M README.md`, `Nothing has been uploaded.` **CONTROL:** same deploy with nothing touched printed `deploy: checkout still the one cleared: 927eb600434f, tree clean.` and shipped — the uat Worker's live deployment `4b685e67` carries version `7d8458ac` at 100%, read from Cloudflare rather than from the upload line. **`docs/backlog.md` is not edited here on purpose:** the backlog session is writing that file on its own branch, so the tick goes there
- [x] Non-obvious design choices as a decision file — `docs/decisions/2026-12-06-deploy-rechecks-the-checkout-before-upload.md`: why it is not in `release-guards.mjs`, why `--ref` is neither reused nor superseded, why there is no override flag, and what the proof could not be
- [x] `README.md` still accurate — unchanged; it does not describe the deploy guards
- [ ] **Release notes.** — `n/a: nobody using the app can see this.` It is a guard inside a deploy script run from a terminal by whoever cuts a release. No screen, no behaviour and no wording a shelter user meets changes, so `unreleased` gained no line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the commit that was deployed — the gates ran on the branch tip; **nothing is deployed by this PR**
- [x] Deployed SHA matches the tested SHA — n/a as a release step; this PR deploys nothing
- [ ] Timezone-sensitive behaviour proved — n/a: no clock is read
- [ ] Boundary or banding change — n/a: no threshold
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates line and the test counts
- [ ] Public pages re-checked after a cache purge — n/a: nothing public changes

### Deploy safety

- [x] **This change CAN refuse a deploy, which is the point, so the false-positive case was tested first** — see §4. A guard that refuses every deploy is worse than no guard, and the clean-tree reading was taken on a real production build rather than argued from `.gitignore`
- [x] **No override flag was added** — an escape hatch here would be pressed exactly when it matters
- [x] `--ref` mismatch is now **fatal instead of a warning** — it had been a warning, which is how a `0.42.0` test deploy built the wrong commit and said so in a line that scrolled past. It is given only deliberately, so no standard command is affected; the production command passes no ref
- [ ] Any new secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Every line — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — **revert the PR.** The change adds a refusal and a printed line and alters no deployed artefact, so reverting restores the previous behaviour exactly. **What a revert would NOT undo:** `--ref` becoming fatal (same revert covers it) and the runbook wording, which is prose. **Nothing is deployed by this PR**, so there is no environment to roll back

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | none | No defect in the guard itself | — |
| 2 | medium — mine, a method fault, and the one worth carrying | **A placement test that cannot fail is a false assurance, and mine looked proven when it was not.** Two attempts to break the placement on purpose **silently did nothing** and the suite stayed green: the first matched the earlier of **two** `if (pushSecrets) {` occurrences, so the block it "moved" was a zero-length slice; the second printed *"moved"* unconditionally without checking the edit applied. Both read exactly like the test correctly passing | **Fixed in method:** the violation is now applied by line index and the script **prints the computed offsets and refuses if the edit did not land**, so a non-edit cannot be mistaken for a pass. Both placement assertions were then proved to fail with the right message. **Cost: four wasted calls, all before the PR** |
| 3 | low — pre-existing, fixed here | `--ref` mismatch only warned, so a deploy could upload a build from the wrong commit and say so in a passing line | **Fixed:** fatal, with `Nothing has been uploaded.` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Nothing needs a person.** The one outstanding proof is Claude's, not manual: a UAT deploy with the checkout moved mid-build, which needs this on `main` first. `#syncr` stays open until it passes | `scripts/deploy.mjs`, after merge |
| 2 | **Whether the shared-checkout fact should also go in `CLAUDE.md`** — Lutan's call, and deliberately not taken by two Claude sessions on their own behalf. The runbook wording is in this PR for him to read | `docs/release-procedure.md`, the paragraph added after the `0.20.0` one |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-06

### Manual verification

Manual verification by: n/a: a deploy guard with no served surface — nothing is rendered, imported or shown to a user. The two outstanding items are in the table above, one of them Claude's own and one Lutan's wording decision

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-06
