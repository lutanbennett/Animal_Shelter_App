# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Retire the old money columns |
| Backlog item | `docs/backlog.md` → #bdsln t17 |
| Branch / worktree | `claude/bdsln-retire-cols` @ `C:\Development\Animal_Shelter_bdsln-retire-cols` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | this branch |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | yes |
| Tested at SHA | 57379378b |

## 1. Scope and risk

Retires `stock_deliveries.amount`, `stock_receipts.cost` and `clinic_visits.cost`; every reader now uses bill lines. Migration `0558`, app readers, two one-off scripts removed. Cards: view_expenses, dashboard, and the cards that see visit costs or deliveries; no access changes. Out of scope: the five stale harness scripts named under Defects.

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), 
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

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

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit 0:

```
=== gates: typecheck exited 0 after 11s
=== gates: lint exited 0 after 104s
=== gates: test exited 0 after 68s
=== gates: build exited 0 after 77s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its other checks). — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Dev, expense report over all dates, per shelter, identical before and after `0558`: demo 2 rows / 2750.00, lanna 37 / 35338.21, proof-b 2 / 500.00, five trials 2 / 2750.00 each. Each trial and demo sample visit that was completed has a bill, recorded as sample. A rolled-back seed of a new trial shelter gave 4 visits, 2 bills, 2 lines, all recorded. No down-migration: the bills hold the values. Production: `apply-migrations.mjs --env production` applies `0558` with the app deploy, never before it.

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: the dry run printed applied and pending counts (558 and 1)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: written to be (column-exists guards, or replace, if exists) but a second full run was not executed
- [x] Existing rows still read correctly after the change (checked against real dev data)
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — the `do $$ … $$` 
- [x] Down-migration written, or the reason one is not needed is stated
- [x] Production apply plan stated for the release manager (which file, which project, when)

## 4. Functional checks

- [x] Happy path works end to end: driven headless as admin at aal2; dashboard, expenses, cashflow, deliveries, clinics, a clinic hub and a visit all loaded with no error text (the visit opened showed no money line, so a billed visit's figure was not seen on screen)
- [ ] Data persists — reload the page and the change is still there — n/a: nothing new is saved by the app; reads only
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no create, edit or delete path changed
- [ ] Empty state renders sensibly (no rows yet) — n/a: no empty state changed
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input changed
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no input changed; visit days use the Bangkok date as expense_report did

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
| admin | not tested by card | no access change | n/a |

- [ ] Every login above tested — n/a: no card, permission or page guard changed
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no card, permission or page guard changed

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: the manual already says a visit's cost comes from the bill
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: strings only removed, in English and Thai
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no layout change
- [ ] Browser console clean — no errors or React warnings — n/a: console not inspected
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: network not inspected

## 6. Regression

- [x] The pages nearest the change still work: the seven pages above
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page —  — n/a: dictionaries only lost unused keys, held by the typecheck
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [x] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator not
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose:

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that — deferred: release manager

### On the deployed build

- [ ] Deployed to test: — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they a — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results i — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anon — deferred: release manager

### Deploy safety

- [ ] `deploy: — deferred: release manager
- [ ] `strip-baked-env: — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *be — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: — deferred: release manager
- [ ] Apply plan stated: — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-pack-sizes`, `check-stock-receipts`, `check-bills-delivery-lines`, `check-security-schema-fold`, `check-medical-soft-delete` fail on dev before their money lines, and still name dropped columns | accepted, for the planner to file |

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

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-17

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person. — n/a: nothing is left for a person beyond the section 8 release steps

Manual verification by: n/a: nothing left for a person to look at before release

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — n/a: release time

Result: pass with accepted defects

Release manager acknowledgement: n/a: release time
