# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Schema half of #dhlth t8: a counts-only read for the Shelter status page |
| Backlog item | `docs/backlog.md` → #dhlth (task t8, left open until the app PR) |
| Branch / worktree | `claude/dhlth-figures` @ `C:\Development\Animal_Shelter_dhlth-figures` |
| Dev server | not started: no UI in this PR |
| PR | the schema PR for #dhlth t8 |
| Tested by / date | Claude / 2026-12-30 |
| Carries a migration? | yes: `0672_shelter_figures.sql`, `0673_shelter_figures_every_shelter.sql` |
| Tested at SHA | `43af5fe0b` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for. One function, `product_admin_shelter_figures()`, counts only
- [x] Files/areas touched listed (routes, worker/, supabase/migrations/, shared libs). Two migrations, one harness, the registry, one decision file, this plan
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), . None: gated on `is_product_admin()`, a list of people; anon and ordinary logins get nothing
- [x] Anything explicitly out of scope written down, so the release manager is not surprised. The page and release note are the app PR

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

- [x] node scripts/worktree.mjs sync. Already up to date
- [x] node scripts/gates.mjs ends with one line of the shape gates. 

```
=== gates: typecheck exited 0 after 118s
=== gates: lint exited 0 after 341s
=== gates: test exited 0 after 191s
=== gates: build exited 0 after 231s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on main, and no other in-flight branch carries one. 0672 and 0673 above main's 0671 (`check-migration-numbers --base origin/main`)
- [x] node scripts/apply-migrations.mjs --status reviewed before applying. Each apply listed the one pending file
- [x] node scripts/apply-migrations.mjs --dry-run reviewed. Caught a `make_interval(numeric)` error before anything was applied
- [x] Applied to dev (qxkmhwybjggxvsfxsxbd) and recorded in schema_migrations. Both applied to dev
- [x] File is re-runnable (if not exists / or replace / drop … if exists). `create or replace`, grants repeated
- [x] Existing rows still read correctly after the change (checked against real dev data). Read only; changes no row
- [x] Constraints and defaults exercised against real rows in a begin; … rollback; harness. `supabase/harness/shelter_figures.sql`: every dev shelter compared with direct queries and, for animals in care, vaccinations and blood tests, with the app's own views as that shelter's Admin; seeded donation, adoption and death counted; ordinary login no rows; anon refused. `HARNESS OK`
- [x] Down-migration written, or the reason one is not needed is stated. Not needed: an additive function; drop it in a new file
- [x] Production apply plan stated for the release manager (which file, which project, when). `0672` then `0673` to production before the app PR deploys

## 4. Functional checks

- [ ] Happy path works end to end — n/a: schema only; no screen reads the function in this PR
- [ ] Data persists — n/a: read-only function
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: read-only function
- [ ] Empty state renders sensibly (no rows yet) — n/a: shelters with no rows count 0, covered by the harness
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: the function takes no arguments
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — pending: month-boundary seeding is not exercised; the dates use each shelter's own time zone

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
| admin | n/a: no page | no change | harness |
| signed out | the function | refused | harness: refused |

- [ ] Every login above tested — n/a: no page in this PR; the database doors are proved in the harness
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: proved in the harness (no rows, anon refused); no URL in this PR

## 5. Cross-cutting

- [ ] Nav entry correct (src/app/NavLinks.tsx) — n/a: schema only; no screen reads the function in this PR
- [ ] Manual updated (src/lib/manual/en.ts) and the topic reads correctly at /manual — n/a: schema only; no screen reads the function in this PR
- [ ] Translatable strings go through the translation path, checked at /management/translations — n/a: schema only; no screen reads the function in this PR
- [ ] Mobile viewport (375px) — n/a: schema only; no screen reads the function in this PR
- [ ] Browser console clean — n/a: schema only; no screen reads the function in this PR
- [ ] Network clean — n/a: schema only; no screen reads the function in this PR

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: schema only; no screen reads the function in this PR
- [ ] Any shared file touched (NavLinks.tsx, manual/en.ts, shared libs) checked from a second, unrelated page — n/a: none touched
- [x] Every fault leaves a test. The 0672 fault (other shelters counted zero) is caught by `supabase/harness/shelter_figures.sql`
- [ ] Nothing merged from main during sync was broken by this branch — n/a: sync brought nothing

## 7. Documentation

- [ ] Backlog item ticked in docs/backlog.md on this branch (follow-ups go on the backlog branch instead) — n/a: t8 is ticked by the app PR
- [x] Non-obvious design choices added as a new file in docs/decisions/ (<date>-<slug>.md). `docs/decisions/2026-12-30-shelter-status-figures.md`
- [ ] README.md still accurate — n/a: nothing it describes changed
- [ ] Release notes — n/a: no screen changes until the app PR
- [x] Commit messages say why, not just what. Yes
- [x] Claims in commit messages and docs/decisions.md were measured, not reasoned. The fault and the fix were run on dev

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

- [ ] Tested SHA recorded in the header, and it is the tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: release manager
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — deferred: release manager
- [ ] Public pages (/, /adopt, /our-work, /donate) re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] deploy — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes, the production apply must happen before  — deferred: release manager
- [ ] node scripts/apply-migrations.mjs --env production --dry-run run and clean — deferred: release manager
- [ ] For a destructive or rewriting migration only — deferred: release manager
- [ ] Apply plan stated — deferred: release manager

### Rollback

- [ ] Rollback position stated, including what it does not cover — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | 0672 counted 0 animals, vaccinations and blood tests for every shelter but the caller's | fixed in 0673 |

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
| | nothing | |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed. Yes
- [x] Nothing is ticked that was not actually executed. Yes

Automated checks by: Claude  Date: 2026-12-30

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. Empty

Manual verification by: n/a: no screen to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above. None open
- [x] Checklist pasted into the PR. In the PR
- [ ] Handed to the production release manager — pending: release time

Result: pass

Release manager acknowledgement: pending: release time
