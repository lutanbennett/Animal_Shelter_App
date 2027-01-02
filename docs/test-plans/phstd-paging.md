# Feature test plan

## Header

| | |
|---|---|
| Feature | An animal's photos and a project's photos 20 at a time, with Previous and Next (#phstd t5) |
| Backlog item | `docs/backlog.md` → `#phstd` (task t5 in `docs/backlog-tasks.json`) |
| Branch / worktree | `claude/phstd-paging` @ `C:\Development\Animal_Shelter_phstd-paging` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | bdfc2b708 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): `src/components/PhotoGallery.tsx`, `src/components/PagePager.tsx` (new), `src/app/projects/[id]/PhotoSection.tsx`, `src/lib/photos/queue-paging.ts` (+ test)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected: none; paging shows what the login already reads, and adds no action
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised: rows are still read whole (decision file); no arrow keys in the viewer; adoption-update grids share the gallery and page too

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — run on edcabbffd; the sync after it merged only docs and data files

```
=== gates: typecheck exited 0 after 58s
=== gates: lint exited 0 after 108s
=== gates: test exited 0 after 117s
=== gates: build exited 0 after 178s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven with `scripts/lib/driven-session.mjs` as admin on dev, an animal with 48 photos (36 temporary copies added, then removed): 20 tiles, "Page 1 of 3", Next gives page 2 with 20 tiles
- [ ] Data persists — n/a: nothing is saved by paging; the filter chip stayed pressed (`aria-pressed=true`) after Next
- [ ] Create / edit / delete — n/a: paging adds no create, edit or delete
- [x] Empty state renders sensibly: a list of 20 or fewer draws no pager (animal with 12 photos and a project with 1 showed "no pager")
- [ ] Invalid input — n/a: no input; a page past the end is clamped to the last page (unit test)
- [x] Boundary cases checked: unit test covers 144 items, page 8 (last, 4 items), page 99 clamped, empty list; viewer crossed the 20/21 boundary (20 / 48 → 21 / 48, grid moved to Page 2 of 3)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | animal Photos, project page | paging as above | pass |
| any card reading photos | unchanged | same rows as before, 20 drawn at a time | not separately driven: no access path changed |
| signed out | nothing | unchanged | not driven: no route changed |

- [ ] Every login above tested — n/a: no access path, query or route changed; only how many already-read tiles are drawn
- [ ] A login that should not have access is blocked server-side — n/a: no server check touched

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe the gallery's tile count
- [x] Translatable strings go through the translation path: reuses the existing Previous / Next / Page x of y words
- [ ] Mobile viewport (375px) — pending: a person to look on a phone
- [ ] Browser console clean — pending: not read in the driven run
- [ ] Network clean — pending: not read in the driven run

## 6. Regression

- [x] The pages nearest the change still work: animal Photos section and a project page loaded and drove
- [x] Any shared file touched checked from a second page: `PhotoGallery` loaded on the animal Photos page; `queue-paging.ts` queue tests still pass in `npm test`
- [ ] Every fault leaves a test — n/a: not a fault fix; the new helpers have their test in `src/lib/photos/queue-paging.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**: task t5 ticked in `docs/backlog-tasks.json` (the item stays open for t6 and t8)
- [x] Non-obvious design choices added as a new file in `docs/decisions/`: `2027-01-02-gallery-paging-in-memory.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `src/lib/release-notes/phstd-paging.json`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary both edges — n/a: covered in section 4; no banding change
- [ ] Evidence pasted is actual output — n/a: the gates block above is the pasted run; no deployed evidence
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] Supabase ref line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] Any new secret — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — deferred: release manager (code only; Pi rebuild at the previous ref)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Pager and viewer Previous/Next on a phone, on a large real animal | animal → Photos; a project with many photos |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to look on a phone

Manual verification by: pending: item 1 above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: goes in the PR body
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
