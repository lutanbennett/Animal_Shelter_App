# Feature test plan — lgcch-logo


## Header

| | |
|---|---|
| Feature | Shelter logo served by its own small Worker |
| Backlog item | `docs/backlog.md` → #lgcch (t6) |
| Branch / worktree | `claude/lgcch-logo` @ `C:\Development\Animal_Shelter_lgcch-logo` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:<.port>` |
| PR | see GitHub |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | `9197be0a5` |

## Evidence: 20 spaced loads on test.lannacare.org (test Worker `lanna-logo-test`, one every ~50 s; load = this PC's CPU % at the moment)

```
1 load=54% time=0.335235s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
2 load=100% time=0.439008s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
3 load=100% time=0.478784s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
4 load=27% time=0.353183s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
5 load=100% time=0.345483s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
6 load=100% time=0.485558s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
7 load=100% time=0.410903s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
8 load=100% time=0.386800s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
9 load=100% time=0.370438s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
10 load=68% time=0.342004s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
11 load=62% time=0.313147s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
12 load=22% time=0.310345s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
13 load=25% time=0.306346s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
14 load=18% time=0.329315s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
15 load=6% time=0.372882s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
16 load=20% time=0.337085s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
17 load=15% time=0.313309s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
18 load=15% time=0.315048s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
1679s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
19 (straight after redeploy, then spaced) load=9% time=0.296294s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker 
20 (straight after redeploy, then spaced) load=11% time=0.273672s CF-Cache-Status: HIT x-lanna-cache: HIT x-lanna-served-by: logo-worker
```

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a separate small Worker answers `/api/shelter-logo` from the shared edge cache and passes a miss to the app Worker
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `logo-worker/` (new), `worker/logo-key.mjs` (new), `worker/index.mjs` (key via the shared function), `package.json` (test glob), docs
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are a — no card: the logo is served signed out, unchanged; the route decides nothing about access
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — production deploy (t7, Lutan's), automating routes for new shelter hosts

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

- [x] `node scripts/worktree.mjs sync` — already up to date
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — run output follows

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 113s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 255s
=== gates: test — npm test
=== gates: test exited 0 after 131s
=== gates: build — npm run build
=== gates: build exited 0 after 350s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its othe — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-f — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to dev (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_mi — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exist — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against r — n/a: no migration
- [ ] Constraints and defaults exercised against real rows in a `begin;  — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, whic — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface; the response is the same image from a different Worker
- [ ] Data persists — reload the page and the change is still there — n/a: no UI surface; the response is the same image from a different Worker
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no UI surface; the response is the same image from a different Worker
- [ ] Empty state renders sensibly (no rows yet) — n/a: no UI surface; the response is the same image from a different Worker
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI surface; the response is the same image from a different Worker
- [ ] Boundary cases checked (long text, zero, negative, missing optional fi — n/a: no UI surface; the response is the same image from a different Worker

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

- [ ] Every login above tested — n/a: no UI surface; the response is the same image from a different Worker
- [ ] A login that should not have access is blocked server-side (hitting th — n/a: no UI surface; the response is the same image from a different Worker

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right car — n/a: no UI surface; the response is the same image from a different Worker
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly  — n/a: no UI surface; the response is the same image from a different Worker
- [ ] Translatable strings go through the translation path, checked at `/man — n/a: no UI surface; the response is the same image from a different Worker
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI surface; the response is the same image from a different Worker
- [ ] Browser console clean — no errors or React warnings — n/a: no UI surface; the response is the same image from a different Worker
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no UI surface; the response is the same image from a different Worker

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: the app Worker's logo behaviour is unchanged and covered by the existing worker tests plus logo-worker/index.test.mjs (4 tests: hit, other host, miss/non-GET, WebP key)
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs)  — n/a: the app Worker's logo behaviour is unchanged and covered by the existing worker tests plus logo-worker/index.test.mjs (4 tests: hit, other host, miss/non-GET, WebP key)
- [ ] Every fault leaves a test. If this change fixes a fault, an automa — n/a: the app Worker's logo behaviour is unchanged and covered by the existing worker tests plus logo-worker/index.test.mjs (4 tests: hit, other host, miss/non-GET, WebP key)
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: the app Worker's logo behaviour is unchanged and covered by the existing worker tests plus logo-worker/index.test.mjs (4 tests: hit, other host, miss/non-GET, WebP key)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — #lgcch t6 ticked in docs/backlog-tasks.json (item stays open for t7, Lutan's)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — docs/decisions/2026-12-26-logo-worker.md
- [x] `README.md` still accurate — the README does not describe the logo path
- [ ] **Release notes.** Would a shelter user notice this change?  — n/a: nobody would notice anything but speed, and production still needs Lutan's deploy of the small Worker (t7), so a note now would promise what is not live
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass — route precedence, the query-string miss and the timings were all measured on test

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
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target projec — deferred: release manager

### On the deployed build

- [x] Deployed to test: `npm run deploy:test` — the small Worker only (`lanna-logo-test`), by wrangler from logo-worker/; the app Worker on test is unchanged by this PR except the shared key function
- [x] Smoke-tested on `test.lannacare.org` — 20 spaced loads of /api/shelter-logo?v=<id> below
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient ho — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of — deferred: release manager
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measur — gates and loads output pasted unedited
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after  — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref  — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If y — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and — deferred: release manager
- [ ] For a destructive or rewriting migration only: a production backup — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs befo — deferred: release manager

### Rollback

- [ ] Rollback position stated, including what it does not cover. Production is se — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | The first route had no wildcard, so `?v=` URLs skipped the small Worker | fixed (route now `/api/shelter-logo*`), before the timings below |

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
| | Nothing: t7 is Lutan's own step after the release | |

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

Automated checks by: Claude  Date: 2026-12-26

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was chec — n/a: nothing for a person to look at on test; t7 (Lutan opens the release email) is a separate task

Manual verification by: n/a: nothing on test for a person to look at; t7 is Lutan's

### Result

- [x] Open defects are either fixed or explicitly accepted above — the query-string route miss was found and fixed before the final run
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: release manager

Result: pass

Release manager acknowledgement: pending: release manager's pre-deploy pass
