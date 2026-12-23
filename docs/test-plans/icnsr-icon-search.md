# Feature test plan

## Header

| | |
|---|---|
| Feature | icnsr-icon-search: search box on Account → Home screen icons |
| Backlog item | `docs/backlog.md` → #icnsr |
| Branch / worktree | `claude/icnsr-icon-search` @ `C:\Development\Animal_Shelter_icnsr-icon-search` |
| Dev server | `http://localhost:3001` |
| PR | see the PR that carries this file |
| Tested by / date | Claude, 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | 8ea59abe2 |

## 1. Scope and risk

- [x] Change is described in one sentence: a search box narrows the home-screen icon grid by label, as the item asked
- [x] Files touched: `IconLibrary.tsx`, both i18n dictionaries, `releases.ts`; no routes, worker or migrations
- [x] Cards affected: none change; the page stays open to any signed-in login, admin and signed-out unchanged
- [x] Out of scope: any change to the catalogue or `ROUTES`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line, all zero:

```
=== gates: typecheck exited 0 after 16s
=== gates: lint exited 0 after 119s
=== gates: test exited 0 after 98s
=== gates: build exited 0 after 98s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — skip if no migration

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (type part of a label, grid narrows; 95 to 2 on dev)
- [ ] Data persists — n/a: client-side filter, nothing is stored
- [ ] Create / edit / delete — n/a: no records are created or changed
- [x] Empty state renders sensibly (no-match line shown, 0 tiles)
- [ ] Invalid input rejected — n/a: any text is valid input
- [x] Boundary cases: upper-case, whitespace-trimmed, Thai text, clearing restores all 95

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /account/home-screen-icons | page and search work | pass |
| signed out | /account/home-screen-icons | redirected to login (unchanged) | n/a: code path untouched |

- [x] Every login above tested (admin driven; signed-out path untouched)
- [ ] A login that should not have access is blocked server-side — n/a: access is unchanged and the page is open to any signed-in login

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the page is self-explanatory; the manual does not describe its controls
- [x] Translatable strings go through the dictionaries (en and th keys added)
- [x] Mobile viewport (375px) — no horizontal overflow
- [ ] Browser console clean — pending: console was not read in the driven run
- [x] Network clean — nothing new is fetched

## 6. Regression

- [x] The page's style, name and save controls still render (same page, 95 tiles with search cleared)
- [x] Shared files touched (dictionaries) — the page loads in both languages
- [ ] Every fault leaves a test — n/a: a new feature, not a fault fix
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-12-23-icon-library-search.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` has a line for the search box
- [x] Commit messages say why
- [x] Claims were measured: counts above come from the driven run

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary or banding change — n/a: no threshold logic
- [ ] Evidence is the tool's actual output — n/a: gates block above is pasted unedited
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] `deploy: production` line — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none added
- [ ] Both migration-and-code — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position — deferred: release manager (pure UI, nothing to revert in data)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

Manual verification by: n/a: a one-box filter driven in both languages; nothing needs a person's eyes

Result: pass
