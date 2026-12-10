# Feature test plan — chip-line-international

## Header

| | |
|---|---|
| Feature | the agreed microchip line on the public International adoption page starter text |
| Backlog item | `docs/backlog.md` → `#chpap` (not ticked; a done task is added) |
| Branch / worktree | `claude/chip-line-international` @ `C:\Development\Animal_Shelter_chip-line-international` |
| Dev server | `http://localhost:3005` |
| PR | pending: number is known once opened |
| Tested by / date | Claude / 2026-12-10 |
| Carries a migration? | no |
| Tested at SHA | pending: recorded at merge |

## 1. Scope and risk

- [x] Change is described in one sentence — one paragraph added to `internationalStarter.body` in English and Thai
- [x] Files/areas touched listed — `src/lib/i18n/dictionaries/en.ts`, `th.ts`, `docs/backlog-tasks.json`, a decision file
- [x] Cards affected identified — none; public page, no access rule touched
- [x] Out of scope written down — shelters with their own International adoption body are not changed (decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — merged origin/main; one conflict in docs/backlog-tasks.json, resolved by marking main's stream task done
- [x] `node scripts/gates.mjs`, after the merge: `gates: typecheck=0 lint=0 test=0 build=0`
- [ ] CI green on the PR — pending: PR not yet open

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome on dev: `/adopt` → International adoption shows the line, bold lead-in, in English; with the `locale=th` cookie shows the Thai, กรมปศุสัตว์ intact (dev row has no body of its own)
- [ ] Data persists — n/a: static text, nothing saved
- [ ] Create / edit / delete all exercised — n/a: no data written
- [ ] Empty state renders sensibly — n/a: no change
- [ ] Invalid input is rejected — n/a: no input
- [ ] Boundary cases — n/a: none

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | /adopt/international | sees the line | pass |

- [x] Every login above tested — signed-out visitor, driven
- [ ] A login that should not have access is blocked server-side — n/a: public page, no access rule

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: public page text
- [x] Translatable strings — English and Thai both added
- [ ] Mobile viewport — n/a: one paragraph in existing layout
- [ ] Browser console clean — n/a: not read
- [ ] Network clean — n/a: not inspected

## 6. Regression

- [x] The pages nearest the change still work — rest of /adopt/international renders unchanged
- [ ] Shared file touched checked from a second page — n/a: dictionaries only feed this starter text
- [x] Nothing merged from `main` during `sync` was broken — gates green after the merge

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#chpap`'s open task is the Director's paper form; a done task was added instead
- [x] Design choices recorded — `docs/decisions/2026-12-10-chip-line-international-page.md`
- [x] `README.md` still accurate — not mentioned
- [ ] **Release notes.** — n/a: only shows where a shelter has not written its own International adoption page
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned** — page text read back in both languages

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no dates
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked after a cache purge — deferred: release manager

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: no migration
- [ ] production `--dry-run` — n/a: no migration

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai wording reads correctly to a Thai speaker (Claude drafted it) | /adopt/international, Thai |

## Sign-off

Automated checks by: Claude  Date: 2026-12-10

Manual verification by: pending: nobody but Claude has looked at the page

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: after CI is green
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
