# Feature test plan



---

## Header

| | |
|---|---|
| Feature | Scripts to tidy the shelter's Drive and correct Buddhist-era dates (#drtre t8, t9) |
| Backlog item | `docs/backlog.md` → #drtre |
| Branch / worktree | `claude/drtre-tidy` @ `C:\Development\Animal_Shelter_drtre-tidy` |
| Dev server | n/a: scripts only |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | c6d9a6daf |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

One sentence: two operator scripts (dry run by default) that move the leftover platform files in a shelter's Drive to the bin and turn Buddhist-era dates on named residents into Gregorian ones.
Touched: `scripts/`, `docs/`. Cards: none; admin and the public unaffected. Out of scope: upload naming, moving or renaming folders, stopping a Buddhist-era year being typed.

Run on dev: the date fix, dry run then apply then dry run again, on a disposable resident (R-9908, removed afterwards): 3 values corrected, then none found, trigger left enabled.
The copy removal: a dry run on dev with the dev account standing in for the platform identity (4 files, all referenced, all kept). Dev has no platform folder, so no file was moved; the removal rules are covered by `scripts/drive-tidy.test.mjs`.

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
- [x] `node scripts/gates.mjs` — every gate 0

```
=== gates: typecheck exited 0 after 12s
=== gates: lint exited 0 after 186s
=== gates: test exited 0 after 94s
=== gates: build exited 0 after 97s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration check — n/a: no migration
- [ ] Migration check — n/a: no migration
- [ ] Migration check — n/a: no migration
- [ ] Migration check — n/a: no migration
- [ ] Migration check — n/a: no migration
- [ ] Migration check — n/a: no migration
- [ ] Migration check — n/a: no migration
- [ ] Migration check — n/a: no migration
- [ ] Migration check — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end
- [x] Data persists — reload the page and the change is still there
- [ ] Create / edit / delete — n/a: no app feature; the scripts' actions are covered by the happy path
- [ ] Empty state — n/a: no screen; a zero count was seen on the second date dry run
- [x] Invalid input is rejected with a readable message, not a crash
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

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
| n/a: no app surface | | | |

- [ ] Every login tested — n/a: operator scripts run with secrets; no app surface or card
- [ ] Server-side block — n/a: operator scripts run with secrets; no app surface or card

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI change
- [ ] Manual — n/a: no UI change
- [ ] Translations — n/a: no UI change
- [ ] Mobile viewport — n/a: no UI change
- [ ] Browser console — n/a: no UI change
- [ ] Network — n/a: no UI change

## 6. Regression

- [ ] Nearest pages — n/a: no app code changed
- [ ] Shared files — n/a: none touched
- [ ] Merge from main — n/a: sync was already up to date

## 7. Documentation

- [ ] Backlog item — n/a: t8 and t9 stay open until the production run
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nobody notices until the planner runs the scripts on production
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

- [ ] Pre-production check — n/a: scripts only, nothing is deployed
- [ ] Pre-production check — n/a: scripts only, nothing is deployed

### On the deployed build

- [ ] Pre-production check — n/a: scripts only, nothing is deployed
- [ ] Pre-production check — n/a: scripts only, nothing is deployed
- [ ] Pre-production check — n/a: scripts only, nothing is deployed
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] Pre-production check — n/a: scripts only, nothing is deployed
- [ ] Pre-production check — n/a: scripts only, nothing is deployed
- [ ] Pre-production check — n/a: scripts only, nothing is deployed

### Deploy safety

- [ ] Pre-production check — n/a: scripts only, nothing is deployed
- [ ] Pre-production check — n/a: scripts only, nothing is deployed
- [ ] Pre-production check — n/a: scripts only, nothing is deployed

### Migration ordering — *skip if no migration*

- [ ] Pre-production check — n/a: scripts only, nothing is deployed
- [ ] Pre-production check — n/a: scripts only, nothing is deployed
- [ ] Pre-production check — n/a: scripts only, nothing is deployed
- [ ] Pre-production check — n/a: scripts only, nothing is deployed

### Rollback

- [ ] Pre-production check — n/a: scripts only, nothing is deployed

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Found, not fixed: a date box accepts a Buddhist-era year (2569) | deferred to backlog, for the planner to file |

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

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-17

### Manual verification



A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] Manual list — n/a: the list is empty; the production run is the planner's, not a check of this PR

Manual verification by: n/a: scripts only, nothing to look at until the production run

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted — n/a: not a release
- [ ] Release manager — n/a: not a release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
