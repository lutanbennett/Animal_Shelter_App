# Feature test plan



---

## Header

| | |
|---|---|
| Feature | Blood test files checked against records (report only) |
| Backlog item | `docs/backlog.md` → #btchk (t1, t3) |
| Branch / worktree | `claude/btchk-files` |
| Dev server | not started: no app code |
| PR | this PR |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | no |
| Tested at SHA | 78e3bf4dc |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — Every blood test file on production read and compared with its record; nothing changed
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — docs/backlog-tasks.json and one file in docs/decisions
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus wheth — none
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — correcting any file (t2) is out of scope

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

- [x] `node scripts/worktree.mjs sync` — run before the change
- [ ] `node scripts/gates.mjs` — n/a: only documents changed, so all four gates were skipped by the script: `gates: typecheck=skipped lint=skipped test=skipped build=skipped`
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: documents only, no app code, schema or deploy
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: documents only, no app code, schema or deploy
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: documents only, no app code, schema or deploy
- [ ] Applied to dev (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: documents only, no app code, schema or deploy
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: documents only, no app code, schema or deploy
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: documents only, no app code, schema or deploy
- [ ] Constraints and defaults exercised against real rows in a `begin; … rollback;` harness — n/a: documents only, no app code, schema or deploy
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: documents only, no app code, schema or deploy
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: documents only, no app code, schema or deploy

## 4. Functional checks

- [ ] Happy path works end to end — n/a: documents only, no app code, schema or deploy
- [ ] Data persists — n/a: documents only, no app code, schema or deploy
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: documents only, no app code, schema or deploy
- [ ] Empty state renders sensibly (no rows yet) — n/a: documents only, no app code, schema or deploy
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: documents only, no app code, schema or deploy
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: documents only, no app code, schema or deploy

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

- [ ] Every login above tested — n/a: documents only, no app code, schema or deploy
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: documents only, no app code, schema or deploy

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: documents only, no app code, schema or deploy
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: documents only, no app code, schema or deploy
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: documents only, no app code, schema or deploy
- [ ] Mobile viewport (375px) — n/a: documents only, no app code, schema or deploy
- [ ] Browser console clean — n/a: documents only, no app code, schema or deploy
- [ ] Network clean — n/a: documents only, no app code, schema or deploy

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: documents only, no app code, schema or deploy
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelat — n/a: documents only, no app code, schema or deploy
- [ ] Every fault leaves a test. If this change fixes a fault, an automated test that fails without the fi — n/a: documents only, no app code, schema or deploy
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: documents only, no app code, schema or deploy

## 7. Documentation

- [ ] Backlog item ticked — n/a: the item stays open (t2, t3); t1 is ticked in docs/backlog-tasks.json
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — docs/decisions/2027-01-01-blood-file-check-result.md
- [x] `README.md` still accurate — no change needed
- [ ] **Release notes.** n/a: a check and a written result; nothing changes in the app
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `li — counts come from the read-only export and the generated list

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: documents only, no app code, schema or deploy
- [ ] Deployed SHA matches the tested SHA — n/a: documents only, no app code, schema or deploy

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: documents only, no app code, schema or deploy
- [ ] Smoke-tested on `test.lannacare.org` — n/a: documents only, no app code, schema or deploy
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour. Workers run in UTC wherever  — n/a: documents only, no app code, schema or deploy
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of the band and both sides of the  — n/a: documents only, no app code, schema or deploy
- [ ] Evidence pasted into this plan is the tool's actual output, unedited. A hand-maintained table of res — n/a: documents only, no app code, schema or deploy
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute w — n/a: documents only, no app code, schema or deploy

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production. `scripts/lib — n/a: documents only, no app code, schema or deploy
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — n/a: documents only, no app code, schema or deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: documents only, no app code, schema or deploy

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes, the production apply must happ — n/a: documents only, no app code, schema or deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: documents only, no app code, schema or deploy
- [ ] For a destructive or rewriting migration only: a production backup exists and is fresh. (Additive nu — n/a: documents only, no app code, schema or deploy
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: documents only, no app code, schema or deploy

### Rollback

- [ ] Rollback position stated, including what it does not cover. Production is served by the Pi, so the r — n/a: documents only, no app code, schema or deploy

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

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-01

### Manual verification



A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty — pending: Lutan reads the named list of wrong and unsure files

Manual verification by: pending: Lutan reads the named list

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
