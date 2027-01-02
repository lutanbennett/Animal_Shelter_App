# Feature test plan

## Header

| | |
|---|---|
| Feature | phstd-slowcheck: measured report on the signed-in photo check (#phstd t8) and the per-picture sign-in call (#phstd t6) |
| Backlog item | `docs/backlog.md` → #phstd t8, t6 (both stay open: the choice is Lutan's) |
| Branch / worktree | `claude/phstd-slowcheck` @ `C:\Development\Animal_Shelter_phstd-slowcheck` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` (not needed: report only) |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | 55c209cba |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: no behaviour changes; the report only adds `docs/design/2027-01-02-photo-check-and-signin-call.md` and this plan
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [ ] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — n/a: documents-only diff, so gates.mjs skipped all four by design (as CI does); its run is below

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration; the timing harnesses behind the report all ran inside begin … rollback and kept nothing
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no code change
- [ ] Data persists — reload the page and the change is still there — n/a: no code change
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no code change
- [ ] Empty state renders sensibly (no rows yet) — n/a: no code change
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no code change
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no code change

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: no code change | n/a: no code change | n/a: no code change |
| signed out | n/a: no code change | n/a: no code change | n/a: no code change |

- [ ] Every login above tested — n/a: no access changes
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no access changes

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no UI change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no UI change
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no UI change
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI change
- [ ] Browser console clean — no errors or React warnings — n/a: no UI change
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no UI change

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: no code change
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared file touched
- [ ] **Every fault leaves a test.** — n/a: the change fixes no fault; it is a report
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: t8 and t6 stay open until Lutan chooses an option; t8's production half is the planner's after 0693 is released
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — n/a: no choice made yet; the options report is docs/design/2027-01-02-photo-check-and-signin-call.md
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a report in docs/design; nobody using the app would notice
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: documentation only, nothing deploys
- [ ] Deployed SHA matches the tested SHA — n/a: documentation only, nothing deploys

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: documentation only, nothing deploys
- [ ] Smoke-tested on `test.lannacare.org` — n/a: documentation only, nothing deploys
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: no date logic
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** — n/a: no boundary change
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no public page change

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — n/a: documentation only, nothing deploys
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — n/a: documentation only, nothing deploys
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. — n/a: documentation only; reverting the commit removes the report

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: a report with no app surface | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Opus 5.5)  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: a report with no app surface; nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is linked from the PR body, not pasted
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass

Release manager acknowledgement: n/a: documentation only, nothing deploys
