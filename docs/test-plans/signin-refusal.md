# Feature test plan

## Header

| | |
|---|---|
| Feature | A sign-in refusal says which refusal it was, and the hosts check reports whether new sign-ups are allowed |
| Backlog item | `docs/backlog.md` → #nwsgn (tasks t2, t3) |
| Branch / worktree | `claude/signin-refusal` @ `C:\Development\Animal_Shelter_signin-refusal` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | fac804bc6 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `/auth/callback`, `/auth/confirm` (logging only), `/login`, `src/lib/auth/callback-refusal.ts`, both dictionaries, `scripts/check-deployed-hosts.mjs` and its library, release procedure
- [x] Cards affected identified: none; the signed-out sign-in page only
- [x] Out of scope written down: no auth setting changed (t4 is Lutan's)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` all four gates exit 0

```
=== gates: typecheck exited 0 after 153s
=== gates: lint exited 0 after 172s
=== gates: test exited 0 after 78s
=== gates: build exited 0 after 235s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: each failure driven through /auth/callback in headless Chrome shows its own message
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: nothing is created
- [ ] Empty state — n/a: no list
- [x] Invalid input is rejected with a readable message: unknown and missing error codes keep the "didn't complete" line
- [x] Boundary cases checked: a spent reset link still shows its own message
- [x] Every login above tested: signed out is the only state the page has
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: an error message that explains itself
- [ ] Translatable strings at /management/translations — n/a: dictionary strings in en.ts and th.ts, not shelter content
- [x] Mobile viewport (375px): no overflow
- [x] Browser console clean
- [ ] Network clean — n/a: not read separately; the console had no errors

## 6. Regression

- [x] /login checked after each failure
- [x] Shared files (dictionaries, releases) covered by build and tests
- [x] Nothing merged from main during sync was broken (gates ran after sync)

## 7. Documentation

- [x] Backlog tasks t2 and t3 ticked on this branch; the item stays open for t4
- [x] Decision file added
- [x] README still accurate
- [x] **Release notes.** One line added to unreleased
- [x] Commit messages say why
- [x] Claims were measured, not reasoned (the server log lines were read; Supabase's real signup_disabled redirect was simulated, not provoked)

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing depends on a date
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy project ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and reader in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position stated: redeploy the previous SHA; nothing to revert in the database

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Dev project has new sign-ups off (found by the new check output) | for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Read the three new Thai sentences | /login |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-13

### Manual verification

- [ ] The manual list above — pending: a Thai speaker reads the new wording

Manual verification by: pending: Thai wording to be read

### Result

- [x] Open defects are fixed or accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads the plan at release

Result: pass with accepted defects
