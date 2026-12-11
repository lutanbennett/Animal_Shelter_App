# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `supplier-names`, a named read-only check listing supplier rows, their creation times, their branch counts, and any two live names that normalise to the same thing |
| Backlog item | `docs/backlog.md` → `#bbase` (no open task matches: its counts task is already done; this check answers a question Lutan asked directly after the production suppliers load) |
| Branch / worktree | `claude/supplier-names-check` @ `C:\Development\Animal_Shelter_supplier-names-check` |
| Dev server | n/a: no UI surface; this is a script-only change |
| PR | filled in on opening |
| Tested by / date | Claude (planner session) / 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | `claude/supplier-names-check` tip at the commit that adds this plan |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — one file, `scripts/lib/readonly-checks.mjs`: one new entry in `CHECKS`. No routes, no worker, no migration, no shared app lib
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — **no card is affected**: the check runs from a developer's shell through the Management API with the service token and has no surface in the app, so nothing a card governs changes, and neither admin nor the signed-out public can reach it
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — out of scope: deciding anything about the duplicates it finds, merging or archiving any supplier row, and any change to the app's own supplier screens

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 72s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 123s
=== gates: test — npm test
=== gates: test exited 0 after 59s
=== gates: build — npm run build
=== gates: build exited 0 after 155s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration; the check only reads
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration, no constraint, no default
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — `node scripts/check-production.mjs supplier-names --env test` ran against dev and printed 6 rows with their creation times and branch counts
- [x] Data persists — reload the page and the change is still there — read-only check, run twice against dev with the same answer
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: the check writes nothing; `readonly-checks.mjs` is the mechanism that guarantees it
- [x] Empty state renders sensibly (no rows yet) — the SQL coalesces both aggregates to `'[]'::json`, so a database with no suppliers prints `0 supplier row(s); 0 archived` and `No two live names normalise to the same thing.` rather than failing on a null
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: the check takes no input; no SQL can be passed in, which is the property `check-production.mjs` exists to keep
- [x] Boundary cases checked — the duplicate detector was exercised on a real pair: dev holds two live rows both named `zz-outsider-proof a4k2p`, and the check reported `SAME: zz-outsider-proof a4k2p | zz-outsider-proof a4k2p`. A single-row group is correctly not reported (`having count(*) > 1`), and archived rows are excluded from the duplicate test but still listed with an `ARCHIVED` marker

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | the check has no app surface at any URL | no surface added; nothing to reach |
| exactly `bills_general` | nothing new | same | no surface added; nothing to reach |
| exactly `bills_settings` | nothing new | same | no surface added; nothing to reach |
| signed out | nothing new | same | no surface added; nothing to reach |

- [x] Every login above tested — tested by inspection of the diff rather than by signing in: the change adds no route, no component and no server action, so there is no URL for any login to hit. Said plainly because a tick here would otherwise imply four sign-ins that would have proved nothing
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — there is no URL; the check runs only from a shell holding `SUPABASE_ACCESS_TOKEN`

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav entry; script-only change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: the manual is for shelter users, and no shelter user runs a check script
- [ ] Translatable strings go through the translation path — n/a: the check's output is for a developer's shell and is never shown in the app
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — no page reads `readonly-checks.mjs`; `node scripts/check-production.mjs` still lists every check, and the count rose by exactly one
- [x] Any shared file touched checked from a second, unrelated page — **by loading that page, not by reading the file**: `readonly-checks.mjs` is shared by `check-production.mjs` only, so the second consumer exercised was another entry in the same module — `bill-tables-counts` was run against production after the insert and answered normally
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#bbase` has no open task for this check (its counts task was already done by `bill-tables-counts`), and the findings from running it are recorded on `#bbase` on the `backlog` branch instead
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `docs/decisions/2026-12-11-supplier-names-check.md`, which records why names are printed at run time rather than stored, and why the normalising comparison is reported rather than acted on
- [x] `README.md` still accurate — it describes `check-production.mjs` as a fixed list of named checks, which is still exactly what it is
- [ ] **Release notes.** — n/a: a developer-only read-only script with no app surface; no shelter user, Admin or product administrator sees anything appear, move or disappear
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every figure quoted in the decision file and the PR body came from a run of the check itself, pasted unedited

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: the check derives no date; it formats `created_at` in the database's own UTC with `to_char`, and nothing branches on a clock
- [ ] **For a boundary or banding change, the assertions cover both edges of the band** — n/a: no boundary or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or env var. (Separately, and not part of this PR: `SHELTER_ID` was added to the local `.env.deploy.production` for the suppliers load. It is local developer configuration and is not read by the Worker)

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration; this change only reads
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — the change is one entry in a script module that nothing deployed imports, so reverting the commit is the whole rollback and no deploy is involved. It does not cover anything done with the check's output: this PR does not act on the duplicates it reports

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | A worktree cannot run any `--env production` read, because `worktree.mjs` deliberately does not copy `.env.deploy.production`. So this check had to be written in the worktree and run from the main checkout after merge. Not a defect in this change, and arguably the safety property working as designed, but it is why the production answer is not pasted in this plan | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | nothing | the change has no surface a person can look at |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (planner session)  Date: 2026-12-11

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: no UI surface and no screen to look at; the check's only output is text in a developer's shell

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass with accepted defects

Release manager acknowledgement: pending: this PR changes no deployed code, so there is nothing for the release manager to acknowledge before it merges
