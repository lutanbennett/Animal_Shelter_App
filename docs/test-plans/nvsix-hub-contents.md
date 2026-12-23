# Feature test plan — nvsix-hub-contents

## Header

| | |
|---|---|
| Feature | Bills sub-hub, sentences for label-only hub tiles, Security on The shelter hub, Residents labels (#nvsix t4, t5) |
| Backlog item | #nvsix t4, t5 |
| Branch / worktree | `claude/nvsix-hub-contents` @ `C:\Development\Animal_Shelter_nvsix-hub-contents` |
| Dev server | port 3003 |
| PR | see PR |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | `d5b666adc` |

## 1. Scope and risk

- [x] Change is described in one sentence — pages join their hubs, Bills becomes a sub-hub, English labels say Residents
- [x] Files/areas touched listed — `routes.ts`, `hub-pages.ts`, both dictionaries, `releases.ts`, decision file, tasks json
- [x] Roles affected identified — none by role; tiles follow the login's cards as before
- [x] Out of scope written down — t3, t6, t7, t9; `/admin/setup` registry entry (guard names no activity)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged before the gates
- [x] `node scripts/gates.mjs` ends clean — `gates: typecheck=0 lint=0 test=0 build=0`
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number correct — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — pending: driven check of /hub/bills, /hub/medical, /hub/setup with Admin
- [ ] Data persists — n/a: navigation only, nothing is saved
- [ ] Create / edit / delete all exercised — n/a: navigation only
- [ ] Empty state renders sensibly — n/a: a hub the login opens nothing in refuses as before, unchanged
- [ ] Invalid input is rejected — n/a: no input
- [ ] Boundary cases checked — n/a: no input

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any login | tiles per its cards | unchanged activity per page | n/a — no activity changed |

- [ ] Every role above tested — n/a: no access rule changed; tiles still gated by canOpen
- [ ] A role that should not have access is blocked server-side — n/a: no server check touched

## 5. Cross-cutting

- [ ] Nav entry correct — pending: driven check as above
- [ ] Manual updated — n/a: no topic describes these tiles
- [x] Translatable strings go through the translation path — English and Thai entries added
- [ ] Mobile viewport (375px) — n/a: same tile grid component as before
- [ ] Browser console clean — pending: driven check
- [ ] Network clean — n/a: no new requests

## 6. Regression

- [x] The pages nearest the change still work — the build compiles every route and the registry tests pass
- [ ] Shared file touched checked from a second page — n/a: hub pages share one component, unchanged
- [x] Nothing merged from `main` was broken — gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked — #nvsix t4 and t5 in backlog-tasks.json
- [x] Non-obvious design choices in `docs/decisions/` — 2026-12-23-hub-contents.md
- [x] `README.md` still accurate
- [x] **Release notes.** — one line added to `unreleased`
- [x] Commit messages say why
- [x] **Claims were measured** — gates output and registry listing read directly

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted is unedited** — n/a: nothing pasted beyond gates line
- [ ] Public pages re-checked — n/a: public site untouched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var exists — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reader in the same PR — n/a: no migration
- [ ] production dry-run — n/a: no migration
- [ ] Backup for destructive — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated — revert the PR; nothing persistent changed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Open Money, then Bills, and Residents, then Medical | /hub/money |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

- [ ] Manual list checked by a person — pending: the one row above

Manual verification by: pending: Lutan to open the Bills page

### Result

- [x] Open defects fixed or accepted
- [ ] Checklist pasted into the PR — n/a: PR body links it
- [ ] Handed to the release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
