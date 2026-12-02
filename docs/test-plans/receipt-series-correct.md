# Feature test plan — receipt-series-correct

## Header

| | |
|---|---|
| Feature | App half of #rcpsx: on the platform console's Receipt numbers form, the letters box is editable again while no receipt has been issued with them, and says why in English and Thai |
| Backlog item | `docs/backlog.md` → `#rcpsx` (ticked in this PR; the already-issued case is NOT built) |
| Branch / worktree | `claude/receipt-series-correct` @ `C:DevelopmentAnimal_Shelter_receipt-series-correct` |
| Dev server | not used — the console needs a product-admin login with two-step, which a worktree cannot get |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-01 |
| Carries a migration? | no — reads `0462` (PR #1991, merged and applied to dev) |
| Tested at SHA | `c5ae910c7` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the receipt letters can be corrected from the console while nothing has been issued; once a receipt exists the box stays read-only, as #1989 made it
- [x] Files/areas touched listed — `src/app/platform/ProductAdminPanel.tsx`, `src/app/platform/setup-steps-offer-their-own-control.test.mjs`, `src/lib/i18n/dictionaries/en.ts`, `th.ts`, `src/lib/releases.ts`, `docs/backlog.md`, this plan
- [x] Cards affected identified — none: the console is product-admin only, outside the card system; the control is drawn under the existing `canWrite`
- [x] Anything explicitly **out of scope** written down — the already-issued case (Lutan's to answer); the issuer name and address behaviour from #1989, unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — merged `origin/main` after PR #1991
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — closing lines from this run:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 10s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 225s
=== gates: test — npm test
=== gates: test exited 0 after 67s
=== gates: build — npm run build
=== gates: build exited 0 after 128s
gates: typecheck=0 lint=0 test=0 build=0
```

All four gates passed in this worktree. **Re-run after `worktree.mjs sync`, by the planner session, after the stream that wrote this plan was archived** — the earlier block held only the closing line, so this one carries each gate and its own timing, which is the part only a real run has.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration in this PR; `0462` shipped in PR #1991 with its own plan and harness

## 4. Functional checks

- [ ] Happy path works end to end — pending: a product administrator with two-step opens Setting up → Receipt numbers on a shelter with no receipts issued, changes the letters, saves, and sees them stick
- [ ] Data persists — n/a: the save path is unchanged; the database side is proved by the `0462` harness on dev
- [ ] Create / edit / delete all exercised — n/a: only the edit is new, and it is the `0462` harness's correction case
- [ ] Empty state renders sensibly — n/a: unchanged; with no series stored the box was already editable
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: unchanged; the function's own messages, asserted in the harness
- [x] Boundary cases checked — guard test: a database that does not send the flag (before `0462`) reads as locked; `!== true`, never `=== false`

### Access matrix

| Login | Can reach | Expected | Result |
|---|---|---|---|
| product admin, aal2 | the letters box | editable only while correctable | pending — needs two-step |

- [ ] Every login above tested — pending: a product-admin login with two-step
- [ ] A login that should not have access is blocked server-side — n/a: no new action; the setter's gates are unchanged (harness)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: the manual does not cover the platform console
- [x] Translatable strings go through the translation path — `receiptsSeriesCorrectable` in `en.ts` and `th.ts`, and `receiptsNote` corrected in both
- [ ] Mobile viewport (375px) — n/a: one short line of text added under an existing box
- [ ] Browser console clean — pending: needs the two-step login
- [ ] Network clean — pending: needs the two-step login

## 6. Regression

- [x] The pages nearest the change still work — the #1989 guard test still passes with its read-only assertion narrowed, not removed (8 of 8)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: the dictionaries gain one key; `npm test` checks the Thai entry
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — `#rcpsx`, its `waiting:` tag removed, the not-built case named in the tick
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-01-receipt-series-correctable.md` (PR #1991)
- [x] `README.md` still accurate — it does not describe receipt series
- [x] **Release notes.** — #1989's unreleased line corrected rather than a second line added: both ship in the same release, with `0462`, so it is true on the day it ships
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned** — the guard test output and the `0462` harness

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager, for the deploy output; the harness and gates output above is unedited
- [ ] Public pages re-checked after a cache purge — n/a: no public page reads these functions

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; it reads `0462`, which must be on production first

### Rollback

- [x] Rollback position stated — revert this PR; the box goes back to read-only over any stored series

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | On a shelter with no receipts issued, the letters box is editable with the "can still be corrected" line, and a changed series saves | console → Setting up → Receipt numbers |
| 2 | On a shelter that has issued a receipt, the box is read-only with the "already on issued receipts" line | same |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a product administrator with two-step

Manual verification by: pending: a product administrator with two-step, items 1 and 2 above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list, as every schema PR is

Result: pass

Release manager acknowledgement: n/a: not yet released
