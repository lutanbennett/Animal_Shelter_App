# Feature test plan


---

## Header

| | |
|---|---|
| Feature | ESLint no-undef on for worker and script .mjs files |
| Backlog item | `docs/backlog.md` → #undef t1 |
| Branch / worktree | `claude/undef-rule` @ `C:\Development\Animal_Shelter_undef-rule` |
| Dev server | n/a, no page changes |
| PR | not yet opened at this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | e921405b4 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) `eslint.config.mjs`, `scripts/check-donation-receipts-schema.mjs`, `scripts/check-home-screens.mjs`, `docs/`
- [ ] Cards affected — n/a: lint and script change only, no card behaviour; admin and public unaffected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised the three `receipt_issuer` failures in the receipts check are left, see Defects

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` — every gate exit code 0

```
=== gates: typecheck exited 0 after 168s
=== gates: lint exited 0 after 196s
=== gates: test exited 0 after 132s
=== gates: build exited 0 after 356s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Constraints and defaults exercised against real rows in a begin; … rollback… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Data persists — reload the page and the change is still there — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Empty state renders sensibly (no rows yet) — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | no page or card changes | n/a | n/a |

- [ ] Every login above tested — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Browser console clean — no errors or React warnings — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) no page changed; `check-home-screens.mjs` prints all ok
- [ ] Any shared file touched (NavLinks.tsx, manual/en.ts, shared libs) checked fr… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [x] Every fault leaves the lint rule is the test: an undeclared `failures` in `worker/index.mjs` made `npm run lint` fail, then was reverted
- [x] Nothing merged from `main` during `sync` was broken by this branch sync brought nothing in

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nobody would notice a lint rule
- [x] Commit messages say why, not just what
- [x] Claims in commit every figure quoted was read from a run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Deployed SHA matches the tested SHA — deploy.mjs prints both the target projec… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Smoke-tested on test.lannacare.org — the happy path works on the deployed Work… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour. Work… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of the band … — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Evidence pasted into this plan is the tool's actual output, unedited. A hand… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Public pages (/, /adopt, /our-work, /donate) re-checked after a cache pu… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs

### Deploy safety

- [ ] deploy: production → Supabase project <ref> line read and the ref matches pr… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] strip-baked-env: removed N env var(s) from the Worker bundle seen in the deplo… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes, the pr… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] node scripts/apply-migrations.mjs --env production --dry-run run and clean — i… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] For a destructive or rewriting migration only: a production backup exists an… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs

### Rollback

- [ ] Rollback position stated, including what it does not cover. Production is se… — n/a: no page, data, migration or deploy is changed by a lint rule and two script repairs

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-donation-receipts-schema.mjs`: 3 of 69 checks fail, `receipt_issuer` refuses the test login with 42501 (pre-existing, hidden while the script could not run) | accepted, reported for the planner to file |

## Left for manual verification

Nothing: there is no surface a person needs to look at.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR does not exist at this commit
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass with accepted defects

Release manager acknowledgement: n/a: nothing to deploy
