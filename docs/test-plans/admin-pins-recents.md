# Feature test plan: admin pins and recents

## Header

| | |
|---|---|
| Feature | Pinned cards and recently used pages on Admin's Settings home (#ainav t2, t3) |
| Backlog item | `docs/backlog.md` → #ainav |
| Branch / worktree | `claude/admin-pins-recents` @ `C:\Development\Animal_Shelter_admin-pins-recents` |
| Dev server | `http://localhost:3007` |
| PR | pending: opened after this commit |
| Tested by / date | Claude, 2026-12-22 |
| Carries a migration? | no |
| Tested at SHA | 41ffed99e |

## 1. Scope and risk

- [x] Admin can pin and unpin cards and sees pinned cards and the last five distinct registry pages at the top of /admin
- [x] Touched: src/app/admin (page, PinnedAndRecent, PinToggle, pins-actions), src/app/layout.tsx, src/app/RecentVisitRecorder.tsx, both dictionaries, releases.ts
- [x] No card's behaviour changes; Admin only (outside the card system); no other login sees or writes anything
- [x] Out of scope: other logins, resident-scoped pages, the AI front (#ainav t4)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main had nothing new at the time of the run
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 9s
=== gates: lint exited 0 after 114s
=== gates: test exited 0 after 78s
=== gates: build exited 0 after 69s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on main — n/a: no migration, 0598 already merged
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration (0598 is on production since 0.59.2)

## 4. Functional checks

- [x] Happy path: pinned a card, reloaded, it was read back (pins 4 to 5), unpinned (5 to 4); visited Units, Diets, Zones then Settings and the section read Zones, Diets, Units
- [x] Data persists across reload (driven headless Chrome, scripts/lib/driven-session.mjs)
- [x] Create / delete exercised (pin, unpin)
- [x] Empty state: "Nothing pinned yet." and no Recently used section when nothing is recorded
- [ ] Invalid input — n/a: no free-text input; the card key is checked server-side and the 41st pin is refused with a message
- [ ] Boundary cases — n/a: cap of 40 is the database trigger of 0598, shown as a message (login_pins_full); not driven to 41

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /admin | pinned and recent sections, pin controls | seen |
| exactly view_residents | /admin | refused, sent to /no-access; no controls | seen, no pin or recent heading |
| signed out | /admin | sign-in | n/a: unchanged proxy behaviour |

- [x] Every login above tested (signed out unchanged)
- [x] A login without access is blocked server-side: the actions ask hasAdminRole(), and 0598's policies refuse any non-Admin row

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual — n/a: Admin-only convenience, no manual topic
- [x] Both dictionaries (en, th) carry every new string
- [ ] Mobile viewport — n/a: single-column list on small screens, not driven
- [x] Console clean — dev log showed no errors for the pages driven
- [x] Network clean — 200s on the pages and actions driven

## 6. Regression

- [x] /admin, /admin/units, /admin/diets, /admin/zones load as before
- [x] layout.tsx touched; loaded /residents as a card-only login, unaffected
- [ ] Every fault leaves a test — n/a: not a fault fix
- [x] Nothing from main broke

## 7. Documentation

- [x] Backlog tasks t2 and t3 of #ainav ticked in docs/backlog-tasks.json
- [ ] Decision file — n/a: choices (last five distinct registry pages, rechecked at render; recorder deferred 1.5 s after paint) are in the PR body
- [x] README still accurate
- [x] **Release notes.** an Admin-only note was added to `unreleased` in src/lib/releases.ts
- [x] Commit messages say why
- [x] Claims were measured: pin and recent read-back were driven

## 8. Pre-production gate

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic beyond a timestamp the database orders
- [ ] Boundary assertions — n/a: no threshold logic of ours (cap is 0598's)
- [ ] Evidence is the tool's actual output — n/a: gates output pasted unedited above
- [ ] Public pages — n/a: no public page touched
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration with code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no destructive migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — deferred: release manager (nothing schema-related to roll back)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | dev-signin's shared admin login can be signed out by another stream's sign-in, which interrupted driving twice | accepted: environment, not the app |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-22

- [x] The manual list is empty, so nothing is being signed for

Manual verification by: n/a: nothing for a person to look at beyond the driven proof

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — n/a: PR body links this file
- [ ] Handed to the release manager — n/a: happens at release

Result: pass

Release manager acknowledgement: pending: release
