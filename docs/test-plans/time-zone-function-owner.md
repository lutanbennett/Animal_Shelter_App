# Feature test plan — time-zone-function-owner

## Header

| | |
|---|---|
| Feature | Re-own `public.shelter_time_zone()` from `postgres` to `rls_definer` (0599) so the strict tenancy lint reads 0 flagged |
| Backlog item | none (Lutan skipped filing one; the PR and decision file carry the finding) |
| Branch / worktree | `claude/time-zone-function-owner` @ `C:\Development\Animal_Shelter_time-zone-function-owner` |
| Dev server | not started: no UI surface |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-22 |
| Carries a migration? | yes: `0599_shelter_time_zone_owner.sql` |
| Tested at SHA | `cfafc12b4` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the brief asked for: one function changes owner, nothing else
- [x] Files/areas touched listed: migration 0599, harness `supabase/harness/0599_shelter_time_zone_owner.sql`, decision file, this plan
- [x] Roles affected identified: none; the answer the function gives is unchanged
- [x] Anything explicitly **out of scope** written down: production and UAT apply at the next release

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` run before the PR
- [x] `node scripts/gates.mjs` ends with four exit codes of 0, pasted in the PR body
- [ ] CI green on the PR: n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`: 0599 after 0598
- [x] `--status` reviewed: 599 applied, 1 pending before apply
- [x] `--dry-run` reviewed: ok
- [x] Applied to **dev** and recorded: `applying 0599 … ok`
- [x] File is re-runnable: guarded `alter function … owner to`, idempotent
- [x] Existing rows still read correctly: harness reads a real shelter's zone before and after
- [x] Constraints and defaults exercised in a `begin; … rollback;` harness: sets `Europe/London` (not the Bangkok fallback) and reads it as authenticated and anon; before: owner=postgres, pass; after: owner=rls_definer, pass
- [x] Down-migration not needed: ownership only, harmless to old code
- [x] Production apply plan: with the next release, not applied here

## 4. Functional checks

- [ ] Happy path works end to end: n/a: no UI surface
- [ ] Data persists: n/a: no UI surface
- [ ] Create / edit / delete all exercised: n/a: no UI surface
- [ ] Empty state renders sensibly: n/a: no UI surface
- [ ] Invalid input is rejected: n/a: function takes no input
- [ ] Boundary cases checked: n/a: no UI surface

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| authenticated | shelter_time_zone() | own shelter's zone | pass in harness |
| anon (with shelter header) | shelter_time_zone() | own shelter's zone | pass in harness |

- [x] Every role above tested: harness, both roles
- [ ] A role that should not have access is blocked server-side: n/a: grants unchanged

## 5. Cross-cutting

- [ ] Nav entry correct: n/a: no UI surface
- [ ] Manual updated: n/a: no UI surface
- [ ] Translatable strings: n/a: no strings
- [ ] Mobile viewport (375px): n/a: no UI surface
- [ ] Browser console clean: n/a: no UI surface
- [ ] Network clean: n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work: function body and grants untouched; harness proves the read
- [ ] Any shared file touched checked from a second page: n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked: n/a: no backlog item exists for this
- [x] Non-obvious design choices in `docs/decisions/2026-12-22-shelter-time-zone-owner.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: nobody would notice; ownership only
- [x] Commit messages say why
- [x] **Claims were measured**: harness output and strict lint on dev, `0 flagged, 44 allowed by name, 0 stale`

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: the function's answer is unchanged, only its owner
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted is the tool's actual output** — n/a: nothing deployed by this PR
- [ ] Public pages re-checked after a cache purge — n/a: no public change

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering

- [x] Migration and code that reads it in one PR? No; `-- consumer: none`
- [ ] `--env production --dry-run` run and clean — deferred: release manager
- [ ] Destructive migration backup — n/a: ownership change only
- [x] Apply plan stated: with the next release

### Rollback

- [x] Rollback position: owner back to postgres by a new file if ever wanted; code is unaffected

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none: no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-22

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR: n/a: PR links it
- [ ] Handed to the production release manager: n/a: via the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
