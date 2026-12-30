# Test plan: anhdr-phone

## Header

| | |
|---|---|
| Feature | On a phone, the animal page's photo sits at the top beside the name |
| Backlog item | `docs/backlog.md` → #anhdr t3 |
| Branch / worktree | `claude/anhdr-phone` @ `C:\Development\Animal_Shelter_anhdr-phone` |
| Dev server | port 3014 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 756f64405 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/app/residents/[id]/ResidentHub.tsx` (one class), `src/lib/releases.ts`, backlog files
- [x] Cards affected identified: none; layout only, anyone who opens an animal page
- [x] Anything explicitly **out of scope** written down: tablet and PC keep their previous layout

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: already up to date
- [x] `node scripts/gates.mjs`, every exit code 0

```
=== gates: typecheck exited 0 after 15s
=== gates: lint exited 0 after 195s
=== gates: test exited 0 after 223s
=== gates: build exited 0 after 135s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR. n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks. n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: headless Chrome at 390, 820 and 1280 wide on a resident with a photo
- [ ] Data persists. n/a: nothing is written
- [ ] Create / edit / delete. n/a: layout only
- [ ] Empty state. n/a: the no-photo box has a fixed height and was not changed
- [ ] Invalid input. n/a: no input
- [ ] Boundary cases. n/a: the change does not depend on data

### Role access matrix

- [ ] Every login above tested. n/a: no access change; photographed with an admin login
- [ ] A login without access is blocked server-side. n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry. n/a: none
- [ ] Manual updated. n/a: nothing to explain, the photo only moved up
- [ ] Translatable strings. n/a: no new strings in the app
- [x] Mobile viewport (390px): photo at the top, no overflow
- [ ] Browser console clean. n/a: a class change; not read
- [ ] Network clean. n/a: no request changed

## 6. Regression

- [x] The same page at 820 and 1280 wide looks as before
- [ ] Shared file checked from a second page. n/a: only the release notes list gained a line
- [ ] **Every fault leaves a test.** n/a: a visual alignment fault; no layout test harness exists
- [x] Nothing merged from `main` during `sync` was broken (nothing was merged)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [ ] Decision file. n/a: one class, explained in the commit message
- [x] `README.md` still accurate
- [x] **Release notes.** Line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: before and after screenshots

## 8. Pre-production gate

- [ ] Tested SHA is tip of main. deferred: release manager
- [ ] Deployed SHA matches. deferred: release manager
- [ ] Deployed to test. deferred: release manager
- [ ] Smoke-tested on test. deferred: release manager
- [ ] Timezone behaviour. n/a: no dates involved
- [ ] Band edges. n/a: no threshold logic
- [ ] Tool output pasted unedited. n/a: only the gates block above
- [ ] Public pages re-checked. n/a: signed-in page only
- [ ] Production ref line. deferred: release manager
- [ ] strip-baked-env line. deferred: release manager
- [ ] New secrets. n/a: none
- [ ] Migration ordering. n/a: no migration
- [ ] Production dry-run. n/a: no migration
- [ ] Backup. n/a: no migration
- [ ] Apply plan. n/a: no migration
- [x] Rollback position: revert the commit and redeploy; no data involved

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Lutan looks at the phone screenshot and says yes | this session, before merge |

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-30

- [ ] The manual list is checked. pending: Lutan's yes on the phone screenshot

Manual verification by: pending: Lutan's yes on the phone screenshot

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR. n/a: the file is in the PR's diff
- [ ] Handed to the production release manager. n/a: the release manager picks it up from main

Result: pass
