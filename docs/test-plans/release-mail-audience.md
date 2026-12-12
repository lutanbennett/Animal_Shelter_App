# Feature test plan: release-mail-audience (PR 1 of 2, stopgap A)

## Header

| | |
|---|---|
| Feature | Release email wears the product's name, not Lanna's |
| Backlog item | `docs/backlog.md` → #rmaud (PR 2 closes it; not ticked here) |
| Branch / worktree | `claude/release-mail-audience` @ `C:\Development\Animal_Shelter_release-mail-audience` |
| Dev server | n/a, nothing in the app changed |
| PR | this PR |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | 011566602 |

## 1. Scope and risk

- [x] Change is described in one sentence: `deploy.mjs` builds the release email with `PRODUCT_NAMES` instead of `DEFAULT_SHELTER_NAMES`
- [x] Files touched: `scripts/deploy.mjs`, `src/lib/release-mail.test.mjs`, one decision file
- [ ] Cards affected — n/a: no card changes; this is a deploy-time script and the people who receive the mail are unchanged
- [x] Out of scope: recipients, note filtering, logo, new audience (all PR 2)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line, every exit code 0:

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 287s
=== gates: test — npm test
=== gates: test exited 0 after 78s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `apply-migrations.mjs --status` reviewed — n/a: no migration
- [ ] `apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: `src/lib/release-mail.test.mjs` passes, including the test that pins the literal passed to `buildReleaseMail` in `deploy.mjs`
- [ ] Data persists — n/a: nothing is stored
- [ ] Create / edit / delete — n/a: nothing is stored
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: a one-identifier swap

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | n/a | no access surface changed | n/a |

- [ ] Every login above tested — n/a: no access surface
- [ ] A login that should not have access is blocked server-side — n/a: no access surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] Nearest pages still work — n/a: no page touched
- [ ] Shared file touched checked from a second page — n/a: no shared runtime file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: #rmaud stays open until PR 2
- [x] Design choice recorded in `docs/decisions/2026-12-12-release-mail-wears-the-product-name.md`
- [ ] README still accurate — n/a: README does not describe the email's name
- [ ] **Release notes.** n/a: a script change to who the email says it is from; no shelter user sees a change in the app (PR 2 carries the audience note)
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned: the pinned-literal test fails if the literal and the test disagree

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic
- [ ] Boundary or banding change assertions — n/a: no boundary
- [ ] Evidence pasted is the tool's actual output — n/a: the gates block above is a real run, unedited
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] `deploy: production → Supabase project` line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secret/env var in production — n/a: none added
- [ ] Migration and code ordering — n/a: no migration
- [ ] `apply-migrations --env production --dry-run` — n/a: no migration
- [ ] Production backup for destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position — deferred: release manager; this is a one-line revert and no migration is involved

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | the next release email reads CooperJaidee, not Lanna | next production release |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-12

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the next release's email

Manual verification by: pending: the next release's email is the first place this can be seen

Result: pass

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the branch
- [ ] Handed to the production release manager — pending: the release manager reads it at release time

Release manager acknowledgement: pending: release manager
