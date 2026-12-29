# Feature test plan

## Header

| | |
|---|---|
| Feature | One vet login at any number of shelters |
| Backlog item | `docs/backlog.md` → `#vtmod` t3 |
| Branch / worktree | `claude/vtmod-multi` @ `C:\Development\Animal_Shelter_vtmod-multi` |
| Dev server | not started: no screen changes |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | yes (`0651`) |
| Tested at SHA | adcb17af5 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a doctor's login is unique per shelter instead of across the system
- [x] Files/areas touched listed: `supabase/migrations/0651`, `supabase/harness/0651…`, `docs/`
- [x] Cards affected identified: none. Linking a login to a doctor is Admin only, as before; the signed-out public is unaffected
- [x] Anything explicitly **out of scope** written down: the vet card and the vet screen (t4, t5)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 151s
=== gates: lint exited 0 after 304s
=== gates: test exited 0 after 245s
=== gates: build exited 0 after 434s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (`check-migration-numbers.mjs --base origin/main`: ok, after `0650`)
- [x] `node scripts/apply-migrations.mjs --status` reviewed: the only dev file not on `main` is `0651`
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed: ok
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`)
- [x] File is re-runnable (`if not exists` / `drop … if exists`)
- [x] Existing rows still read correctly: dev had 5 doctors, 1 linked, none without a shelter; the new index built over them
- [x] **Constraints exercised against real rows**: `supabase/harness/0651_doctor_login_per_shelter_harness.sql` — PASS: one login at two shelters allowed; a second doctor for one login in one shelter refused, on insert and on update. It proves the index rules only, not anon scoping
- [x] Down-migration not needed: the old code works with the looser rule, and recreating the old index is one statement while no login is a doctor at two shelters
- [x] Production apply plan stated: `0651` to production with the release, before or after the deploy (no code reads it)

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no screen or code changes; the database rule is proved by the harness
- [ ] Data persists — n/a: no screen changes
- [ ] Create / edit / delete all exercised — n/a: no screen changes; insert and update are in the harness
- [ ] Empty state renders sensibly — n/a: no screen changes
- [ ] Invalid input is rejected with a readable message — n/a: no new input; the Security page already refuses a second doctor in one shelter before the database does
- [ ] Boundary cases checked — n/a: an index change; the null login case is excluded by its `where` clause

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Settings → Security doctor link | unchanged | not driven: no code change |

- [ ] Every login above tested — n/a: no card, page or policy changed
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: nothing a user does changes
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport (375px) — n/a: no screen changes
- [ ] Browser console clean — n/a: no screen changes
- [ ] Network clean — n/a: no screen changes

## 6. Regression

- [x] The nearest readers checked by reading them and the live dev catalogue (list in `docs/decisions/2026-12-28-doctor-login-per-shelter.md`); none needed a change. `check-doctor-multi-clinic.mjs` was run and fails on its first fixture (`clinics` no longer exists), before reaching anything this change touches
- [ ] Any shared file touched — n/a: none touched
- [x] **Every fault leaves a test.** `supabase/harness/0651_doctor_login_per_shelter_harness.sql` fails under the old index on its second insert
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog task ticked (`docs/backlog-tasks.json` `vtmod` t3) on this branch
- [x] Decision file added: `docs/decisions/2026-12-28-doctor-login-per-shelter.md`
- [ ] `README.md` still accurate — n/a: it does not describe the doctor login rule
- [ ] **Release notes.** — n/a: no screen appears, moves or changes, and the vet screen this is for does not exist yet
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decision files were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing reads the clock
- [ ] Boundary or banding assertions — n/a: no threshold
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page changes

### Deploy safety

- [ ] Production ref read and matches — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Migration and reading code in one PR — n/a: no code reads it
- [ ] `apply-migrations.mjs --env production --dry-run` — deferred: release manager
- [ ] Production backup for a destructive migration — n/a: it only loosens a uniqueness rule
- [x] Apply plan stated: `0651`, production, order with the deploy does not matter

### Rollback

- [x] Rollback position stated: no code to roll back; the migration stays. Recreating the old index works only while no login is a doctor at two shelters

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `check-doctor-multi-clinic.mjs` cannot run: it inserts into `clinics`, which no longer exists. Predates this PR | accepted, for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: no screen changes, nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened after this commit
- [ ] Handed to the production release manager — pending: on merge

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-29
