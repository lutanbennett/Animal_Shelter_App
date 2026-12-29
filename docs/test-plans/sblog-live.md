# Test plan: sblog-live

## Header

| | |
|---|---|
| Feature | Read the shelter row once per page; do not ask for units signed out |
| Backlog item | `docs/backlog.md` → #sblog t2 |
| Branch / worktree | `claude/sblog-live` @ `C:\Development\Animal_Shelter_sblog-live` |
| Dev server | `http://localhost:3002` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | dcf044c14 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/lib/shelter-settings.ts`, `src/lib/unit-list-server.ts`, `src/lib/google/shelter-drive-credentials.ts`, `src/lib/auth/shelter-sign-in-providers.ts`, `src/lib/tags/shelter-addresses.ts`
- [x] Cards affected identified: none; no access changes. Admin and signed-out pages read the same data as before
- [x] Out of scope: cron, calendar sweep and settings screens; measuring production (t5)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck exited 0 after 142s
=== gates: lint exited 0 after 140s
=== gates: test exited 0 after 138s
=== gates: build exited 0 after 271s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: ten page loads, signed out and in, returned the same visible text as before
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: nothing is written
- [ ] Empty state — n/a: no new view
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no values computed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| management test login | /, /login, /about, /my, /residents | as before | same |
| signed out | /, /login, /about; /my and /residents go to /login | as before | same |

- [ ] Every login above tested — n/a: no card or access rule changes; the two logins above were loaded
- [ ] Blocked server-side — n/a: no access rule changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual — n/a: nothing a person does changes
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: pages were read as text only, no client code changed
- [x] Network: no new errors in the dev server log (dev `/api/pi-status` 404 is pre-existing, the Worker answers it in production)

## 6. Regression

- [x] Nearest pages still work: /, /login, /about, /my, /home, /residents
- [x] Shared files checked by loading pages
- [ ] **Every fault leaves a test.** n/a: the cost is request count inside a React server render, which the node tests cannot run; measured by counting requests, figures in the decision file
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: the item stays open (t4, t5); task t2 is ticked in `docs/backlog-tasks.json`
- [x] Design choices added in `docs/decisions/2026-12-29-shelter-row-read-once-per-page.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: nothing a page shows changes; the item says no release note
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no dates involved
- [ ] Boundary or banding — n/a: none
- [x] Evidence pasted is tool output
- [ ] Public pages re-checked after purge — deferred: release manager
- [ ] Deploy target ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secrets — n/a: none added
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback: redeploy the previous SHA; nothing in the database changes

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty — n/a: nothing visible changes

Manual verification by: n/a: nothing visible changes

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — pending: done when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass
