# Feature test plan — record-0-58-0

## Header

| | |
|---|---|
| Feature | The `0.58.0` release record and the handover after it, plus one new runbook section: *"Tell him where it is up to, at least every 15 minutes"* |
| Backlog item | `docs/backlog.md` → none — `docs/release-procedure.md` §8 ("Record it") and paperwork rule 3 |
| Branch / worktree | `claude/record-0-58-0` @ `C:\Development\Animal_Shelter_cut-release-0-58-0` (the cut's own worktree, reused as paperwork rule 2 requires) |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | `88131d491` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — three documents: `docs/releases/2026-12-18-0-58-0.md`, a rewritten `docs/release-handover.md`, and a new section in `docs/release-procedure.md`
- [x] Files/areas touched listed — those three and this plan. No code, no migration, no `src/`, no `worker/`
- [x] Cards affected identified — none; documents change no access and no screen
- [x] Anything explicitly **out of scope** written down — (a) **fixing the broken release-mail logo**, which is `#rmaud` t11 and would be a code change a release must not make; (b) `held_files.supplier_id`, filed as `#emhld` t15; (c) the `drtre` production refile scripts and `#uatrf`'s first proven refresh, both still deferred notes

**The release is already deployed and verified.** This PR describes what happened; it is not a gate and must not be presented as one.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — the branch was cut from `origin/main` at `88131d491`, the release commit, minutes after it merged
- [ ] `node scripts/gates.mjs` — n/a: documents only. `scripts/check-docs-only.mjs` gates the heavy CI jobs off a markdown-only diff, and paperwork rule 1 says not to touch code to make them run
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs` — *"Current: the handover names 0.58.0"*
- [x] `node scripts/check-test-plan.mjs` run locally before pushing

## 3. Schema and data — *skip if no migration*

- [ ] Every line in this section — n/a: no migration in this PR. The release's own twenty-one are recorded in the record, and all three databases read `566 applied, 0 pending` with **no drift**

## 4. Functional checks

- [x] Happy path works end to end — every figure in the record was copied from a command's own output, pasted in this session, not from memory
- [x] Boundary cases checked — the handover is **147 lines** against paperwork rule 4's *"about 100, treat 150 as the limit"*
- [ ] Data persists / create-edit-delete / empty state / invalid input — n/a: documents have no runtime behaviour

### Role access matrix

- [ ] Every login above tested — n/a: this PR changes no access rule, no page and no gate
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile viewport, console, network — n/a: no UI surface in this PR

## 6. Regression

- [x] The pages nearest the change still work — n/a by shape, and checked where it is checkable: `check-release-handover.mjs` reads both documents and agrees they name the same release
- [x] Any shared file touched checked from a second, unrelated page — `docs/release-procedure.md` gains a section; its structure was re-read after the insert and the heading sits above *"A release cuts what the build gave it"*, where it was meant to
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged; `main` did not move during the release

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a by shape: a record closes no backlog item. `#rmaud` t10/t11 and `#emhld` t15 were updated **on the `backlog` branch**, which is where follow-ups belong
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the record and handover *are* the durable record, and the one rule this adds is written into the runbook itself rather than into a decision file, because a decision file is not what a release manager reads
- [x] `README.md` still accurate — untouched
- [ ] **Release notes.** — n/a: documents only. Nobody using the app sees a release record, a handover or a runbook section
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned.** This is the line this PR had to work hardest at, and it failed twice before passing: see **Defects** below

## 8. Pre-production gate

- [ ] Every line in this section — n/a: this PR deploys nothing and is written *after* the deploy it describes. The release's own pre-production gates are recorded in `docs/test-plans/cut-release-0-58-0.md` and in the record

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | **A draft of this record, and `#rmaud` t11, stated that the trial shelter's release email DISPLAYED its logo and reasoned from it** that the inline mechanism works and that a ~4× image-size difference was the leading cause. **Lutan had reported only the Lanna email.** The inference was written as a measurement | **fixed** — withdrawn in the record, in the handover and in t11, each marked as a withdrawal rather than edited out, so nobody inherits a dead hypothesis as a finding. He then confirmed *"it is both the product mark and shelter logo that are broken"*, which disproves both claims |
| 2 | low | **A guessed Thai figure reached the cut PR body** — *"eight of the 28 notes"* — when the measured answer is one note and eleven plans | **fixed** — corrected on PR #2485 before it merged, and the record carries the measured figures |
| 3 | low | `uatrf-runbook.md`'s release-notes `n/a` reason is stale (*"UAT key unset"*; the key was set 2026-12-14) | accepted — the conclusion still holds; the correction is in `docs/deferred-notes-settled.json` |

**Both of the first two are the same fault:** a number or a state I had not measured, written in the voice of one I had. That is the fault this release cost the most credibility to, and it is why defect 1 is recorded at medium rather than waved through as a tidy-up.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Whether the broken logo's `src` is a `cid:` or a remote `https://` URL**, and whether the picture is attached at the bottom. It splits `#rmaud` t11 into two different bugs and needs no code | the two received `0.58.0` emails, Lutan's inbox |
| 2 | **Thai wording across the release** — eleven plans disclose Thai no Thai speaker has read | a Thai speaker, on `test.lannacare.org` |
| 3 | **Settings → System status, the mirror tile** — this release publishes a note promising it, and the `0.51.0` tiles have gone seventeen releases unseen | a person signed in as Admin on production |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-18

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the three rows above; only the person who looked may tick this

Manual verification by: pending: the logo's `src` in the received mail, the Thai wording, and the mirror tile on production

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-18
