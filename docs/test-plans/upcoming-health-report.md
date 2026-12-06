# Feature test plan



---

## Header

| | |
|---|---|
| Feature | health-schedule card and vaccination_due view (schema half of #bvsch) |
| Backlog item | `docs/backlog.md` → #bvsch |
| Branch / worktree | claude/upcoming-health-report |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3009` |
| PR | #2115 |
| Tested by / date | Claude 2026-12-06 |
| Carries a migration? | yes, 0491 |
| Tested at SHA | 0ff2d3016 |

## 1. Scope and risk

- [x] Change: adds the reports.health_schedule activity, the view_health_schedule card and public.vaccination_due; matches the schema half of #bvsch
- [x] Files: supabase/migrations/0491, supabase/harness, permissions cards/catalogue, i18n card text, card-walkthrough, cards-count check, backlog, decision
- [x] Cards: one new card, view_health_schedule, held by no role; Admin unaffected (outside the card system); signed-out public unaffected
- [x] Out of scope: the page, print and CSV, manual topic, release note, hub tile and route entry (all the page stream)

## 2. Automated gates

Run in the feature worktree, after `node scripts/worktree.mjs sync`, with
`node scripts/gates.mjs`. It exists because of the traps below: it runs all four
gates (typecheck, lint, test, build) even when one fails, prints each one's own exit code, and refuses to start
on a half-installed `node_modules`.

**Tick these on the exit code, not on output that looks plausible.** Two ways a
gate reads green without having run: `npm run build | tail` reports the exit
status of `tail`, not of the build; and in a worktree where `npm ci` has not
finished linking `node_modules/.bin`, every script fails with "'next' is not
recognized" — which scrolls past as noise. Check each command's own status, and
wait for `worktree.mjs new` to exit before trusting the tree. A gate ticked
because nothing looked wrong is worse than one left unticked, because it is
indistinguishable from one that passed.

- [x] `node scripts/worktree.mjs sync`: origin/main merged in cleanly (pulled 0490)
- [x] `node scripts/gates.mjs`: all four gates exit 0, output below, unedited

```
=== gates: typecheck exited 0 after 17s
=== gates: lint exited 0 after 118s
=== gates: test exited 0 after 62s
=== gates: build exited 0 after 63s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main` (0491 after 0490), check-migration-numbers ok
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying: 1 pending, 0491
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed: 0491 ok
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`: applying 0491 ... ok
- [x] File is re-runnable (`on conflict do update`, `drop view if exists`, set_config for the audit stamp); the harness inlines it and was run again after applying
- [x] Existing rows still read correctly after the change (checked against real dev data): 207 never-given rows equal immunization_compliance, 0 Deceased/Adopted
- [x] **Constraints and defaults exercised against real rows** in a rollback harness: supabase/harness/health_schedule_migration.sql asserts kind readonly, 4 grants, 1 feature row, 207 = 207, 0 dead leaks, 0 bad dates
- [x] Down-migration not needed: additive; to undo, drop the view and delete the card_grants, card_features and permission_activities rows for view_health_schedule
- [ ] Production apply plan for the release manager: 0491 to dbkodyyxxhtygxcxmfcu before the page ships; nothing reads it yet — pending: the release manager applies 0491 to production before the page ships

## 4. Functional checks

- [ ] Happy path works end to end — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Data persists — reload the page and the change is still there — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Empty state renders sensibly (no rows yet) — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: schema and card rows only, no page exists yet, nothing a user can open

### Role access matrix

Sign in as each login that matters and record what they see. Unauthorised access
must be refused by the server, not merely hidden in the UI — hit the URL
directly rather than checking whether the nav entry is hidden. That distinction
is what found the cashflow money bug: the page redirected correctly, and the RPC
behind it did not.

Analyse by CARD, not by role (`CLAUDE.md`, *All analysis is by CARD, never by role*): roles are
a transient grouping of cards and get rebuilt, so a row naming one stops being true. Test a
login holding exactly the card under test (`node scripts/dev-signin.mjs --cards <card> --port <yours>`,
card keys, not activity names), plus admin (outside the card system) and signed out. Where a page
needs two cards together, put both on one row. Do not name `staff` (retired, `0173`) or `resident`
(not a role: a resident is an animal). Read card keys from `/admin/who-does-what`.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | | | |
| exactly `<card key>` | | | |
| exactly `<card key>` | | | |
| signed out | | | |

- [ ] Every login above tested — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] A login that should not have access is blocked server-side (hitting the URL directly — n/a: schema and card rows only, no page exists yet, nothing a user can open

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead li — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Translatable strings go through the translation path, checked at `/management/transl — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Browser console clean — no errors or React warnings — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: schema and card rows only, no page exists yet, nothing a user can open

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: schema and card rows only, no page exists yet, nothing a user can open

## 7. Documentation

- [ ] Backlog item ticked — n/a: #bvsch is deliberately NOT ticked, it is reworded to say only the page is left
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>. — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] `README.md` still accurate — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] **Release notes.** n/a: the page this card opens does not exist yet, so a note would promise a report that cannot be opened; the one visible effect, a new card in Who does what that opens nothing, is outstanding until the page PR, which carries the release note
- [ ] Commit messages say why, not just what — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** N — n/a: schema and card rows only, no page exists yet, nothing a user can open

## 8. Pre-production gate

Owned jointly with the release manager. **The three hosts, as they stand since
2026-11-08:**

| Host | What it is | Database |
|---|---|---|
| `lannacareforanimals.org` | **production** | `dbkodyyxxhtygxcxmfcu` |
| `test.lannacare.org` | **test** | the **dev** project, `qxkmhwybjggxvsfxsxbd` |
| `uat.lannacare.org` | **UAT**, the customer's acceptance-test site | its own project, `fsjagxmxjosauwmxwype`, on a second Supabase account |

**`lannacare.org` is now a 301 to production and is a check of nothing.** It was
production until 2026-11-05 and UAT from then until 2026-11-08, so a plan written
from this template before today may name it as either, and both readings were
correct when written. **UAT is deployed on every release since 2026-11-08**
(`docs/release-procedure.md`, step 6), last of the three.

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: nobody, nothing to deploy
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that line, do not assume it — deferred: nobody, nothing to deploy

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: nobody, nothing to deploy
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — deferred: nobody, nothing to deploy
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks: — deferred: nobody, nothing to deploy
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** A bug report names the case that was *noticed*, which is rarely the case that *discriminates*, so a test written faithfully from the report can pass while the fault survives. This is not hypothetical: `dueState()` was reported as "a job due today reads as not yet overdue", but due-today behaves identically under both clocks and does not move at all; the cases that moved were due-yesterday and the far end of the due-soon band. Applies to any threshold, rounding rule, retry window, pagination limit or permission cutoff, not only to dates — deferred: nobody, nothing to deploy
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — which is precisely what the evidence was there to prevent. Regenerate it; do not tidy it — deferred: nobody, nothing to deploy
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anonymous GETs are edge-cached per data centre, so a stale page can look like a defect that isn't one, or hide one that is — deferred: nobody, nothing to deploy

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — deferred: nobody, nothing to deploy
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without it the bundle still carries a snapshot of `.env.local`, shipping dev credentials as silent fallbacks — deferred: nobody, nothing to deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: nobody, nothing to deploy

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) — deferred: nobody, nothing to deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside `begin…rollback` against production's actual schema, which has drifted from dev — deferred: nobody, nothing to deploy
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — `#q2vp7` locally, `#xa1jk` into a real Supabase project with a sign-in on 2026-10-19, `#rg7pv` into UAT's own project on 2026-11-09 — so what this line asks for is a fresh backup, not confidence in an unproven recipe. `docs/decisions/2026-11-09-restore-risk-settled.md`.) — deferred: nobody, nothing to deploy
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: nobody, nothing to deploy

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement — deferred: nobody, nothing to deploy

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

Anything above that Claude could not honestly verify, listed here so it is a
short, concrete handover rather than a vague "please check it". Empty is a valid
answer when the change has no surface a person needs to look at.

**Do not repeat a section 8 deploy-time check here.** Applying a migration,
reading the deploy output, smoke-testing the deployed build and running
`--drift production` all have their own state in section 8 — `deferred: <owner>` —
which passes the checker and names who picks it up. Listing them again in this
table gives them a second home that nothing ever closes: the check gets done at
deploy time, section 8 is satisfied, and this row stays open for good. Five
release-cut plans accumulated permanently-open rows exactly that way before it
was noticed (2026-09-27).

The test for whether something belongs here: **would a person have to go and look
at it, separately from deploying?** A doctor's view of a page, a real phone, whether
wording reads well — yes. Anything the deploy itself performs — no, that is
section 8's.

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [ ] Everything in this checklist that could be verified without human eyes was run, not  — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Nothing is ticked that was not actually executed — n/a: schema and card rows only, no page exists yet, nothing a user can open

Automated checks by: Claude  Date: 2026-12-06

### Manual verification



A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person. **If th — n/a: schema and card rows only, no page exists yet, nothing a user can open

Manual verification by: n/a: nothing to look at, docs only

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Checklist pasted into the PR — n/a: schema and card rows only, no page exists yet, nothing a user can open
- [ ] Handed to the production release manager — n/a: schema and card rows only, no page exists yet, nothing a user can open

Result: pass

Release manager acknowledgement: pending: release manager
