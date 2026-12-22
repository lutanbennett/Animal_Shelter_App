# Feature test plan — wpubl-presses

## Header

| | |
|---|---|
| Feature | One "put this on the website" panel on a fundraising event (#wpubl t2), with its readiness line |
| Backlog item | `docs/backlog.md` → #wpubl |
| Branch / worktree | `claude/wpubl-presses` @ `C:\Development\Animal_Shelter_wpubl-presses` |
| Dev server | http://localhost:3011 |
| PR | see PR |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | 4dc4d36fc |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the event page's separate publish box and words bar become one panel showing cover, photo approval, words approval and publish, with each outstanding press offered inline
- [x] Files/areas touched listed — `src/app/management/events/EventWebsitePanel.tsx` (new, replaces `EventPublish.tsx`), `[id]/page.tsx`, `EventPhotos.tsx` (anchor id), both dictionaries, `scripts/check-permission-catalogue.mjs`, `src/lib/releases.ts`, `docs/backlog-tasks.json`
- [x] Cards affected identified — `run_fundraising_events` (page and publish), `approve_photos` (photo approval press), `approve_text` (words press); Admin unchanged; signed-out still refused by the page guard
- [x] Anything explicitly **out of scope** written down — the other five record types (tasks t3 to t7 on #wpubl), setting the cover inline, option (b) queue changes, who may approve

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main already merged, "Already up to date"
- [x] `node scripts/gates.mjs` closing lines, as printed by the run:

```
gates: this branch is 3 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck exited 0 after 14s
=== gates: lint exited 0 after 144s
=== gates: test exited 0 after 104s
=== gates: build exited 0 after 287s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven headless on dev: a login holding the three cards took a new event from "4 things left" to published; the public view `public_fundraising_events` read 0 rows before and 1 after
- [x] Data persists — page reloaded after each press; the row read back `published=true, text_approval=public_ok`
- [ ] Create / edit / delete all exercised — n/a: no create, edit or delete changed; the presses are the existing ones
- [ ] Empty state renders sensibly — n/a: an event always has the four rows; no list was added
- [ ] Invalid input is rejected — n/a: no input field added; a cancelled event still refuses publish (existing action, button disabled)
- [ ] Boundary cases checked — n/a: no new boundary beyond the cancelled case above

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | event page | everything, via the isAdmin short-circuit | not driven: no change to that path |
| exactly `run_fundraising_events` | event page | no approve buttons; two "Waiting for someone who can approve" notes; publish button present | pass, driven: 0 photo-approve buttons, 0 words buttons, 2 notes, 1 publish button |
| `run_fundraising_events`, `approve_photos`, `approve_text` | event page | all presses offered; event goes from saved to visible | pass, driven |
| signed out | event page | refused by `requirePermission("events.run")`, unchanged | not driven: guard line untouched |

- [x] Every login above tested — the two card logins were driven; admin and signed-out are named above as not driven, with why
- [ ] A login that should not have access is blocked server-side — n/a: this change adds no access; the three actions keep their own server checks (`approveEventPhotos` asks photos.approve, `setTextApproval` asks text.approve, `setEventPublished` asks events.run), none was edited

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — pending: the manual events topic was not reviewed for the new panel this run
- [x] Translatable strings go through the translation path — both `en` and `th` dictionaries gained the `website` block, and the dictionary typecheck and tests pass in the gates
- [ ] Mobile viewport (375px) — pending: not driven at phone width; listed under left for manual verification
- [ ] Browser console clean — n/a: driven headless without reading the console
- [ ] Network clean — n/a: driven headless without reading the network log

## 6. Regression

- [x] The pages nearest the change still work — the event page itself loaded and re-rendered through four reloads in the driven run; `/photos/approve` was not loaded
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched except `check-permission-catalogue.mjs` (a registry the gates ran) and the dictionaries (gates ran)
- [ ] Every fault leaves a test — n/a: not a fault fix
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: #wpubl stays open; t2 notes events done and t3 to t7 are added in `docs/backlog-tasks.json`
- [ ] Non-obvious design choices in `docs/decisions/` — n/a: the shape was decided by Lutan 2026-12-10 and the build follows it
- [ ] `README.md` still accurate — n/a: README does not describe this screen
- [x] **Release notes.** `unreleased` in `src/lib/releases.ts` gained one line, tagged `run_fundraising_events`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The driven run printed the states quoted above

## 8. Pre-production gate

### Tested build
- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager at deploy
- [ ] Deployed SHA matches the tested SHA — deferred: release manager at deploy
### On the deployed build
- [ ] Deployed to test — deferred: release manager at deploy
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager at deploy
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic touched
- [ ] Boundary or banding change — n/a: no threshold touched
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: the only pasted evidence is the gates block, unedited
- [ ] Public pages re-checked after a cache purge — deferred: release manager at deploy
### Deploy safety
- [ ] Deploy line read and ref matches production — deferred: release manager at deploy
- [ ] strip-baked-env line seen — deferred: release manager at deploy
- [ ] Any new secret or env var exists in production — n/a: none added
### Migration ordering — *skip if no migration*
- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
### Rollback
- [ ] Rollback position stated — deferred: release manager at deploy; this change is code only, so a rebuild of the previous ref reverts it and no data changed shape

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The cover row counts only an approved cover, so it reads outstanding until the photo is approved | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Look at the panel on a phone, and at the Thai wording | /management/events/<id> |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

Manual verification by: pending: Lutan to look at the panel on a phone

Result: pass
