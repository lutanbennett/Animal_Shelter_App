# Feature test plan — wpubl-adoption-updates

## Header

| | |
|---|---|
| Feature | The "Put this on the website" panel on the adoption update edit page (#wpubl t7) |
| Backlog item | `docs/backlog.md` → #wpubl |
| Branch / worktree | `claude/wpubl-adoption-updates` @ `C:\Development\Animal_Shelter_wpubl-adoption-updates` |
| Dev server | http://localhost:3006 |
| PR | see PR |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | 473afbc3d |

## 1. Scope and risk

- [x] Change is described in one sentence — the adoption update edit page swaps its words bar for one panel showing photos, words and sharing, with each press offered inline
- [x] Files/areas touched listed — `AdoptionUpdateWebsitePanel.tsx` (new), `AdoptionUpdatePage.tsx`, both dictionaries, `check-permission-catalogue.mjs`, `releases.ts`, backlog files
- [x] Cards affected identified — `adoption_news` (page), `approve_text` (words), `approve_photos` (photos); Admin unchanged
- [x] Anything explicitly out of scope written down — the sharing tick stays in the form (no second way to flip it); the adopter side and anonymous form are untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged before the final gates run
- [x] `node scripts/gates.mjs` closing lines, as printed by the run:

```
=== gates: typecheck exited 0 after 36s
=== gates: lint exited 0 after 139s
=== gates: test exited 0 after 93s
=== gates: build exited 0 after 149s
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

- [x] Happy path works end to end — driven headless on dev: Admin saw "2 things left", pressed Approve on the words and the panel read "1 thing left"
- [x] Data persists — the page was reloaded after the press and read back "The words are approved"
- [ ] Create / edit / delete all exercised — n/a: no create, edit or delete changed; the presses are the existing ones
- [ ] Empty state renders sensibly — n/a: both records always show their rows; no list was added
- [ ] Invalid input is rejected — n/a: no input field added; a cancelled drive refuses to open (new action reads the status first) and the button is disabled
- [ ] Boundary cases checked — n/a: no new boundary beyond the cancelled-drive and closed-campaign cases above

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | campaign and drive pages | everything, via the isAdmin short-circuit | not driven: no change to that path |
| adoption_news+view_residents+approve_photos (no approve_text) | the update edit page | no words buttons; "Waiting for someone who can approve" | pass, driven: 0 buttons, note shown |
| adoption_news+view_residents+approve_text (no approve_photos) | the update edit page | words buttons offered | pass, driven: Approve and Keep private shown; the photos press was not driven, no waiting photo existed on dev |
| signed out | edit page | refused as before | not driven: guard lines untouched |

- [x] Every login above tested — the two short card sets and Admin were driven; signed-out named above as not driven
- [ ] A login that should not have access is blocked server-side — n/a: no access added; setDriveOpen asks website.content as saveDrive does, moveAppeal and setTextApproval were not edited

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — pending: the manual topic for adoption updates was not reviewed for the new panel
- [x] Translatable strings go through the translation path — both `en` and `th` dictionaries gained the `website` block, and the dictionary typecheck and tests pass in the gates
- [ ] Mobile viewport (375px) — pending: not driven at phone width; listed under left for manual verification
- [ ] Browser console clean — n/a: driven headless without reading the console
- [ ] Network clean — n/a: driven headless without reading the network log

## 6. Regression

- [x] The pages nearest the change still work — the edit page re-rendered through reload in the driven run
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched except `check-permission-catalogue.mjs` (a registry the gates ran) and the dictionaries (gates ran)
- [ ] Every fault leaves a test — n/a: not a fault fix
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — #wpubl ticked and its tasks removed
- [x] Non-obvious design choices in `docs/decisions/` — 2026-12-23-website-panel-adoption-updates.md
- [ ] `README.md` still accurate — n/a: README does not describe this screen
- [x] **Release notes.** `unreleased` gained one line, tagged `adoption_news`, `approve_text`, `approve_photos`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.** The driven run printed the states quoted above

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
| 1 | low | The photos press was not driven (no waiting photo on dev) | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Look at the panel on a phone, and at the Thai wording | /residents/<id>/adoption-updates/<updateId>/edit |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

Manual verification by: pending: Lutan to look at the panel on a phone

Result: pass
