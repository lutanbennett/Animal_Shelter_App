# Feature test plan — tag-links-schema

## Header

| | |
|---|---|
| Feature | each shelter gets a permanent numeric `number` and a service-role resolver, for short tag addresses |
| Backlog item | `docs/backlog.md` → `#tgdom` |
| Branch / worktree | `claude/tag-links-schema` @ `C:\Development\Animal_Shelter_tag-links-schema` |
| Dev server | n/a: no UI |
| PR | pending: number is known once opened |
| Tested by / date | Claude / 2026-12-10 |
| Carries a migration? | yes |
| Tested at SHA | 541df01e6 |

## 1. Scope and risk

- [x] Change is described in one sentence — adds `shelters.number` (sequence, unique, fixed once set) and `resolve_shelter_by_number()`
- [x] Files/areas touched listed — `supabase/migrations/0513_shelter_number.sql`, its harness, a decision file, `docs/backlog-tasks.json`
- [x] Cards affected identified — none: no access rule added or changed; the resolver is service_role only
- [x] Out of scope written down — the tag routes, printing and the `tg` host are the app PR that follows

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: branch created from current origin/main this session
- [ ] `node scripts/gates.mjs` — n/a: no app code changed; migration and doc checks run instead (dry-run below)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number — 0513, one past origin/main's 0512
- [x] `--status` reviewed — 513 applied, 1 pending before apply
- [x] `--dry-run` reviewed — ok, after adding the sequence grant it asked for
- [x] Applied to dev — applied, ok
- [x] File is re-runnable — if-not-exists, guarded constraints, create or replace, drop trigger if exists
- [x] Existing rows still read correctly — every dev shelter numbered, Lanna is 1, no duplicates (harness)
- [x] Constraints and defaults exercised — new shelter takes the next number; changing a number is refused; archived and unknown numbers resolve to nothing (harness `supabase/harness/0513_shelter_number.sql`, PASS)
- [x] Down-migration — undo steps are in the file's header
- [x] Production apply plan — additive; runs with the next release's migrations

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads these yet
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete all exercised — n/a: no UI surface
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected — n/a: no UI surface
- [ ] Boundary cases — n/a: no UI surface

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any app login | resolver | refused (service_role only) | n/a: no UI; grant revoked from public, anon, authenticated |

- [ ] Every login above tested — n/a: no UI surface
- [ ] A login that should not have access is blocked server-side — n/a: execute revoked from anon and authenticated in the file; not exercised as those roles

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: no behaviour change
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no code reads the column; additive
- [ ] Shared file touched checked from a second page — n/a: no shared app file touched
- [ ] Nothing merged from `main` during `sync` was broken — n/a: no merge needed

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#tgdom` stays open; a task was added for the Cloudflare host
- [x] Design choices recorded — `docs/decisions/2026-12-10-shelter-number-for-tag-addresses.md`
- [x] `README.md` still accurate — it does not mention shelters' columns
- [ ] **Release notes.** — n/a: no user would notice; nothing reads the number yet
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned** — harness run on dev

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
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Both a migration and code that reads it? — n/a: migration only; nothing reads it yet
- [ ] production `--dry-run` — deferred: release manager
- [ ] Backup — deferred: release manager
- [ ] Apply plan — deferred: release manager

### Rollback

- [x] Rollback position stated — undo steps in the migration header; nothing reads the column, so leaving it is harmless

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | dry-run asked for a grant on the new sequence | fixed in this PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Nothing visible | n/a |

## Sign-off

Automated checks by: Claude  Date: 2026-12-10

Manual verification by: n/a: no UI surface to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: after CI is green
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
