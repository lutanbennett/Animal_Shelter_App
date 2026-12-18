# Feature test plan — record-0-58-0-correction

## Header

| | |
|---|---|
| Feature | Correct the `0.58.0` record and handover: the broken release-mail logo IS a `cid:`, so the investigation starts at the relay rather than at `inlineLogo` |
| Backlog item | `docs/backlog.md` → `#rmaud` t11 (filed on the `backlog` branch; this PR records the measurement, the task carries the work) |
| Branch / worktree | `claude/record-0-58-0-correction` @ `C:\Development\Animal_Shelter_cut-release-0-58-0` (the release's own worktree, reused — paperwork rule 2) |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | `438202ab3` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — two documents gain one measurement each: the record's open question 2 is answered, and the handover's is answered in the same terms
- [x] Files/areas touched listed — `docs/releases/2026-12-18-0-58-0.md`, `docs/release-handover.md`, this plan. No code, no migration
- [x] Cards affected identified — none; documents change no access and no card
- [x] Anything explicitly **out of scope** written down — (a) **fixing the logo**, which is `#rmaud` t11 and not a release's to write; (b) **question 1**, whether the trial shelter's mail displayed, which only a person looking at that email can answer and is left open on purpose

**Why a correction PR rather than an edit to the next handover:** the runbook says a record that corrects itself is worth more than one that reads as though nothing moved, and the record currently states as unknown something that is now measured.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — the branch was cut from `origin/main` at `438202ab3`; nothing to merge in
- [ ] `node scripts/gates.mjs` — n/a: documents only, and `check-docs-only.mjs` gates the heavy CI jobs on exactly that
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs` — *"Current: the handover names 0.58.0"*
- [x] `node scripts/check-test-plan.mjs --base origin/main` — **run, and it is why this plan exists.** The first push had no plan and `test-plan` went red saying *"no completed test plan in this PR"*. There is no exemption for a docs-only change; the red was correct and this is the fix

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration, and this PR reads no database
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: this PR reads no database
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — **the claim this PR adds was produced by running the real code, not by reading it.** `inlineLogo` from `scripts/lib/release-mail-inline.mjs` was called against the two live URLs; it returned `inline` arrays for both and rewrote both tags to `cid:logo@release-mail`
- [ ] Data persists — n/a: markdown
- [ ] Create / edit / delete — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: no screen
- [ ] Invalid input is rejected — n/a: no input
- [x] Boundary cases checked — **both sides of the only difference between the two mails were exercised**, not just the failing one: the 19,322-byte shelter logo (~25 KB base64) and the 5,417-byte product mark (~7 KB). Both inlined, which is what rules out the silent fallback for **either**

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing in this PR | documents are not served | n/a: no screen, route or card |
| exactly `bills` | nothing in this PR | as above | n/a: as above |
| signed out | nothing in this PR | as above | n/a: as above |

- [ ] Every login above tested — n/a: this PR adds no route, screen or gate
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: release documents, not the shelter's manual
- [ ] Translatable strings — n/a: no user-facing string
- [ ] Mobile viewport (375px) — n/a: no screen
- [ ] Browser console clean — n/a: no screen
- [ ] Network clean — n/a: no screen

## 6. Regression

- [x] The pages nearest the change still work — n/a by shape, and checked anyway: no code is touched, so nothing the app serves can move
- [x] Any shared file touched checked from a second, unrelated page — `docs/release-handover.md` is read by people. **It had been rewritten since I last read it**, so it was re-read before editing rather than patched from memory, and the new text is appended to its existing reasoning instead of replacing it
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged

## 7. Documentation

- [x] Backlog item ticked **on this branch** — n/a by shape: a correction closes no item. `#rmaud` t11 was rewritten on the `backlog` branch in the same round, where follow-ups belong
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: no design choice; this is a measurement correcting a record
- [x] `README.md` still accurate — untouched
- [ ] **Release notes.** — n/a: a correction to a release record is invisible to every shelter user, Admin and product administrator
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned.** **This PR exists because an earlier claim of mine was not.** I had written that the trial shelter's logo displayed and reasoned a size hypothesis from it; Lutan never said that, and the record already withdrew it. The claim added here is the output of a run, and the thing it still cannot answer is left written as unanswered

## 8. Pre-production gate

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — `438202ab3`; this PR deploys nothing
- [x] Deployed SHA matches the tested SHA — n/a: by shape, and recorded for the release itself (`88131d491` on all four builds)
- [ ] Deployed to test — n/a: for this PR, documents are not deployed
- [ ] Smoke-tested on `test.lannacare.org` — n/a: for this PR, as above
- [ ] **Timezone-sensitive behaviour proved** — n/a: no logic in this PR
- [ ] **Both edges of a band and both sides of a boundary** — n/a: no band or boundary. The two inline sizes are two data points and this PR says in terms that **two points are not a limit**
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the sizes and the rewritten `src` come from the run
- [ ] Public pages re-checked after a cache purge — n/a: for this PR; done for the release and recorded
- [ ] `deploy: production → Supabase project <ref>` line read — n/a: for this PR; read for the release
- [ ] `strip-baked-env` seen in the deploy output — n/a: for this PR; 23 removed on all four builds, recorded
- [ ] Any new secret/env var exists in production — n/a: this PR adds none
- [ ] **A migration and code that reads it in the same PR** — n/a: no migration
- [ ] `--env production --dry-run` clean — n/a: for this PR; run for the release
- [ ] A production backup is fresh — n/a: for this PR; no schema change
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — n/a: for this PR, reverting a document reverts a document

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The first push of this PR carried no test plan and `test-plan` went red. There is no exemption for a docs-only change | **fixed** — this plan |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Did the TRIAL shelter's release email show its logo?** Both mails were inlined identically, so a binding that ignores `contentId` predicts **both** are broken. If the trial's displayed, size is doing the work; if it did not, the fault is common and simpler. **This is the one reading that decides it** | Lutan's inbox, the second `0.58.0` email; feeds `#rmaud` t11 |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-18

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the one row above; only the person who looked may tick this

Manual verification by: pending: whether the trial shelter's release email showed its logo

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager, and the release is already deployed

Result: pass

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-18
