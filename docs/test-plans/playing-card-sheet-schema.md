# Feature test plan

## Header

| | |
|---|---|
| Feature | Permission card "QR codes and playing cards" (schema half of the playing-card sheet) |
| Backlog item | `docs/backlog.md` → `#tapcd` |
| Branch / worktree | `claude/playing-card-sheet-schema` @ `C:\Development\Animal_Shelter_playing-card-sheet` |
| Dev server | not started: nothing to look at |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | yes |
| Tested at SHA | e7aab4c6e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: one new card that reads what printing the QR codes and playing cards needs, plus the activity the print page will ask
- [x] Files/areas touched listed (`0501`, `catalogue.ts`, `cards.ts`, both dictionaries, card count, walkthrough)
- [x] Cards affected identified: only the new card `print_signage`; no existing card gains or loses anything; given to no role; Admin unaffected
- [x] Anything explicitly **out of scope** written down: the print screen is the next PR, so until then the card's tile opens Enclosures

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from the current `origin/main`
- [x] `node scripts/gates.mjs` ends clean

```
=== gates: typecheck exited 0 after 24s
=== gates: lint exited 0 after 187s
=== gates: test exited 0 after 84s
=== gates: build exited 0 after 113s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (`check-migration-numbers.mjs` ok)
- [x] `apply-migrations.mjs --status` reviewed before applying (the dry run reported 501 applied, 1 pending)
- [x] `apply-migrations.mjs --dry-run` reviewed: ok
- [x] Applied to **dev** and recorded in `schema_migrations`
- [x] File is re-runnable (`on conflict … do update`)
- [x] Existing rows still read correctly after the change (`check-card-grants.mjs` passed)
- [ ] Constraints and defaults exercised against real rows — n/a: three catalogue inserts, no new constraint or column
- [ ] Down-migration written — n/a: additive catalogue rows that no role holds
- [x] Production apply plan stated: `0501` to production before the release that carries the print screen

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no screen yet
- [ ] Data persists — n/a: no screen yet
- [ ] Create / edit / delete all exercised — n/a: nothing to create
- [ ] Empty state renders sensibly — n/a: no screen yet
- [ ] Invalid input is rejected — n/a: no input
- [ ] Boundary cases checked — n/a: no logic

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | everything, as before | unchanged | not driven: no new page |
| exactly `print_signage` | Enclosures and resident reads | read only | grants checked by script; driven in the feature PR |

- [ ] Every login above tested — n/a: no new page to open; driven in the feature PR
- [ ] A login that should not have access is blocked server-side — n/a: no new page or action

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: written with the screen
- [x] Translatable strings go through the dictionaries (`check-thai-dictionary.mjs` ok)
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The checks nearest the change pass (card grants, ungranted activities, section hubs, walkthrough)
- [ ] Shared file checked from a second page — n/a: only additive entries in the dictionaries
- [x] Nothing merged from `main` was broken by this branch (gates)

## 7. Documentation

- [ ] Backlog item ticked — n/a: the item is finished by the feature PR
- [ ] Non-obvious design choices added to `docs/decisions/` — n/a: written in the feature PR with the screen
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: the card only becomes useful with the print screen, which carries the note
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding assertions — n/a: no threshold
- [ ] Evidence pasted is unedited — n/a: no deployed evidence yet
- [ ] Public pages re-checked — n/a: no public page changes

### Deploy safety

- [ ] Supabase project ref read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secrets exist — n/a: none

### Migration ordering

- [ ] Migration and code that reads it in one PR: apply before deploy — deferred: release manager
- [ ] Production dry run — deferred: release manager
- [ ] Backup for a destructive migration — n/a: additive only
- [x] Apply plan stated: `0501`, production, before the deploy

### Rollback

- [x] Rollback position stated: code rolls back by ref; the three catalogue rows can stay, no role holds the card

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | the card count test still said 72 | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: a permission change with no screen

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is part of the PR
- [ ] Handed to the production release manager — n/a: picked up at release time

Result: pass

Release manager acknowledgement: pending: next release
