# Feature test plan

## Header

| | |
|---|---|
| Feature | A shelter's mail carries the shelter's own logo |
| Backlog item | `docs/backlog.md` → `#mlogo` |
| Branch / worktree | `claude/shelter-logo-on-mail` |
| Dev server | `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 6671bd538 |

## 1. Scope and risk

- [x] Mail on the shared layout shows the shelter's logo, else the product mark, matching the item
- [x] Touched: `mail-logo.ts` (new), `mail-layout.ts`, `shelter-settings.ts`, auth send-email route, adopter invite, supplier email, status alerts
- [ ] Cards affected identified — n/a: no card or screen changes; recipients of mail are unchanged
- [x] Out of scope: whether Lanna's logo file is real (`#lcalg`); calendar and Drive alerts, which do not use the shared layout

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit 0

```
=== gates: typecheck exited 0 after 9s
=== gates: lint exited 0 after 83s
=== gates: test exited 0 after 48s
=== gates: build exited 0 after 51s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — pending: a delivered mail from production showing a shelter's logo (test and UAT websites are closed, so cannot show one)
- [x] The logo address answers with no session on dev (`200 image/png`)
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: nothing is written
- [x] Empty state: a shelter with no logo gets the product mark (test)
- [ ] Invalid input — n/a: no input
- [x] Boundary cases: closed website, failed read, another shelter's address, non-square logo (tests)

### Role access matrix

- [ ] Every login tested — n/a: no page, action or permission changed
- [ ] Blocked server-side — n/a: no new route or public path

## 5. Cross-cutting

- [ ] Nav entry — n/a: no navigation change
- [ ] Manual updated — n/a: no screen or step changes
- [ ] Translatable strings — n/a: no new interface strings
- [ ] Mobile viewport — n/a: no page changed
- [ ] Browser console — n/a: no page changed
- [ ] Network — n/a: no page changed

## 6. Regression

- [x] Mail layout and auth mail tests pass, as part of the test gate
- [ ] Shared file checked from a second page — n/a: no shared page file touched
- [x] Nothing from `sync` broken (gates ran after it)

## 7. Documentation

- [ ] Backlog item ticked — n/a: reworded instead; the delivered-mail check is still open
- [x] Decision file `docs/decisions/2026-12-08-shelter-logo-on-mail.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured or marked as not proved

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted is unedited
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy line matches production — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback: redeploy the previous ref; no schema or data to revert

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The layout forced the logo square | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The shelter's logo shows in a delivered Gmail message | production: send a test alert after release |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [ ] The manual list is empty or checked by a person — pending: a delivered mail after release

Manual verification by: pending: a delivered mail showing a shelter's logo after a production release

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — n/a: linked from the PR body
- [ ] Handed to the release manager — pending: next release

Result: pass

Release manager acknowledgement: pending: next release
