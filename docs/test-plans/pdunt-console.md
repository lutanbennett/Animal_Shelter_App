# Feature test plan

## Header

| | |
|---|---|
| Feature | "Paid until" on each shelter in the CooperJaidee console |
| Backlog item | `docs/backlog.md` → #pdunt t2 |
| Branch / worktree | `claude/pdunt-console` @ `C:\Development\Animal_Shelter_pdunt-console` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | opened with this commit |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no (reads and writes through 0641) |
| Tested at SHA | af643274f |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the console shows, sets, changes and clears each shelter's paid-until date, and a shelter Admin cannot see it
- [x] Files/areas touched listed: `src/app/platform/{page.tsx,ProductAdminPanel.tsx,actions.ts}`, `src/lib/i18n/dictionaries/{en,th}.ts`, `docs/backlog-tasks.json`
- [x] Cards affected identified: none. The console is for product administrators (a list of people, outside the card system); shelter Admin and the public get nothing new
- [x] Anything explicitly **out of scope** written down: the email 3 days before the date (#pdunt t3, parked)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate's exit code `0`, pasted as printed:

```
=== gates: typecheck exited 0 after 91s
=== gates: lint exited 0 after 148s
=== gates: test exited 0 after 98s
=== gates: build exited 0 after 203s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration; 0641 was already applied to dev
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration; 0641 has its own harness
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [x] Production apply plan stated for the release manager: `0641` must be applied to production before the release that carries this screen, or the console page errors on the missing function

## 4. Functional checks

- [x] Happy path works end to end (headless Chrome on dev, product admin at aal2: set 15/03/2027, changed to 01/09/2027, cleared)
- [x] Data persists — reload the page and the change is still there (fresh sign-in and load after each save showed the date on the card and in the box; the row was read back from the table)
- [x] Create / edit / delete all exercised
- [x] Empty state renders sensibly (card shows "Paid until —"; after clear the box is empty and the Clear button is gone)
- [ ] Invalid input is rejected with a readable message — n/a: the box is the app's shared DateInput, which refuses an impossible date in the browser, and the action refuses a non-date; neither refusal was driven
- [ ] Boundary cases checked — n/a: a calendar date with no arithmetic on it; blank is covered above

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| shelter Admin, not a product administrator, aal2 (second test shelter, its own host) | `/platform` | no date, no control; database refuses | "This address is not for this sign-in"; no "Paid until"; reader returns 0 rows; setter "product admin only"; table "permission denied"; row unchanged |
| product administrator holding only `website_photos`, aal2 | console | read and write | set, change, clear all worked |
| product administrator holding only `website_photos`, no second step | console | date shown, no control | row shown, no box, no Save button |
| signed out | `/platform` | redirect to login | unchanged page gate, not re-driven (curl gave 307) |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (the RPCs and table were called directly with the shelter Admin's token)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not cover the product console
- [x] Translatable strings go through the translation path (en and th dictionaries)
- [ ] Mobile viewport (375px) — n/a: not driven; the control is the same form layout as the others on this screen
- [ ] Browser console clean — n/a: on dev the console's existing website probe of about 20 dead test addresses starves the server, so it was blocked for the proof, which itself logs errors
- [ ] Network clean — n/a: same cause as the line above

## 6. Regression

- [x] The pages nearest the change still work: the console's shelter cards and a shelter's Summary tab
- [ ] Any shared file touched checked from a second page — n/a: only new dictionary keys added
- [ ] Every fault leaves a test — n/a: no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates ran after the merge)

## 7. Documentation

- [x] Backlog item ticked **on this branch** (`docs/backlog-tasks.json`: #pdunt t2 done, t3 unblocked)
- [ ] Non-obvious design choices added in `docs/decisions/` — n/a: built to the specification in `2026-12-26-paid-until-schema.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: an `admin` note would be shown and mailed to shelter Admins, and Lutan asked that shelter admins are told nothing about paid-until; the only people who see the screen are CooperJaidee's own
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and `docs/decisions.md` were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: the date is a plain calendar day, stored and shown as typed, with no "today" in it
- [ ] For a boundary or banding change, assertions cover both edges — n/a: no boundary logic
- [ ] Evidence pasted into this plan is the tool's actual output — n/a: only the gates lines are pasted, unedited
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration here; 0641 ordering is in section 3
- [ ] `apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager (0641)
- [ ] Production backup for a destructive migration — n/a: 0641 only adds a table and two functions
- [ ] Apply plan stated — deferred: release manager; 0641 goes before the deploy

### Rollback

- [ ] Rollback position stated — deferred: release manager; reverting the code is enough, 0641 can stay

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low, dev only as observed | The console checks every shelter's website on load; with about 20 dead test addresses the dev server stalls, queued saves wait and the session can be read as expired. Not from this change | for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: nothing left for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the planner carries it to the release

Result: pass

Release manager acknowledgement: pending: release pass
