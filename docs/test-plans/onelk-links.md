# Feature test plan: onelk-links

## Header

| | |
|---|---|
| Feature | What is waiting in the left menu; System status as the one link for four pages |
| Backlog item | `docs/backlog.md` → `#onelk` t1 and t4 |
| Branch / worktree | `claude/onelk-links` @ `C:\Development\Animal_Shelter_onelk-links` |
| Dev server | `http://localhost:3001` |
| PR | not yet open at this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 40b2064a9 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: What is waiting is a left-menu link under My tasks, and System status links the four pages whose hub tiles it replaces.
- [x] Files/areas touched listed: `NavLinks.tsx`, `admin/status/page.tsx`, `lib/menu/hub-pages.ts`, `lib/permissions/routes.ts`, manual, release notes
- [x] Cards affected identified: `review_hub` (menu link), `drive_links` (keeps its tile); Admin loses four tiles from The shelter page; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down: t2 and t3; the old Operations, Management and Settings landings; System status layout (#mrhub t7)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 153s
=== gates: lint exited 0 after 205s
=== gates: test exited 0 after 170s
=== gates: build exited 0 after 406s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Schema checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: headless Chrome against the dev server, three logins (matrix below)
- [ ] Data persists — n/a: links and tiles only, nothing is saved
- [ ] Create / edit / delete all exercised — n/a: no record changes
- [ ] Empty state renders sensibly — n/a: no list added
- [ ] Invalid input is rejected — n/a: no input added
- [ ] Boundary cases checked — n/a: no values handled

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (aal2) | /hub/shelter, /admin/status | menu has What is waiting under My tasks; no tiles for waiting, Drive links, Files held, Google connection, assistant log; status links all four | as expected |
| exactly `drive_links` | /hub/shelter | keeps the Drive links tile; /admin/status refused; no waiting link | as expected |
| exactly `review_hub` | /my | menu has What is waiting; /admin/status refused; /hub/shelter refused (nothing left on it for this login) | as expected |
| signed out | nothing new | the pages' own guards are unchanged | n/a: no guard changed |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (/admin/status by URL went to /no-access)

## 5. Cross-cutting

- [x] Nav entry correct: drawn for admin and `review_hub`, not for `drive_links`
- [ ] Manual updated (`src/lib/manual/en.ts`) and reads correctly at `/manual` — pending: lines updated; the /manual page was not opened
- [ ] Translatable strings go through the translation path — n/a: no new interface strings; labels come from existing dictionary entries
- [ ] Mobile viewport (375px) — pending: the new links on System status and the phone menu have not been looked at on a phone width
- [ ] Browser console clean — n/a: not captured in the headless run
- [ ] Network clean — n/a: not captured in the headless run

## 6. Regression

- [x] The pages nearest the change still work: /my, /hub/shelter, /admin/status
- [x] Any shared file touched checked from a second page by loading it: the menu on /my and /hub/shelter
- [ ] **Every fault leaves a test.** — n/a: a layout change asked for by the owner, not a fault
- [x] Nothing merged from `main` during `sync` was broken by this branch (nothing merged)

## 7. Documentation

- [x] Backlog item ticked (tasks t1 and t4) on this branch
- [x] Non-obvious design choices added: `docs/decisions/2026-12-30-onelk-one-link.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Two lines added to `unreleased`, one tagged `review_hub`, one Admin only
- [x] Commit messages say why, not just what
- [x] Claims in commit messages were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded and tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing reads the date
- [ ] Boundary or banding assertions — n/a: no threshold changed
- [ ] Evidence pasted is the tool's actual output — n/a: only the gates block, pasted as printed
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed
- [ ] Deploy safety: Supabase project ref line — deferred: release manager
- [ ] Deploy safety: strip-baked-env line — deferred: release manager
- [ ] New secret/env var in production — n/a: none added
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position stated — deferred: release manager (code only; a redeploy of the previous SHA reverts it)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The four links read well and fit on a phone | System status |
| 2 | The manual lines read well | /manual |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the two items above

Manual verification by: pending: a person to look at System status on a phone and the manual lines

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links to this file
- [ ] Handed to the production release manager — n/a: the release reads docs/test-plans from main

Result: pass

Release manager acknowledgement: pending: release time
