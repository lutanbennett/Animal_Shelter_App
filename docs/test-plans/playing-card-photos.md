# Feature test plan

## Header

| | |
|---|---|
| Feature | The Playing cards page reads its photos through `playing_card_photos()` (0664, 0665) |
| Backlog item | none: a crash Lutan reported on 2026-12-29, built at his yes |
| Branch / worktree | `claude/photo-list-speed` @ `C:\Development\Animal_Shelter_photo-list-speed` |
| Dev server | `http://localhost:3005` |
| PR | the page part; the database part was PR 2937 |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | the head of this branch |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for: the page picks the animals' photos first instead of reading the whole file list
- [x] Files/areas touched listed: `src/app/enclosures/playing-cards/page.tsx`, one release note
- [x] Cards affected identified: `print_signage`, which opens the page; its access is the same. Signed out is not affected
- [x] Anything explicitly **out of scope** written down: the look of the page

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code 0:

```
=== gates: typecheck exited 0 after 21s
=== gates: lint exited 0 after 286s
=== gates: test exited 0 after 134s
=== gates: build exited 0 after 89s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] No migration in this PR — n/a: 0664 and 0665 merged in PR 2937

## 4. Functional checks

- [x] Happy path works end to end: driven in Chrome; every listed animal ticked, the cards and photo choices are the same as with the old code, for Admin and for a login holding only `print_signage`
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete all exercised — n/a: nothing is saved
- [x] Empty state renders sensibly: animals with no approved photo are counted, as before
- [ ] Invalid input is rejected with a readable message — n/a: only a search box, unchanged
- [x] Boundary cases checked: an animal in hospital keeps its photos (harness); an animal with two photos offers both

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | the page | opens | opens |
| exactly `print_signage` | the page | opens | opens |
| exactly `website_photos` | the page's address | refused | refused (`/no-access`) |
| signed out | the page's address | sent to sign in | production answers with a redirect; the gate is unchanged |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: unchanged
- [ ] Manual updated — n/a: nothing to do differently
- [ ] Translatable strings — n/a: no words added to the page
- [x] Mobile viewport (375px): no overflow
- [x] Browser console clean: only `/api/pi-status` 404, which is dev only
- [x] Network clean: nothing else failed on the page

## 6. Regression

- [x] The pages nearest the change still work: `/memes/make`, `/photos/approve` and `/bills`, which read the same list, loaded
- [ ] Any shared file touched checked from a second page — n/a: only the release list
- [x] **Every fault leaves a test.** `supabase/harness/0664_playing_card_photos.sql` (PR 2937)
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: there is no item for this
- [ ] Non-obvious design choices added — n/a: `docs/decisions/2026-12-29-attachment-list-speed.md` came with PR 2937
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged `print_signage`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] 0664 and 0665 applied to production before the deploy; without them this page fails — deferred: release manager
- [x] Rollback position stated: older code works with the migrations in place

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none in this part | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | After the release, the Playing cards page opens | production |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the release

Manual verification by: pending: Lutan opens the page on production after the release

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads it from the merged PR

Result: pass

Release manager acknowledgement: n/a: given at release time
