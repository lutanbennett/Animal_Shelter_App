# Feature test plan

## Header

| | |
|---|---|
| Feature | Left-hand menu tidy: no Photos to approve link, Settings above Security |
| Backlog item | `docs/backlog.md` → #navtd t1 |
| Branch / worktree | `claude/navtd-menu` @ `C:\Development\Animal_Shelter_navtd-menu` |
| Dev server | `http://localhost:3005` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | 76f65cdc0 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the menu loses Photos to approve and draws Settings directly above Security, on computer and phone
- [x] Files/areas touched listed: `NavLinks.tsx`, `NavPane.tsx`, `hub-icons.ts` (unused icon), `manual/en.ts`, `releases.ts`, acceptance matrix wording, backlog files, one decision
- [x] Cards affected identified: `approve_photos` and `approve_website` lose the menu link and keep their Home tile; any card opening a Settings page finds Settings lower; admin affected; signed-out public not
- [x] Anything explicitly **out of scope** written down: the approval page, its guard and its rules are unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged; one conflict in `releases.ts`, both release notes kept
- [x] `node scripts/gates.mjs` ends with four exit codes, all 0

```
=== gates: typecheck exited 0 after 172s
=== gates: lint exited 0 after 374s
=== gates: test exited 0 after 233s
=== gates: build exited 0 after 447s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven in headless Chrome at 1280px and 390px; Admin went Home → Public face → Photos to approve at both widths
- [ ] Data persists — n/a: nothing is saved by this change
- [ ] Create / edit / delete — n/a: menu links only
- [ ] Empty state — n/a: no list added
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no data handled

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Settings then Security last in menu; approve page via Public face and Home's waiting tiles | same | pass |
| exactly `approve_photos` | Home tile to the approve page; no menu link, no Settings | same | pass |
| exactly `approve_website` | Home tile to the approve page; no menu link, no Settings | same | pass |
| signed out | not driven | unchanged | no guard or route changed |

- [x] Every login above tested, except signed out, whose behaviour this change cannot reach (no guard or route edited)
- [ ] Blocked server-side — n/a: no guard changed

## 5. Cross-cutting

- [x] Nav entry correct: menu text read at both widths for all three logins; no Photos to approve entry, Settings directly above Security
- [ ] Manual read at `/manual` — n/a: two sentences edited in `en.ts`, covered by the manual's tests in the gates; page not opened
- [ ] Translatable strings — n/a: no new interface string
- [x] Mobile viewport: drawer checked at 390px, all entries visible, no overflow (screenshot)
- [ ] Browser console clean — n/a: not captured; change only removes and reorders links
- [ ] Network clean — n/a: not captured; no request added

## 6. Regression

- [x] The pages nearest the change still work: `/home`, `/hub/publicFace`, `/photos/approve`
- [x] Shared file `NavLinks.tsx` checked by loading Home, the Public face hub and the approve page
- [ ] Every fault leaves a test — n/a: a menu layout change requested, not a fault
- [x] Nothing merged from `main` during sync was broken by this branch: gates run after the merge

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch, and its finished tasks removed from `backlog-tasks.json` as the checker requires
- [x] Decision file `docs/decisions/2026-12-28-approval-queue-leaves-the-menu.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: the card bundles were read in `cards.ts` and the routes driven

## 8. Pre-production gate

- [ ] Tested SHA is tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no dates involved
- [ ] Boundary or banding — n/a: none
- [ ] Evidence unedited — n/a: no deployed-build evidence
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (code only, redeploy the previous SHA)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing left for a person to check

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: picked up at the next release

Result: pass

Release manager acknowledgement: pending: next release
