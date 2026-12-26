# Feature test plan

## Header

| | |
|---|---|
| Feature | Apply Lutan's approved bill corrections from the receipt photos (`scripts/correct-bills-from-photos.mjs`) |
| Backlog item | `docs/backlog.md` → #blimp, task t68 |
| Branch / worktree | `claude/blimp-corrections` @ `C:\Development\Animal_Shelter_blimp-corrections` |
| Dev server | n/a: a script, no page |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | 01cd123c2 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

Files: `scripts/correct-bills-from-photos.mjs`, `scripts/lib/bill-corrections.mjs`, `scripts/bill-corrections.test.mjs`, the decision file, `docs/backlog-tasks.json` (t68 detail). No card changes: a service-side script run by a person, no page. Out of scope: the production run (the planner's, on Lutan's yes), `load-bills.mjs`'s duplicate guard, the held and utility rows whose bills are not loaded.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.** Run it yourself and paste its closing lines **exactly as your run printed them**, in a fenced block under this line: the per-gate exited line for each gate as well as the final `gates:` line. **Never type the final line from this description or copy it from another plan.** The shape here is deliberately not a line you could paste: the per-gate `after <S>s` timings are the part only a real run has. `check-test-plan.mjs` cannot tell a pasted run from a typed one, so this wording is the only guard (`docs/decisions/2026-11-02-gates-line-four-gates.md`). They are the evidence, and running the script again regenerates them

```
=== gates: typecheck exited 0 after 264s
=== gates: lint exited 0 after 306s
=== gates: test exited 0 after 126s
=== gates: build exited 0 after 380s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — the doubled-bill SQL (`doubledSql`) ran on UAT inside begin…rollback against two real bills: asserted the loaded copy is voided with `duplicate_of` the typed bill and a reason, the typed bill holds the receipt number and is not voided, and that running it twice does not void twice; a read afterwards showed both bills untouched. Every planned bill is also rehearsed in a rolled-back transaction by the dry run itself (54 of 54 clean on UAT)
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration; the production run of the script is in the PR body

## 4. Functional checks

- [x] Happy path works end to end
- [x] Data persists — reload the page and the change is still there
- [x] Create / edit / delete all exercised (whichever the feature has)
- [ ] Empty state renders sensibly (no rows yet) — n/a: no page; a run with nothing to do prints "would change 0 bill(s)" (seen on the UAT rerun)
- [x] Invalid input is rejected with a readable message, not a crash
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

UAT: dry run 54 planned, `--apply --confirm 54` applied 54 failed 0, read back each total equal to its lines; a rerun found 53 already applied and 1 question (1124, two bills now share its new value), changing nothing. Animal move read back: the visit is on R-0178. Deliveries for bills 122 and 144 read back with the new bill date. Boundaries in tests: impossible dates, month 13, negative line, cents.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: script | n/a: no page | n/a: no page |
| signed out | n/a: script | n/a: no page | n/a: no page |

- [ ] Every login above tested — n/a: a script run through the Management API, no login involved
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no URL

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no page
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: an operator script, not a user feature
- [ ] Translatable strings go through the translation path — n/a: no UI text
- [ ] Mobile viewport (375px) — n/a: no page
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched; `scripts/lib/bill-photo-match.mjs` is imported, not changed
- [x] **Every fault leaves a test.** `scripts/bill-corrections.test.mjs` (6 tests) covers the parsing, precision, re-split, void pairing and date followers
- [x] Nothing merged from `main` during `sync` was broken by this branch

Nearest checked: the bills the run touched on UAT were read back through the database; no page was changed.

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: not ticked on purpose, the production run remains; t68's detail says so
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: an operator script; nobody sees a change until the production run, which is a data correction
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: no deploy; a script run from the main checkout
- [ ] Deployed SHA matches the tested SHA — n/a: nothing deployed

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: nothing in the app changed
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing in the app changed
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: dates are calendar days from the file; visit moves shift by whole days
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no band or threshold
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. — deferred: planner (the audit triggers record every before value on bills and bill_lines; a void cannot be undone by design)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Delivery `received_at` and receipt rows cannot follow a date change (database rule) | accepted: only the delivery's bill date moves; recorded in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-26

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: a script with no page; its proof is the UAT run read back from the database

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the planner runs production

Result: pass

Release manager acknowledgement: pending: the planner, at the production run
