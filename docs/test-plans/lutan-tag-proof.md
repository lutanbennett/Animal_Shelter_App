# Feature test plan — lutan-tag-proof

## Header

| | |
|---|---|
| Feature | Run the backlog tag guard in `.githooks/pre-commit` (`check-backlog-tags.mjs --staged`) so the `backlog` branch is covered |
| Backlog item | `docs/backlog.md` → none (second half of the 2026-12-01 tag guard) |
| Branch / worktree | `claude/lutan-tag-proof` @ `C:\Development\Animal_Shelter_lutan-tag-proof` |
| Dev server | not started — no UI surface |
| PR | pending: opened after this commit |
| Tested by / date | Claude / 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | pending: filled by the PR head |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — `--staged` mode plus a hook entry; the rule table is unchanged
- [x] Files/areas touched listed — `scripts/check-backlog-tags.mjs`, its test, `.githooks/pre-commit`, a decision file, this plan
- [x] Cards affected identified — none; admin and the public are not affected, no app code touched
- [x] Anything explicitly **out of scope** written down — the rule itself is not retuned; `check-backlog-waiting.mjs` untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — pushed and merged cleanly
- [x] `node scripts/gates.mjs` closing lines, as printed (typecheck and build skipped by the script: no TypeScript or build-read path changed):

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 141s
=== gates: test exited 0 after 161s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — `node --test scripts/check-backlog-tags.test.mjs`: 7 pass, incl. a real-git `--staged` fail(3)/pass(0); `sh -n .githooks/pre-commit` ok
- [ ] Data persists — n/a: no UI or stored data
- [ ] Create / edit / delete — n/a: no UI
- [ ] Empty state — n/a: no UI
- [x] Invalid input is rejected — a staged edit leaving the tag exits 3 naming the item
- [x] Boundary cases checked — replayed 44 real `backlog` commits as staged edits: `#plsso` fails, 24 of the last 40 would fail (see decision file), recent plain commits pass

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | n/a | n/a — developer tooling, no access rule |
| signed out | n/a | n/a | n/a — developer tooling, no access rule |

- [ ] Every login above tested — n/a: no app surface
- [ ] A login without access is blocked — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work — the four other backlog checks still run in the same hook; the CI `backlog-tags` bare/`--base` path is unchanged code
- [ ] Shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: no backlog item
- [x] Non-obvious design choices added as a decision file — `docs/decisions/2026-12-09-backlog-tag-guard-on-the-backlog-branch.md`
- [ ] `README.md` still accurate — n/a: README does not describe the hooks
- [ ] Release notes — n/a: developer tooling, no shelter user would notice
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned — the 24-of-40 and `#plsso` results are from real replays

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding change — n/a: not a banding change
- [ ] Evidence pasted is unedited tool output — n/a: no evidence block beyond the gates run
- [ ] Public pages re-checked — n/a: no public change

### Deploy safety

- [ ] Production project line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reading code in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: revert the PR; the hook is dev tooling and fails open

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | 24 of the last 40 `backlog`-branch commits would fail the guard | accepted: rule not retuned, reported to Lutan |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

- [x] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: developer tooling, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: at PR creation
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
