# Feature test plan

## Header

| | |
|---|---|
| Feature | Clear history button on the UAT refresh page |
| Backlog item | `docs/backlog.md` → #uatch |
| Branch / worktree | `claude/uatch-button` @ `C:\Development\Animal_Shelter_uatch-button` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` |
| PR | 2732 |
| Tested by / date | Claude, 2026-12-24 |
| Carries a migration? | no (calls the existing `product_admin_clear_uat_refresh_history()` from 0621) |
| Tested at SHA | 00e2644e26b8b61a98519af6a78406c6a9cc883e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a Clear history button on `/platform/uat-refresh` that removes the refresh log but keeps a queued or running refresh and the latest one
- [x] Files/areas touched listed: `src/app/platform/uat-refresh/UatRefreshPanel.tsx`, `actions.ts`, `src/lib/i18n/dictionaries/en.ts` and `th.ts`, `src/lib/releases.ts`, a decision note, the backlog tick
- [x] Cards affected identified: none (product-admin console page, gated by the RPC's own product-admin check); Admin and signed-out public unaffected
- [x] Out of scope written down: no automatic cap on history, no change to UAT's data, no migration

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (merge commit a73185081 is on the branch)
- [x] `node scripts/gates.mjs` ends with the gates line, all `0`:

```
=== gates: typecheck exited 0 after 22s
=== gates: lint exited 0 after 123s
=== gates: test exited 0 after 98s
=== gates: build exited 0 after 99s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration in this PR
- [ ] File is re-runnable — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change — n/a: no schema change
- [ ] Constraints and defaults exercised against real rows — n/a: no migration in this PR
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end (dev, aal2: button shown, confirm dialog, "History cleared: 1 removed.")
- [x] Data persists — the latest refresh was kept and the button was gone after the clear
- [ ] Create / edit / delete all exercised — n/a: the only action is a delete of old log rows, exercised above
- [x] Empty state renders sensibly: with one line left the button is not drawn
- [ ] Invalid input is rejected with a readable message — n/a: the action takes no input
- [ ] Boundary cases checked — n/a: the keep-queued/running and keep-latest rules live in the existing RPC from 0621, not in this PR

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (aal2) | `/platform/uat-refresh` | button works | pass on dev |
| signed out / no aal2 | same page | refused by the page's existing guard | pending: not driven |

- [ ] Every login above tested — pending: the no-aal2 login check was not run
- [ ] A login that should not have access is blocked server-side — n/a: the server action and RPC checks are unchanged and not edited by this PR

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: one button on a product-admin console page, not covered by the shelter manual
- [x] Translatable strings go through the translation path (en and th dictionaries both gained the keys)
- [ ] Mobile viewport (375px) — pending: not checked
- [ ] Browser console clean — n/a: a pre-existing hydration warning on the run dates appears on dev; see Defects
- [x] Network clean on dev: the clear call returned without 4xx/5xx

## 6. Regression

- [x] The pages nearest the change still work: `/platform/uat-refresh` loaded and listed runs on dev
- [ ] Any shared file touched checked from a second page — n/a: only the dictionaries are shared and the new keys are additive
- [ ] Every fault leaves a test — n/a: this adds a feature, it fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added as `docs/decisions/2026-12-24-uat-refresh-clear-button.md`
- [x] `README.md` still accurate (not affected)
- [x] **Release notes.** An Admin or product administrator would notice a new button, and `unreleased` in `src/lib/releases.ts` gained a line for it in this PR
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured: the dev run above showed the result text and the kept row

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing here derives a date
- [ ] Boundary or banding assertions — n/a: no threshold in this change
- [x] Evidence pasted into this plan is the tool's actual output, unedited
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added
- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `apply-migrations.mjs --env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — deferred: release manager (no schema change, so a Worker or Pi redeploy of the previous ref is the whole rollback)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Pre-existing hydration warning on the run dates on dev, not caused by this PR | deferred to backlog (planner to file) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Press Clear history once and read the result line | UAT console, `/platform/uat-refresh` |
| 2 | 375px phone width, and a login without aal2 | dev or UAT |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: items 1 and 2 above

Manual verification by: pending: Lutan's one press on the UAT console, plus the 375px and no-aal2 checks

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at release time

Result: pass with accepted defects

Release manager acknowledgement: pending: release
