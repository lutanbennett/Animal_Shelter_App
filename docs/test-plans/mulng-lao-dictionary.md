# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Lao dictionary, more areas as a machine draft (medical forms, hubs, review, resident list, hub and hospital) |
| Backlog item | `docs/backlog.md` → #mulng t13 (second half: dictionary; text updated with what is left) |
| Branch / worktree | `claude/mulng-lao-dictionary` @ `C:\Development\Animal_Shelter_mulng-lao-dictionary` |
| Dev server | `http://localhost:3005` |
| PR | pending: number assigned when opened |
| Tested by / date | Claude / 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | `35bc7165e` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — About 700 more strings of the Lao machine draft: clinic visits, prescriptions, immunizations, blood tests, procedures, medical emails, hubs, What is waiting, resident list, hub and hospital; the rest still falls back to English
- [x] Files/areas touched listed — dictionaries/lo.ts, lo-areas/ (index, resolve, medical, medical2, residents), lo-dictionary.test.mjs, releases.ts, backlog-tasks.json, one decision file
- [x] Cards affected identified — none: text only; no card, grant or role changed; admin and signed-out unaffected
- [x] Anything explicitly out of scope written down — the migration and shelter setting (mulng-lao-settings), the remaining areas and function strings, a Lao speaker's read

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

- [x] `node scripts/worktree.mjs sync` — origin/main merged: already up to date
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — run on this branch, output below

```
=== gates: typecheck exited 0 after 174s
=== gates: lint exited 0 after 165s
=== gates: test exited 0 after 90s
=== gates: build exited 0 after 212s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in the commit tha — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration; the shelter column and its check already accept lo
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration; the shelter column and its check already accept lo
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration; the shelter column and its check already accept lo
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration; the shelter column and its check already accept lo
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration; the shelter column and its check already accept lo
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration; the shelter column and its check already accept lo
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration; the shelter column and its check already accept lo
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration; the shelter column and its check already accept lo
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration; the shelter column and its check already accept lo

## 4. Functional checks

- [x] Happy path works end to end — driven on dev with the locale=lo cookie: /clinic-visits/new, /immunizations/new, /blood-tests/new and /review read in Lao
- [ ] Data persists — n/a: a language choice, not a record: nothing is stored beyond the existing locale cookie
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: a language choice, not a record: nothing is stored beyond the existing locale cookie
- [ ] Empty state renders sensibly (no rows yet) — n/a: a language choice, not a record: nothing is stored beyond the existing locale cookie
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: a language choice, not a record: nothing is stored beyond the existing locale cookie
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: a language choice, not a record: nothing is stored beyond the existing locale cookie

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

- [ ] Every login above tested — n/a: no access rule changed
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav entry added
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: the manual has no Lao; falls back to English
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: the Translations page offering Lao needs shelters.languages to be settable, not built (t13)
- [ ] Mobile viewport (375px) — n/a: not exercised; desktop width showed no horizontal overflow on four pages
- [ ] Browser console clean — n/a: not exercised: only a text-only switch, no new layout
- [ ] Network clean — n/a: not exercised: only a text-only switch, no new layout

## 6. Regression

- [x] The pages nearest the change still work — the four Lao pages above; build compiles every page
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: shared files touched are types only; gates cover them
- [ ] Every fault leaves a test — n/a: no fault fixed; a new test covers the dictionary
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: no sync merged anything

## 7. Documentation

- [x] Backlog item updated — #mulng t13 text now lists what is done and what is left (not ticked: areas and the Lao read remain)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — 2026-12-25-lao-dictionary-areas.md
- [x] `README.md` still accurate — it does not list languages
- [x] Release notes — a line was added to unreleased in src/lib/releases.ts (more of the app in Lao, machine draft)
- [x] Commit messages say why, not just what — each says why
- [x] Claims in commit messages and decisions were measured — key counts from en.ts, the test, and the driven pages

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
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that line, do not assume it — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks: — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** A bug report names the case that was *noticed*, which is rarely the case that *discriminates*, so a test written faithfully from the report can pass while the fault survives. This is not hypothetical: `dueState()` was reported as "a job due today reads as not yet overdue", but due-today behaves identically under both clocks and does not move at all; the cases that moved were due-yesterday and the far end of the due-soon band. Applies to any threshold, rounding rule, retry window, pagination limit or permission cutoff, not only to dates — deferred: release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — which is precisely what the evidence was there to prevent. Regenerate it; do not tidy it — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anonymous GETs are edge-cached per data centre, so a stale page can look like a defect that isn't one, or hide one that is — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without it the bundle still carries a snapshot of `.env.local`, shipping dev credentials as silent fallbacks — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside `begin…rollback` against production's actual schema, which has drifted from dev — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — `#q2vp7` locally, `#xa1jk` into a real Supabase project with a sign-in on 2026-10-19, `#rg7pv` into UAT's own project on 2026-11-09 — so what this line asks for is a fresh backup, not confidence in an unproven recipe. `docs/decisions/2026-11-09-restore-risk-settled.md`.) — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement — deferred: release manager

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
| 1 | Have a Lao speaker read lo.ts (machine draft, never reviewed) | `src/lib/i18n/dictionaries/lo.ts` |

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

Automated checks by: Claude  Date: 2026-12-25

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever fille — n/a: the Lao has not been read by a Lao speaker, recorded below as pending

Manual verification by: pending: a Lao speaker reading the dictionary

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body summarises it
- [ ] Handed to the production release manager — n/a: handed over through the release PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
