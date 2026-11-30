# Feature test plan

## Header

| | |
|---|---|
| Feature | A cron notice names its own shelter |
| Backlog item | `docs/backlog.md` → `#g5z6q` (left open, see section 7) |
| Branch / worktree | `claude/cancelled-visit-shelter` @ `C:\Development\Animal_Shelter_cancelled-visit-shelter` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3011` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-11-30 |
| Carries a migration? | no |
| Tested at SHA | e01cfc162 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: no card or access changes; only the wording of two cron-sent mails
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

Changed: `src/lib/shelter-settings.ts` (`shelterNamesOf`), `src/lib/shelter-names-default.ts` (`namesFromRow`),
`src/lib/clinics/calendar-notice.ts`, `src/lib/clinics/calendar-poll.ts`, `src/lib/merch/supplier-email.ts`, one new
test. Out of scope: `src/lib/status/alerts.ts` `send()`'s From name (found, not fixed; decision file).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck exited 0 after 156s
=== gates: lint exited 0 after 377s
=== gates: test exited 0 after 77s
=== gates: build exited 0 after 407s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — reload the page and the change is still there — n/a: nothing is saved; the change is mail wording
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no create, edit or delete
- [x] Empty state renders sensibly (no rows yet)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no user input
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

Happy path, at the composing level: `shelterNamesOf`'s exact query run on dev for every shelter and passed through
the real `namesFromRow()` + `cancelledVisitLine()`; `test-shelter-2` composed "cancelled in Test Shelter 2 too".
A driven calendar cancellation was not done (decision file, Proof). Empty state / boundary: a null row and a
blank `display_name` fall back per field (unit test).

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | no page changed | wording of cron-sent mails only | n/a |

- [ ] Every login above tested — n/a: no page, action or access changed
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no access changed

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: nav untouched
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: nothing a user operates changed
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: the notice wording is composed in code as before, unchanged text
- [ ] Mobile viewport (375px) — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: `shelterNames()` keeps its behaviour and now delegates to `shelterNamesOf`; covered by the build gate and the existing calendar-notice tests, no page loaded
- [x] Nothing merged from `main` during `sync` was broken by this branch

Checked: `calendar-notice.test.mjs` and `calendar-readers-per-shelter.test.mjs` still pass in the test gate.

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: left open on purpose; the From name in `alerts.ts` `send()` is still the fallback's on the cron and the proof is not a driven cancellation
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no second shelter is live; nobody can see this today
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: no date logic changed
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no boundary or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover**

Rollback: redeploy the previous SHA; no schema, nothing else to revert.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `alerts.ts` `send()` From name is the fallback shelter's on a cron path | deferred to backlog (planner to file; file out of scope this batch) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-11-30

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: no surface a person needs to look at; the change is cron mail wording, proved by test and a dev read

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
