# Feature test plan — mulng-approve-draft

## Header

| | |
|---|---|
| Feature | Approving a Thai label draft keeps other languages' waiting drafts |
| Backlog item | `docs/backlog.md` → #mulng t12 (ticked) |
| Branch / worktree | `claude/mulng-approve-draft` @ `C:\Development\Animal_Shelter_mulng-approve-draft` |
| Dev server | not started — the proof is a database harness |
| PR | pending: number known after creation |
| Tested by / date | Claude / 2026-12-24 |
| Carries a migration? | yes — `0625_approve_label_keeps_other_drafts.sql` |
| Tested at SHA | bcaf47f42 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — approve removes only Thai from the draft and deletes the row only when empty
- [x] Files/areas touched listed — `supabase/migrations/0625_*`, `supabase/harness/mulng_approve_keeps_drafts_harness.sql`, `docs/backlog-tasks.json`, a decision file, this plan
- [x] Roles affected identified — none by role; the same `translations.manage` card check is kept verbatim
- [x] Anything explicitly **out of scope** written down — the third language itself (t10); no app code changed

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends with all four exit codes 0 (line pasted in the PR body)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, no open PR holds it — `check-migration-numbers.mjs` ok, no open PRs
- [x] `apply-migrations.mjs --status` reviewed — dev 626 applied, 0 pending
- [x] `--dry-run` reviewed — `ok`
- [x] Applied to **dev** and recorded — applied; then extended with the trigger fix, so its record was cleared and the file re-applied (the file is unmerged and re-runnable)
- [x] File is re-runnable — `create or replace` only
- [x] Existing rows still read correctly — only function bodies change
- [x] Constraints exercised against real rows in a rolled-back harness — th+other language keeps the other and drops th; th-only row deleted. Authenticated login; proves nothing about anon
- [x] Down-migration not needed — restoring the 0509 bodies undoes it
- [x] Production apply plan stated — 0625 with the next release; function bodies only

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI change; harness covers the database half; no second language can be drafted on dev today
- [ ] Data persists — n/a: harness reads rows back inside its transaction
- [ ] Create / edit / delete all exercised — n/a: approval path only, in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: refusals unchanged (harness saw `label.no_proposal_waiting`)
- [ ] Boundary cases checked — n/a: both boundaries (th plus another, th only) are in the harness

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any login with `translations.manage` | approve | unchanged | n/a — card check kept verbatim |
| anyone without it | approve | refused | n/a — unchanged |

- [ ] Every role above tested — n/a: no access rule changed; `check-hard-coded-security.mjs` clean
- [ ] A role that should not have access is blocked server-side — n/a: check unchanged

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no visible change
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — the build gate; `check-migration-grants.mjs` ok
- [ ] Shared file touched checked from a second page — n/a: no app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked — #mulng t12 ticked, t10's `blockedBy` removed
- [x] Non-obvious design choices in `docs/decisions/` — `2026-12-24-approve-keeps-other-drafts.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: only Thai is listed today, so nobody would notice
- [x] Commit messages say why
- [x] **Claims were measured** — the second delete path was found by the harness failing, then confirmed from `pg_proc`

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted is the tool's actual output** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: public site untouched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Migration and code that reads it in one PR?** — no code change; consumer already calls the same functions
- [ ] `apply-migrations.mjs --env production --dry-run` clean — deferred: release manager
- [ ] Production backup for destructive migration — n/a: function bodies only
- [x] Apply plan stated — with the next release

### Rollback

- [x] Rollback position stated — reapply the 0509 bodies in a new file

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | `record_label_sources` also deleted the whole draft row | fixed in 0625 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
