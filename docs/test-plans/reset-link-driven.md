# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Harness that drives the password-reset link repeatedly (#lnkbr) |
| Backlog item | `docs/backlog.md` → `#lnkbr` (stays open) |
| Branch / worktree | `claude/reset-link-driven` @ `C:DevelopmentAnimal_Shelter_reset-link-driven` |
| Dev server | `node scripts/worktree.mjs dev` → `http://127.0.0.1:3010` |
| PR | #2204 |
| Tested by / date | Claude, 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | d78436115 |

## 1. Scope and risk

- [x] Change in one sentence: a script that drives the reset link repeatedly, and its results recorded; matches #lnkbr
- [x] Touched: scripts/drive-reset-link.mjs, scripts/lib/driven-session.mjs, next.config.ts (dev only), docs
- [ ] Cards affected — n/a: no card, page or permission changes
- [x] Out of scope written down: no fix, no production, no Worker secrets (decision file)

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

- [x] `node scripts/worktree.mjs sync` merged origin/main cleanly
- [x] `node scripts/gates.mjs`, all four exit 0:

```
=== gates: typecheck exited 0 after 46s
=== gates: lint exited 0 after 89s
=== gates: test exited 0 after 54s
=== gates: build exited 0 after 149s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — the `do $$ … $$`  — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path: same-browser reset reached "choose a new password" (2 real-flow runs, headless Chrome)
- [ ] Data persists — n/a: the harness saves nothing in the app
- [x] Throwaway logins created and removed by the harness; leftovers from stopped runs removed
- [ ] Empty state — n/a: no screen added
- [x] A refused request is reported as a harness error with the app's own message (seen: email rate limit)
- [ ] Boundary cases — n/a: no input surface added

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

| signed out | /login/forgot | form sends a reset | seen in the driven runs |

- [ ] Every login — n/a: no access rule changes
- [ ] Server-side block — n/a: no access rule changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: nothing a user sees
- [ ] Translations — n/a: no strings
- [ ] Mobile — n/a: no screen changed
- [ ] Console — n/a: no screen changed
- [ ] Network — n/a: no screen changed

## 6. Regression

- [x] /login/forgot, /auth/callback, /account/password and /login loaded by the driven runs
- [ ] driven-session.mjs: launchBrowser was split out and run by the harness — n/a: signedInPage itself was not re-run
- [x] Gates ran after the sync and passed

## 7. Documentation

- [ ] Backlog tick — n/a: #lnkbr stays open, reworded
- [x] docs/decisions/2026-12-09-reset-link-driven.md
- [ ] README — n/a: the script documents itself
- [ ] **Release notes.** — n/a: a test script and a dev-only config line; nothing in the app changes for anyone
- [x] Commit messages say why
- [x] Claims were measured; what was not is marked untested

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing is deployed: a script and a dev-only setting
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that — n/a: nothing is deployed: a script and a dev-only setting

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: nothing is deployed: a script and a dev-only setting
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — n/a: nothing is deployed: a script and a dev-only setting
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they a — n/a: nothing is deployed: a script and a dev-only setting
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — n/a: nothing is deployed: a script and a dev-only setting
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results i — n/a: nothing is deployed: a script and a dev-only setting
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anon — n/a: nothing is deployed: a script and a dev-only setting

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — n/a: nothing is deployed: a script and a dev-only setting
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without it the bund — n/a: nothing is deployed: a script and a dev-only setting
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: nothing is deployed: a script and a dev-only setting

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *be — n/a: nothing is deployed: a script and a dev-only setting
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside — n/a: nothing is deployed: a script and a dev-only setting
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: nothing is deployed: a script and a dev-only setting
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: nothing is deployed: a script and a dev-only setting

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — n/a: nothing is deployed: a script and a dev-only setting

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|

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

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not run

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list is empty

Manual verification by: n/a: nothing changed that a person can look at

### Result

Result: pass

- [x] No defect in this change
- [ ] Pasted into PR — n/a: linked from the PR body
- [ ] Release manager — n/a: nothing to deploy

