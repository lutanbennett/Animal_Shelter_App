# Feature test plan: release-mail-audience (PR 2 of 2, shape B; PR 1 was #2306)

## Header

| | |
|---|---|
| Feature | Release email routed by recipient class, with a product-level note audience |
| Backlog item | `docs/backlog.md` → #rmaud (PR 2 closes it; not ticked here) |
| Branch / worktree | `claude/release-mail-audience` @ `C:\Development\Animal_Shelter_release-mail-audience` |
| Dev server | n/a, nothing in the app changed |
| PR | PR 2 on this branch |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | 100424dee |

## 1. Scope and risk

- [x] Change is described in one sentence: the release email is built once per recipient class (product admins; each shelter's admins), each reading only the notes it may see
- [x] Files touched: `scripts/deploy.mjs`, `src/lib/release-mail-routing.ts` (+test), `src/lib/releases.ts`, `src/lib/release-audience.ts`, `scripts/lib/release-note-tags.mjs`, `docs/backlog-tasks.json`, one decision file
- [ ] Cards affected — n/a: no card changes; this is a deploy-time script and the people who receive the mail are unchanged
- [x] Out of scope: the per-shelter inlined logo (needs Lutan's decision on the send path), `worker/trial-notice.mjs`, the auth-mail secrets, #lgcch

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line, every exit code 0:

```
=== gates: typecheck exited 0 after 19s
=== gates: lint exited 0 after 116s
=== gates: test exited 0 after 67s
=== gates: build exited 0 after 57s
gates: typecheck=0 lint=0 test=0 build=0
```

- [x] A first gates run after the merge failed typecheck and build (`platform` missing from the `ReleaseNote` union; the note using it was committed after the earlier run). Fixed in 100424dee and rerun, above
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

- [x] Happy path: unit tests in `release-mail-routing.test.mjs` cover grouping, per-shelter names, note filtering, an all-product release mailing no shelter, and no email for an empty class. These are unit tests of the pure builder, not a delivered email; the live send is untested (relay refuses outside UAT/Production)
- [ ] Data persists — n/a: nothing is stored
- [ ] Create / edit / delete — n/a: nothing is stored
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no input
- [x] Admin roles not named `admin` are found (dev, both real PostgREST queries, 2026-12-12). Old `roles.key=eq.admin`: 10 rows, 10 people. New `roles.is_admin=eq.true`: 12 rows, 12 people. The 2 extra are Admin roles keyed `dev_signin_admin_*`, both people missed by name; nobody found by name is lost. Renaming the real Admin role was tried first and the database refused it ("The admin role is fixed: it cannot be renamed or re-kinded"), so nothing was changed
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

- [x] Backlog tasks ticked in `docs/backlog-tasks.json`; item #rmaud stays open for the logo decision task
- [x] Design choice recorded in `docs/decisions/2026-12-12-release-mail-audience.md`
- [ ] README still accurate — n/a: README does not describe the email's name
- [x] **Release notes.** `unreleased` gained a `platform: true` line (product administrators only), since only they would notice the change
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
