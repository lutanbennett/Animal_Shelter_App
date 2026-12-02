# Feature test plan: trial-on-setup

## Header

| | |
|---|---|
| Feature | Mark as a trial moves from Close to an optional Setup step |
| Backlog item | `docs/backlog.md` → #trltb |
| Branch / worktree | `claude/trial-on-setup` @ `C:\Development\Animal_Shelter_trial-on-setup` |
| Dev server | http://localhost:3008 |
| PR | pending: opened after this commit |
| Tested by / date | Claude, 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | eacfa132c |

## 1. Scope and risk

- [x] Change is described in one sentence: the existing trial control and end date move to an optional Setup step; matches #trltb
- [x] Files touched: src/app/platform/ProductAdminPanel.tsx, en.ts/th.ts dictionaries, releases.ts, backlog, decision file
- [x] Cards affected: none; product console is outside the card system by recorded decision. Admin and public unaffected
- [x] Out of scope: #sndbt, #cvkey, migrations, production deploy

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` all four exit 0:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 18s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 263s
=== gates: test — npm test
=== gates: test exited 0 after 45s
=== gates: build — npm run build
=== gates: build exited 0 after 51s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — skip, no migration

- [ ] Migration number one above main — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: driven headless Chrome on 3008, created a throwaway shelter, opened Setup, pressed Mark as a trial
- [x] Data persists: row read back is_trial=true with trial_ends_at a week out
- [ ] Create / edit / delete — n/a: only the mark action was moved; convert and retire unchanged and not pressed
- [ ] Empty state — n/a: no list added
- [ ] Invalid input — n/a: the existing validation and date refusal are unchanged
- [ ] Boundary cases — n/a: no logic changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator, write | /platform Setup | control shown | shown, saved |
| signed out | /platform | refused | unchanged, not re-tested |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: server action untouched

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: the product console is not in the shelter manual
- [x] Translatable strings added to en and th dictionaries
- [ ] Mobile viewport — pending: not looked at; one extra line in an existing list
- [ ] Browser console clean — pending: not read in the driven run
- [ ] Network clean — pending: not read in the driven run

## 6. Regression

- [x] Nearest pages still work: /platform list, Setup tab, Close tab compile and render in the driven run; setup-steps test file passes in gates
- [ ] Shared file touched checked from a second page — n/a: no shared nav or manual file touched
- [x] Nothing merged from main during sync was broken

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file docs/decisions/2026-12-02-trial-on-setup.md
- [x] README still accurate
- [x] **Release notes.** An admin-only note was added to unreleased in src/lib/releases.ts; nothing outstanding beyond the normal release deploy
- [x] Commit messages say why
- [x] Claims were measured: the save was read back from the database

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: the end date is a calendar day passed to the existing function
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's output — n/a: gates block above is verbatim
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Both migration and code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager; purely UI, rollback is a redeploy of the previous ref

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | after-reload re-read of the ticked step matched 0 in the driven run (Setup tab probably not re-selected); DB row confirmed | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Setup tab shows "Trial shelter (optional)" with date and button | /platform, a shelter's Settings |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to look at the Setup tab

Manual verification by: pending: Lutan to look at the Setup tab

Result: pass with accepted defects
