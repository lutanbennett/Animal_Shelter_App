# Feature test plan

## Header

| | |
|---|---|
| Feature | Check access once on the last 15 private-photo pages (#phstd t10) |
| Backlog item | `docs/backlog.md` → `#phstd` (task t10 in `docs/backlog-tasks.json`) |
| Branch / worktree | `claude/phstd-last15` @ `C:\Development\Animal_Shelter_phstd-last15` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3012` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | ef20ad3cf |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): 15 pages under `src/app/` (website and shop editors, bills, deliveries, donations, foundation papers) and `scripts/check-photo-standard.mjs`
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected: none; each page notes only files the signed-in client already returned under the login's own policies
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised: the four public pages stay off the note for good, so their photos stay cached

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — run on 256a6be8d; the sync after it merged only `docs/backlog-tasks.json`

```
=== gates: typecheck exited 0 after 141s
=== gates: lint exited 0 after 284s
=== gates: test exited 0 after 226s
=== gates: build exited 0 after 276s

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

- [x] Happy path works end to end: driven headless on dev (port 3012), pictures re-fetched with `cache: no-store`, permission questions counted in `pg_stat_statements`: `/bills` 24 pictures, 0 questions with check-once against 24 without; a group origin page 3 pictures, 0 against 3
- [ ] Data persists — n/a: nothing is saved; the pages only read
- [ ] Create / edit / delete — n/a: no action changed
- [x] Empty state renders sensibly: pages with no pictures on dev (shop, shelter friends, foundation papers) loaded and asked nothing
- [ ] Invalid input — n/a: no input
- [x] Boundary cases checked: the website editor's one public picture still cost 1 question with and without, because a public file is not noted and stays cached

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| management | bills | pictures served from the note | pass |
| admin | group origin, website editor | private noted, public not | pass |
| signed out | nothing | unchanged | not driven: no route changed |

- [ ] Every login above tested — n/a: no access path changed; the note only records files the login already read
- [ ] A login that should not have access is blocked server-side — n/a: no server check touched; a file not noted is still asked of the database

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: nothing a user sees changed
- [ ] Translatable strings go through the translation path — n/a: no new words
- [ ] Mobile viewport (375px) — n/a: no layout change
- [ ] Browser console clean — n/a: no client code changed
- [ ] Network clean — n/a: measured by the question counts above

## 6. Regression

- [x] The pages nearest the change still work: all driven pages loaded
- [x] Any shared file touched checked from a second page: no shared component changed; `check-photo-standard.mjs` clean (26 check once, 4 public)
- [ ] Every fault leaves a test — n/a: not a fault fix; the photo-standard check guards it
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**: task t10 ticked in `docs/backlog-tasks.json`
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: nothing chosen beyond the t9 standard; paper pages use neverPublic as t9 allows
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: pictures load a little quicker; nobody would notice a change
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
- [ ] Boundary both edges — n/a: covered in section 4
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

- [ ] Rollback position — deferred: release manager (code only)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | none | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: nothing visible changed

Manual verification by: n/a: nothing visible changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: goes in the PR body
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
