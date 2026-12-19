# Test plan: bkfmt-guard

## Header

| | |
|---|---|
| Feature | Refuse a commit or PR that rewrites most of a backlog data file |
| Backlog item | `docs/backlog.md` → #bkfmt t1 |
| Branch / worktree | `claude/bkfmt-guard` @ `C:\Development\Animal_Shelter_bkfmt-guard` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3008` |
| PR | see PR |
| Tested by / date | Claude, 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | 20ab37dbf |

## 1. Scope and risk

- [x] Change: new check script and lib, pre-commit hook call, CI job `backlog-reformat`
- [x] Touched: `scripts/check-backlog-reformat.mjs`, `scripts/lib/backlog-reformat.mjs`, test, `.githooks/pre-commit`, `ci.yml`
- [x] Cards: none; tooling only
- [x] Out of scope: groom-backlog skill wording; names.json indent

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 10s
=== gates: lint exited 0 after 90s
=== gates: test exited 0 after 70s
=== gates: build exited 0 after 155s
gates: typecheck=0 lint=0 test=0 build=0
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
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path: unit tests (5) pass; a small edit passes
- [x] Real hook refused a scratch 2-space re-indent of docs/backlog-tasks.json (3167 of 3170 lines, rc=1); scratch commit discarded
- [ ] Create / edit / delete all exercised — n/a: no data screen
- [ ] Empty state renders sensibly — n/a: no UI
- [ ] Invalid input rejected — n/a: see the re-indent refusal above
- [ ] Boundary — n/a: 100-line floor covered by the small-file unit test

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | no UI | n/a | n/a |

- [ ] Every login above tested — n/a: no UI
- [ ] A login that should not have access is blocked server-side — n/a: no access surface

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings go through the translation path — n/a: no strings

- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] Nearest surface: the existing backlog checks (waiting, tasks) still pass in the same hook run
- [x] Shared files touched (pre-commit, ci.yml) exercised: hook ran end to end on real commits
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked (#bkfmt) and its story left the tasks file
- [x] Decision file: docs/decisions/2026-12-19-backlog-rewrite-guard.md
- [ ] `README.md` still accurate — n/a: not mentioned there
- [ ] **Release notes.** — n/a: tooling only, no shelter user would notice
- [x] Commit messages say why
- [x] Claims were measured: the refusal was produced by the real hook on the real file

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic changed; the route's logic is untouched
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is actual output — n/a: only the gates block, pasted as printed
- [ ] Public pages re-checked — n/a: not a public page
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Both migration and code — n/a: no migration
- [ ] Dry-run against production — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: tooling only, revert the commit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-19

Manual verification by: n/a: nothing needs a person to look; no UI

- [ ] The manual list above is empty — n/a: empty list, nothing to sign for
- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed with the PR
- [ ] Handed to the production release manager — n/a: handover happens at release

Result: pass
