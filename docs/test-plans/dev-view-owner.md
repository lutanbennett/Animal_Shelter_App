# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Re-own dev's public_site_content view; tenancy gate judges replaced views |
| Backlog item | `docs/backlog.md` → #vwown |
| Branch / worktree | `claude/dev-view-owner` @ `C:\Development\Animal_Shelter_dev-view-owner` |
| Dev server | not needed (no UI) |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | yes, 0504 |
| Tested at SHA | a2dadf496 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — dev's view is owned by rls_definer again, and CI fails a replaced view that does not restate its owner
- [x] Files/areas touched listed — `supabase/migrations/0504_*`, `scripts/check-tenancy-migrations.mjs`, `scripts/lib/tenancy-migration-lint.mjs`, its test, docs
- [ ] Cards affected identified — n/a: no card's behaviour changes; a database owner and a CI check
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — production and UAT untouched; the view's body unchanged; view-owners.mjs not changed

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

- [x] `node scripts/worktree.mjs sync`
- [x] `node scripts/gates.mjs` ends with every gate at `0`

```
=== gates: typecheck exited 0 after 134s
=== gates: lint exited 0 after 169s
=== gates: test exited 0 after 125s
=== gates: build exited 0 after 339s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — check-migration-numbers exit 0
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — dev 504 applied, 0 pending before
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev**
- [x] File is re-runnable — alter owner is a no-op when already right
- [x] Existing rows still read correctly after the change — check-public-views on dev: 667 assertions, all ok
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no constraint or default; the owner was read back before (postgres) and after (rls_definer)
- [x] Down-migration written, or the reason one is not needed is stated — one statement, in the file header
- [x] Production apply plan stated for the release manager — 0504, with the planner's next production pass; no code depends on it

## 4. Functional checks

- [x] Happy path works end to end — strict tenancy lint on dev: 0 flagged, exit 0
- [x] Data persists — owner re-read after apply
- [ ] Create / edit / delete all exercised — n/a: nothing creates or edits rows
- [ ] Empty state renders sensibly — n/a: no UI surface
- [x] Invalid input is rejected with a readable message, not a crash — a replaced view with no owner fails the check (exit 1), with it passes (exit 0)
- [x] Boundary cases checked — drop+create, DO block, ALLOWED, files below 0504, materialized view: fixtures; old --base gives the same findings as main's code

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

No login matters here: no page or access rule changed.

- [ ] Every login above tested — n/a: no access rule or page changed
- [ ] A login that should not have access is blocked server-side — n/a: no access rule or page changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — public site's view reads, via check-public-views on dev
- [ ] Any shared file touched — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — only backlog files arrived; gates run after

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [x] `README.md` still accurate — it does not describe this rule
- [ ] **Release notes.** — n/a: a view's owner on the dev database and a CI check; no user, Admin or product administrator sees anything
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose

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
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy — deferred: release manager
- [ ] `strip-baked-env — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only — deferred: release manager
- [ ] Apply plan stated — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `view-owners.mjs` models security_invoker as surviving a replace; it does not | deferred to backlog (for the planner to file) |

## Left for manual verification

Nothing: there is no surface a person needs to look at.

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

Automated checks by: Claude  Date: 2026-12-08

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: n/a: nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: not yet — the PR does not exist at this commit
- [ ] Handed to the production release manager — n/a: not yet — the PR does not exist at this commit

Result: pass

Release manager acknowledgement: pending: release time
