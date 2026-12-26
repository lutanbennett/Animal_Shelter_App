# Feature test plan

## Header

| | |
|---|---|
| Feature | One copy of each dictionary in the Worker (#cfsiz t2): finding only |
| Backlog item | `docs/backlog.md` → #cfsiz (t2 stays open) |
| Branch / worktree | `claude/cfsiz-one-copy` @ `C:\Development\Animal_Shelter_cfsiz-one-copy` |
| Dev server | n/a: no code changed |
| PR | see the PR itself |
| Tested by / date | Claude, 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | 265b3eb8c |

## 1. Scope and risk

- [x] Change is described in one sentence: a decision file recording that the three dictionary copies come from three Turbopack layers and cannot be merged cleanly; no code.
- [x] Files/areas touched listed: `docs/decisions/2026-12-26-dictionary-copies-per-layer.md`, this plan
- [x] Cards affected identified: none
- [x] Out of scope written down: any change to how pages read wording

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — done before the PR
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`:

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped  (docs-only diff; the gates script skips it, as CI does)
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] The finding was measured: the string counted in the built `handler.mjs` (three modules) and the three chunk files named in the decision file
- [ ] Data persists — n/a: no code changed
- [ ] Create / edit / delete all exercised — n/a: no code changed
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [ ] Boundary cases checked — n/a: no code changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | no change | n/a |

- [ ] Every login above tested — n/a: no access change
- [ ] A login that should not have access is blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no user-visible behaviour
- [ ] Translatable strings go through the translation path — n/a: no strings added
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no page change
- [ ] Network clean — n/a: no page change

## 6. Regression

- [ ] The pages nearest the change still work — n/a: nothing deployed, no code changed
- [ ] Any shared file touched checked from a second page — n/a: no source file touched
- [ ] Every fault leaves a test — n/a: no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: t2 is deliberately left open; the saving was not made
- [x] Non-obvious design choices recorded: `docs/decisions/2026-12-26-dictionary-copies-per-layer.md`
- [ ] `README.md` still accurate — n/a: not affected
- [ ] **Release notes.** n/a: nobody would notice; documents only
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Counts from the built Worker

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: no code changed, so nothing to deploy
- [ ] Smoke-tested on test — n/a: nothing deployed
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic
- [ ] Boundary or banding change assertions — n/a: no boundary logic
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering

- [ ] Migration and reading code in one PR — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated: revert the documents; nothing else changed.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | nothing | n/a |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-26

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — n/a: no screen or behaviour changed

Manual verification by: n/a: documents only, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed in the PR
- [ ] Handed to the production release manager — n/a: not yet released

Result: pass
