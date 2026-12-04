# Test plan: release-prs-second-pr

## Header

| | |
|---|---|
| Feature | release-prs-second-pr |
| Backlog item | `docs/backlog.md` → #rlprb |
| Branch / worktree | `claude/release-prs-second-pr` @ `C:\Development\Animal_Shelter_release-prs-second-pr` |
| Dev server | n/a: a release script, no UI |
| PR | pending: number known once opened |
| Tested by / date | Claude, 2026-12-04 |
| Carries a migration? | no |
| Tested at SHA | 1c59a5c1e |

## 1. Scope and risk

- [x] Change is described in one sentence: `release-prs.mjs` now lists a second PR opened from a branch an earlier PR used
- [x] Files touched: `scripts/release-prs.mjs`, `docs/backlog.md`, one decision file
- [ ] Cards affected — n/a: a release script; no card, admin or public page is touched
- [x] Out of scope: the runbook `docs/release-procedure.md`, all of `src/`, migrations

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` closing lines (typecheck and build skipped by the script: only a script and documents changed):

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 172s
=== gates: test — npm test
=== gates: test exited 0 after 97s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number one above main — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: over `94140ad93..c6c9becde` it lists #2044 and #2058, with and without `gh`, and prints the shared-branch NOTE with `gh`
- [ ] Data persists — n/a: no stored data
- [ ] Create / edit / delete — n/a: read-only script
- [ ] Empty state — n/a: a range with no PRs prints an empty list as before
- [ ] Invalid input — n/a: argument handling unchanged
- [x] Boundary: git-only run (no `gh` on PATH) still exits 0 and lists both PRs, branch shown as unknown

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | no UI | n/a |

- [ ] Every login tested — n/a: no UI surface
- [ ] Blocked server-side — n/a: no UI surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual updated — n/a: nobody using the app meets a release script
- [ ] Translatable strings — n/a: no UI strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] Nearest behaviour still works: the same range still reports 49 artifacts checked and exit 0
- [ ] Shared file loaded from a second page — n/a: no shared app file touched
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [x] Backlog item #rlprb ticked in `docs/backlog.md` on this branch
- [x] Decision added: `docs/decisions/2026-12-04-release-prs-second-pr-same-branch.md`
- [x] `README.md` still accurate (does not describe the script)
- [ ] **Release notes.** n/a: nobody using the app, and no Admin, would notice a release script change
- [x] Commit messages say why, not just what
- [x] Claims were measured: the 42 → 43 count and the git-only run were both run, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches — n/a: a script is not deployed
- [ ] Deployed to test — n/a: not deployed
- [ ] Smoke-tested on test — n/a: not deployed
- [ ] Timezone-sensitive behaviour — n/a: no dates derived
- [ ] Boundary or banding — n/a: no threshold
- [ ] Evidence is the tool's actual output — n/a: the gate output above is pasted unedited
- [ ] Public pages — n/a: not deployed
- [ ] Production deploy line read — n/a: not deployed
- [ ] strip-baked-env — n/a: not deployed
- [ ] New secret/env var — n/a: none added
- [ ] Migration with code that reads it — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: revert the commit; nothing deployed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | The item's "42 with both present" does not match: 42 was the old count without #2058, the new one is 43 | accepted, reported in the PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-04

### Manual verification

Manual verification by: n/a: a release script with no surface a person needs to look at

Result: pass
