# Feature test plan — almut-switch-schema

## Header

| | |
|---|---|
| Feature | Schema half of the per-Admin "Gets system alerts by email" switch: two columns |
| Backlog item | `docs/backlog.md` → #almut (t1; ticked by the app PR) |
| Branch / worktree | `claude/almut-switch-schema` @ `C:\Development\Animal_Shelter_almut-switch` |
| Dev server | not started — no UI surface in this PR |
| PR | see PR |
| Tested by / date | Claude / 2026-12-30 |
| Carries a migration? | yes — `0667_admin_alert_mail_switch.sql` |
| Tested at SHA | `dfc67e221` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — somewhere to record that an Admin does not get system alert email, defaulting to they do
- [x] Files/areas touched listed — migration 0667 and this plan
- [x] Cards affected identified — none; the switch is not a permission and nothing reads it yet
- [x] Anything explicitly **out of scope** written down — the screen, the recipient filtering and the manual are the app PR

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — see PR body
- [x] `node scripts/gates.mjs` — result pasted in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` — `check-migration-numbers.mjs --base origin/main`: ok, 0667 after 0666
- [x] `apply-migrations.mjs --status` reviewed before applying — 667 applied, 1 pending
- [x] `--dry-run` reviewed — ok
- [x] Applied to **dev** and recorded — `applying 0667_admin_alert_mail_switch.sql … ok`
- [x] File is re-runnable — `add column if not exists`
- [x] Existing rows still read correctly — 281 `user_roles` and 6 `product_admins` rows read back on dev
- [x] Constraints and defaults exercised against real rows — read back on dev after apply: every one of those rows is `true`, none null or false. No harness: the change is two defaulted columns
- [x] Down-migration written — in the file's header comment
- [x] Production apply plan stated — 0667 with the next release, before the app half deploys

## 4. Functional checks

- [ ] Happy path — n/a: no UI surface, no code reads the columns yet
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no UI surface
- [ ] Boundary cases — n/a: two booleans, no input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any | unchanged | no access change | no policy or grant in the file |

- [ ] Every role above — n/a: no access changes
- [ ] A role that should not — n/a: no policy or grant changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — nothing existing changed; build gate in the PR body
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after sync

## 7. Documentation

- [ ] Backlog item ticked — n/a: the app PR ticks #almut t1; this is its first half
- [ ] Non-obvious design choices in `docs/decisions/` — n/a: the decision file goes with the app PR; the reason for two columns is in the migration header
- [x] `README.md` still accurate — it lists no functions
- [ ] **Release notes.** — n/a: no screen shows this yet
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — row counts read from dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted is the tool's actual output** — n/a: no deploy output pasted
- [ ] Public pages re-checked after a cache purge — n/a: public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering

- [x] **Both a migration and code that reads it?** — no; the app half is a later PR
- [ ] `--env production --dry-run` clean — deferred: release manager
- [ ] Production backup for destructive migration — n/a: additive only
- [x] Apply plan stated — with the next release, before t2 deploys

### Rollback

- [x] Rollback position stated — drop the two columns; nothing reads them yet

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [x] The manual list above is empty — empty: no UI surface

Manual verification by: n/a: no UI surface, nothing reads these columns yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
