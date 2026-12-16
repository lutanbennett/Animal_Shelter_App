# Feature test plan


---

## Header

| | |
|---|---|
| Feature | `apply-migrations.mjs --rerecord-checksum`, and dev's 0544 re-recorded |
| Backlog item | `docs/backlog.md` → `#vmail` t6 |
| Branch / worktree | `claude/vmail-checksum` @ `C:\Development\Animal_Shelter_vmail-checksum` |
| Dev server | not started: no UI surface |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-16 |
| Carries a migration? | no |
| Tested at SHA | 60949b90d |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for **Done:** a dev-only option that re-records one applied file's checksum.
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) **Done:** `scripts/apply-migrations.mjs`, `scripts/lib/migrations.mjs`, `scripts/migration-checksum.test.mjs`, docs.
- [ ] Cards affected identified — n/a: no card or login behaviour changes
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised **Done:** no migration, no app code; production and UAT are refused.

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
- [x] `node scripts/gates.mjs` ran all four gates and each exited 0; its own closing lines:

```
=== gates: typecheck exited 0 after 126s
=== gates: lint exited 0 after 251s
=== gates: test exited 0 after 97s
=== gates: build exited 0 after 256s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations — n/a: no migration
- [ ] `node scripts/apply-migrations — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end **Done:** run on dev: old `ea65c8ee…`, new `50f55e71…`.
- [x] Data persists — reload the page and the change is still there **Done:** a separate `--status` run afterwards reads every applied file matching.
- [ ] Create / edit / delete all exercised — n/a: command-line tool with no screens, rows or roles
- [ ] Empty state renders sensibly — n/a: command-line tool with no screens, rows or roles
- [x] Invalid input is rejected with a readable message, not a crash **Done:** production/uat refusal and unapplied/missing file covered by `migration-checksum.test.mjs` (4 of 4 pass).
- [ ] Boundary cases checked — n/a: command-line tool with no screens, rows or roles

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

No login matrix: no card or page is affected.

- [ ] Every login above tested — n/a: command-line tool with no screens, rows or roles
- [ ] A login that should not have access is blocked server-side — n/a: command-line tool with no screens, rows or roles

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no UI surface
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no page or shared app file touched; the runner's other modes are unchanged and `--status` was run
- [ ] Any shared file touched — n/a: no page or shared app file touched; the runner's other modes are unchanged and `--status` was run
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: no page or shared app file touched; the runner's other modes are unchanged and `--status` was run

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: script-only change nobody using the app would notice
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing deploys: a script run from a checkout
- [ ] Deployed SHA matches the tested SHA — n/a: nothing deploys: a script run from a checkout

### On the deployed build

- [ ] Deployed to test — n/a: nothing deploys: a script run from a checkout
- [ ] Smoke-tested on `test — n/a: nothing deploys: a script run from a checkout
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing deploys: a script run from a checkout
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** — n/a: nothing deploys: a script run from a checkout
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — n/a: nothing deploys: a script run from a checkout
- [ ] Public pages — n/a: nothing deploys: a script run from a checkout

### Deploy safety

- [ ] `deploy — n/a: nothing deploys: a script run from a checkout
- [ ] `strip-baked-env — n/a: nothing deploys: a script run from a checkout
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: nothing deploys: a script run from a checkout

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: nothing deploys: a script run from a checkout
- [ ] `node scripts/apply-migrations — n/a: nothing deploys: a script run from a checkout
- [ ] For a **destructive or rewriting** migration only — n/a: nothing deploys: a script run from a checkout
- [ ] Apply plan stated — n/a: nothing deploys: a script run from a checkout

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — n/a: nothing deploys: a script run from a checkout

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

Automated checks by: Claude  Date: 2026-12-16

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: n/a: nothing on a screen for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: opened after this commit
- [ ] Handed to the production release manager — n/a: opened after this commit

Result: pass

Release manager acknowledgement: pending: the release that carries it
