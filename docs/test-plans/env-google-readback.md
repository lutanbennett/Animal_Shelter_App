# Feature test plan — env-google-readback


---

## Header

| | |
|---|---|
| Feature | Read-only check `env-google-holder` in check-production.mjs naming the shelter that holds uses_environment_google |
| Backlog item | `docs/backlog.md` → #uegrb (ticked) |
| Branch / worktree | `claude/env-google-readback` @ `C:DevelopmentAnimal_Shelter_env-google-readback` |
| Dev server | none needed; script run against the dev database |
| PR | pending |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `4ffbde53b` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `scripts/lib/readonly-checks.mjs` (new check `env-google-holder`), `docs/release-procedure.md` (one section), `docs/decisions/2026-12-02-env-google-holder-readback.md`, `docs/backlog.md` (#uegrb), this plan. Not `check-test-plan.mjs` (sibling stream)
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them tod — n/a: operator script; no card, page or login behaviour changes
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — running it on production; #rbdoc (saw it, left it alone); #cfdpi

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
- [x] `node scripts/gates.mjs` ran in the foreground (first run, output cut by a pipe, passed 0/0/0/0; re-run with full output below), all four exit 0, pasted exactly as printed:

```
=== gates: typecheck exited 0 after 99s
=== gates: lint exited 0 after 907s
=== gates: test exited 0 after 152s
=== gates: build exited 0 after 146s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its other checks). **This on — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-f — n/a: no migration; 0467 is already applied everywhere
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration; 0467 is already applied everywhere
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration; 0467 is already applied everywhere
- [ ] Applied to dev (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrat — n/a: no migration; 0467 is already applied everywhere
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exist — n/a: no migration; 0467 is already applied everywhere
- [ ] Existing rows still read correctly after the change (checked against r — n/a: no migration; 0467 is already applied everywhere
- [ ] Constraints and defaults exercised against real rows in a `begin; … ro — n/a: no migration; 0467 is already applied everywhere
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration; 0467 is already applied everywhere
- [ ] Production apply plan stated for the release manager (which file, whic — n/a: no migration; 0467 is already applied everywhere

## 4. Functional checks

- [x] Happy path works end to end — one holder reads `lanna` on dev
- [ ] Data persists — n/a: read-only check; dev flag was cleared, read as none, set back, read as one holder
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: read-only operator script, no UI or input
- [ ] Empty state renders sensibly (no rows yet) — n/a: read-only operator script, no UI or input
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: read-only operator script, no UI or input
- [ ] Boundary cases checked (long text, zero, negative, missing optional fi — n/a: read-only operator script, no UI or input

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

- [ ] Every login above tested — n/a: read-only operator script, no UI or input
- [ ] A login that should not have access is blocked server-side (hitting th — n/a: read-only operator script, no UI or input

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no UI surface
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly  — n/a: no UI surface
- [ ] Translatable strings go through the translation path, checked at `/man — n/a: no UI surface
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change — n/a: no page touched; `check-production.mjs` list and `translations-unlisted` still load
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs)  — n/a: no UI surface
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates green after sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch (#uegrb, noting production not yet read)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (2026-12-02-env-google-holder-readback.md)
- [x] `README.md` still accurate
- [x] `README.md` still accurate
- [x] Commit messages say why, not just what
- [x] Claims were measured: the none state and one-holder state were read from dev; the two-holder state is NOT reached (index refused it, 23505)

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at depl — pending: release manager
- [ ] Deployed SHA matches the tested SHA — pending: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — pending: release manager
- [ ] Smoke-tested on `test.lannacare.org` — pending: release manager
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour — pending: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of t — pending: release manager
- [ ] Evidence pasted into this plan is the tool's actual output, unedited.  — pending: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after  — pending: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref ma — pending: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in — pending: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — pending: release manager

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes,  — pending: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and — pending: release manager
- [ ] For a destructive or rewriting migration only: a production backup exi — pending: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs befo — pending: release manager

### Rollback

- [ ] Rollback position stated, including what it does not cover. Production — pending: release manager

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

- [ ] Everything in this checklist that could be verified without human eyes — pending: release manager
- [ ] Nothing is ticked that was not actually executed — pending: release manager

Automated checks by: Claude  Date: 2026-12-02

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a p — pending: release manager

Manual verification by: pending: production run of env-google-holder by the planner or Lutan

### Result

- [ ] Open defects are either fixed or explicitly accepted above — pending: release manager
- [ ] Checklist pasted into the PR — pending: release manager
- [ ] Handed to the production release manager — pending: release manager

Result: pass

Release manager acknowledgement: pending: release manager
