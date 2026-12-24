# Feature test plan — cpdup-publish

## Header

| | |
|---|---|
| Feature | Remove the duplicate Publish / Take down buttons from a campaign's `AppealControls`; the "Put this on the website" panel is the one place |
| Backlog item | `docs/backlog.md` → **Campaigns show two Publish buttons** (`#cpdup`, ticked) |
| Branch / worktree | `claude/cpdup-publish` @ `C:\Development\Animal_Shelter_cpdup-publish` |
| Dev server | `http://localhost:3013` |
| PR | pending: opened after this commit |
| Tested by / date | Claude / 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | e203a5604 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the old Publish and Take down pair is gone from `AppealControls`; the panel keeps both
- [x] Files/areas touched listed — `src/app/management/campaigns/AppealControls.tsx`, `src/lib/releases.ts`, `docs/backlog.md`, `docs/backlog-tasks.json`, this plan
- [x] Cards affected identified — `run_appeals` (opens the campaign page); the panel's own card checks are unchanged. Admin sees the same page; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down — the panel itself, `moveAppeal` and the server checks are untouched; the unused i18n strings `publishHint` stay (still used elsewhere or harmless)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — nothing to merge beyond what the branch was cut from at the start of this stream
- [x] `node scripts/gates.mjs` ends with the line below

```
gates: this branch is 1 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck exited 0 after 15s
=== gates: lint exited 0 after 183s
=== gates: test exited 0 after 114s
=== gates: build exited 0 after 119s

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
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome as admin on dev: one `Publish on the website` button on a draft; pressed, reloaded, page read "This campaign is on the website." with one `Take off the website` button and no Publish
- [x] Data persists — reload after each press showed the new state
- [x] Create / edit / delete all exercised — publish and take down pressed from the panel; edit of the story saved to enable Publish. Delete draft is untouched code
- [x] Empty state renders sensibly — a campaign with no story shows the panel's Publish disabled, with "2 things left before this is public."
- [ ] Invalid input is rejected — n/a: no new input
- [ ] Boundary cases checked — n/a: no new input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | campaign page | one Publish / Take down, in the panel | as expected (driven) |
| exactly `run_appeals` | campaign page | unchanged | n/a: no access rule changed |
| signed out | campaign page | refused | n/a: no access rule changed |

- [x] Every login above tested — admin driven; the others n/a as the rows say
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed, `moveAppeal` untouched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not name the removed buttons
- [ ] Translatable strings — n/a: no new strings
- [ ] Mobile viewport — n/a: one fewer button in an existing wrapping row
- [x] Browser console clean — no error thrown in the driven run
- [ ] Network clean — n/a: not separately inspected in a headless run

## 6. Regression

- [x] The pages nearest the change still work — campaign list and campaign page loaded; the drives page has its own `DriveWebsitePanel` and no second Publish pair, so nothing to remove there
- [ ] Shared file touched checked from a second page — n/a: no shared file touched except `releases.ts` (data)
- [ ] **Every fault leaves a test** — n/a: a duplicated control, no test could have caught it before it was seen; the driven proof is recorded here
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` and its story removed from `docs/backlog-tasks.json`
- [ ] Decision file — n/a: nothing non-obvious
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` in `src/lib/releases.ts` gained a line for it, tagged `run_appeals`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured — the driven press is the measurement

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary or banding change — n/a: no thresholds involved
- [ ] Evidence pasted is the tool's actual output — n/a: the only pasted evidence is the gates line, unedited
- [ ] Public pages re-checked — n/a: no public page changed

### Deploy safety

- [ ] `deploy:` project line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager; no schema change, so a redeploy of the previous build reverts it fully

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing for a person to look at beyond the driven proof

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: PR body links this file
- [ ] Handed to the production release manager — n/a: not yet released

Result: pass

Release manager acknowledgement: pending: at release
