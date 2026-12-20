# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Slip review sheet: one answer per payee |
| Backlog item | `docs/backlog.md` → `#slgap` (t8, t10, t2) |
| Branch / worktree | `claude/slip-sheet-by-payee` @ `C:\Development\Animal_Shelter_slip-sheet-by-payee` |
| Dev server | n/a: a script and a private spreadsheet, no page |
| PR | opened after this commit |
| Tested by / date | Claude / 2026-12-20 |
| Carries a migration? | no |
| Tested at SHA | a16151a45 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — Change: a Payees sheet and formulas in the private review workbook so one answer fills a payee's slips; matches the item's tasks
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — scripts/match-slips.mjs, scripts/lib/slip-review.mjs and its test, docs/backlog-tasks.json, a decision file; no src/, worker/ or migration
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and … — n/a: no card, page or permission touched; a private file built by a script, admin and the public are unaffected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — out of scope: loading supplier pairs anywhere, creating bills; written in the decision file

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

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four exit codes, all 0, pasted from this run:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 94s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 195s
=== gates: test — npm test
=== gates: test exited 0 after 157s
=== gates: build — npm run build
=== gates: build exited 0 after 320s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in the commit that creates the PR**, … — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — the `do $$ … $$` block CLAUDE.md … — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — a payee answer filled 161 slips by formula result, a hand answer won, on a copy of the real file
- [x] Data persists — reload the page and the change is still there — answers re-read after a second script run, all kept (old and new layout)
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no page, route or card; a script that writes a private spreadsheet
- [ ] Empty state renders sensibly (no rows yet) — n/a: no page, route or card; a script that writes a private spreadsheet
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no page, route or card; a script that writes a private spreadsheet
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — unreadable note, no payee, banner text, Thai names, wildcard characters in names (payee number lookup) covered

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
| none | n/a: no page or card | n/a | n/a |

- [ ] Every login above tested — n/a: no page, route or card; a script that writes a private spreadsheet
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no page, route or card; a script that writes a private spreadsheet

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no page, route or card; a script that writes a private spreadsheet
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no page, route or card; a script that writes a private spreadsheet
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no page, route or card; a script that writes a private spreadsheet
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no page, route or card; a script that writes a private spreadsheet
- [ ] Browser console clean — no errors or React warnings — n/a: no page, route or card; a script that writes a private spreadsheet
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no page, route or card; a script that writes a private spreadsheet

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: no page changed; the other sheets of the workbook were read back and still hold their rows
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, … — n/a: no shared app file touched
- [x] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails without the fix is in this PR (a unit test … — no fault fixed; new behaviour tested in scripts/lib/slip-review.test.mjs
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates run after the sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — #slgap t10 ticked, t8 and t2 rewritten in docs/backlog-tasks.json (the item stays open)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — docs/decisions/2026-12-20-slip-sheet-by-payee.md
- [x] `README.md` still accurate — nothing in the README describes this script
- [ ] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator notice something appear, … — n/a: a private spreadsheet built by a script, no shelter user or Admin sees any change in the app
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` … — counts quoted are the script's own output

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager, nothing to deploy for a private script
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that line, do not assume it — deferred: release manager, nothing to deploy for a private script

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager, nothing to deploy for a private script
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — deferred: release manager, nothing to deploy for a private script
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything … — deferred: release manager, nothing to deploy for a private script
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case … — deferred: release manager, nothing to deploy for a private script
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a … — deferred: release manager, nothing to deploy for a private script
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anonymous GETs are … — deferred: release manager, nothing to deploy for a private script

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over … — deferred: release manager, nothing to deploy for a private script
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without it the bundle still carries a … — deferred: release manager, nothing to deploy for a private script
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager, nothing to deploy for a private script

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside `begin…rollback` … — deferred: release manager, nothing to deploy for a private script
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need … — deferred: release manager, nothing to deploy for a private script
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager, nothing to deploy for a private script

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is … — deferred: release manager, nothing to deploy for a private script

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | note | Not opened in Excel itself or on a phone; formulas carry stored values and recalculate on open | accepted, listed below |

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
| 1 | Open the new workbook in Excel (and on a phone if used), pick an answer on one payee and see its slips fill | Desktop file |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan opens the file and picks one payee answer

Manual verification by: pending: Lutan opens the new file once and picks a payee answer

### Result

- [x] Open defects are either fixed or explicitly accepted above — none
- [ ] Checklist pasted into the PR — n/a: not yet — pasted into the PR body when it is opened
- [ ] Handed to the production release manager — n/a: no production surface; a private file

Result: pass

Release manager acknowledgement: n/a: no release surface
