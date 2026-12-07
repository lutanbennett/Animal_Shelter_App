# Feature test plan

## Header

| | |
|---|---|
| Feature | Schema for a shelter's plain export with a single-use download link (0495) |
| Backlog item | `docs/backlog.md` → `#shkey` |
| Branch / worktree | `claude/shelter-leave-export-schema` @ `C:\Development\Animal_Shelter_shelter-leave-export` |
| Dev server | not needed: schema only |
| PR | this one |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | yes |
| Tested at SHA | the branch head |

## 1. Scope and risk

- [x] One sentence: 0495 adds a private bucket, columns and functions so a shelter's export can be plain and downloaded by link
- [x] Areas: `supabase/migrations/`, `supabase/harness/`, the security registry and tenancy catalogue
- [x] Cards affected: none; the product administrator's console only, outside the card system
- [x] Out of scope: the Pi job, console and link page (the next PR); a shelter-side button (not built)

## 2. Automated gates

- [x] `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` all four exit 0

```
=== gates: typecheck exited 0 after 82s
=== gates: lint exited 0 after 154s
=== gates: test exited 0 after 90s
=== gates: build exited 0 after 265s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [x] Number is one above `main`'s highest (0494), checked with `--base origin/main`
- [x] `--status` reviewed
- [x] `--dry-run` ok
- [x] Applied to dev
- [x] Re-runnable (`if not exists` / `or replace` / `on conflict`); the harness re-runs it after the apply and passes
- [x] Existing rows read correctly: new columns default to false/empty, the old function and console are untouched
- [x] Harness `supabase/harness/0495_shelter_leave_export.sql`: another login and anon refused every door; each file taken once; wrong and expired tokens refused
- [x] Undo is written in the migration's header
- [ ] Production apply plan — n/a: written here, the release manager applies 0495 before deploying the app PR that reads it

## 4. Functional checks

- [x] Happy path in the harness: request, ready, link, take a file
- [ ] Data persists — n/a: no UI in this PR
- [ ] Create / edit / delete — n/a: no UI in this PR
- [ ] Empty state — n/a: no UI in this PR
- [x] Invalid input refused (unlisted file name, wrong token)
- [x] Boundary cases: expired link refused

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator, aal2 | the console functions | allowed | allowed (harness) |
| any other signed-in login | nothing | refused | refused (harness) |
| signed out | nothing | refused | refused (harness) |

- [x] Every login above tested
- [x] Refused server-side, by the database

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: no UI
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] The live console's `product_admin_shelter_export_requests` is unchanged
- [ ] Shared UI files — n/a: none touched
- [x] Nothing from `main` broken (gates)

## 7. Documentation

- [ ] Backlog item ticked — n/a: it closes with the app PR
- [ ] Decision file — n/a: it lands with the app PR
- [x] README still accurate
- [ ] **Release notes.** — n/a: nothing visible changes until the app PR is deployed and the Pi is updated
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: expiry compares timestamps, no calendar day
- [ ] Both edges of a boundary — n/a: expiry is proven past and future in the harness
- [ ] Evidence is unedited output — n/a: none pasted beyond gates
- [ ] Public pages re-checked — n/a: none touched
- [ ] Production ref read — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secret — n/a: none
- [x] Migration and reading code are in separate PRs
- [ ] Production dry-run — deferred: release manager
- [ ] Backup for destructive migration — n/a: additive
- [ ] Apply plan — deferred: release manager, 0495 before the deploy
- [x] Rollback: additive, safe to leave

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing ticked that was not executed

Automated checks by: Claude  Date: 2026-12-07

- [x] The manual list is empty

Manual verification by: n/a: schema only, nothing to look at

- [x] No open defects
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the release manager — pending: the next release

Result: pass

Release manager acknowledgement: pending: next release
