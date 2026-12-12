# Feature test plan


---

## Header

| | |
|---|---|
| Feature | plan-day takes its batch from the top epic |
| Backlog item | `docs/backlog.md` → `#plnep` |
| Branch / worktree | `claude/plan-day-by-epic` @ `C:\Development\Animal_Shelter_plan-day-by-epic` |
| Dev server | not needed: a skill file and docs only |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | 03aaeafb3 |

## 1. Scope and risk

- [x] Change is described — the planner now takes a batch from the top epic instead of ranking stories
- [x] Files/areas touched — `.claude/skills/plan-day/SKILL.md`, `docs/backlog.md`, `docs/backlog-tasks.json`, one decision file, this plan
- [ ] Cards affected identified — n/a: a planning skill and docs only, no app surface
- [x] Anything explicitly — the backlog page and its Priorities panel (`#epcpt`); the artifact itself is not touched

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
- [x] `node scripts/gates.mjs`, all four exit 0:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 115s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 248s
=== gates: test — npm test
=== gates: test exited 0 after 101s
=== gates: build — npm run build
=== gates: build exited 0 after 331s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-f — n/a: a planning skill and docs only, no app surface
- [ ] `node scripts/apply-migrations — n/a: a planning skill and docs only, no app surface
- [ ] `node scripts/apply-migrations — n/a: a planning skill and docs only, no app surface
- [ ] Applied to dev — n/a: a planning skill and docs only, no app surface
- [ ] File is re-runnable — n/a: a planning skill and docs only, no app surface
- [ ] Existing rows still read correctly after the change — n/a: a planning skill and docs only, no app surface
- [ ] Constraints and defaults exercised against real rows in a `begin; … ro — n/a: a planning skill and docs only, no app surface
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: a planning skill and docs only, no app surface
- [ ] Production apply plan stated for the release manager — n/a: a planning skill and docs only, no app surface

## 4. Functional checks

- [ ] Happy path works end to end — n/a: a planning skill and docs only, no app surface
- [ ] Data persists — n/a: a planning skill and docs only, no app surface
- [ ] Create / edit / delete all exercised — n/a: a planning skill and docs only, no app surface
- [ ] Empty state renders sensibly — n/a: a planning skill and docs only, no app surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: a planning skill and docs only, no app surface
- [ ] Boundary cases checked — n/a: a planning skill and docs only, no app surface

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

No logins to test: no app surface.

- [ ] Every login above tested — n/a: a planning skill and docs only, no app surface
- [ ] A login that should not have access is blocked server-side — n/a: a planning skill and docs only, no app surface

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: a planning skill and docs only, no app surface
- [ ] Manual updated — n/a: a planning skill and docs only, no app surface
- [ ] Translatable strings go through the translation path, checked at `/man — n/a: a planning skill and docs only, no app surface
- [ ] Mobile viewport — n/a: a planning skill and docs only, no app surface
- [ ] Browser console clean — n/a: a planning skill and docs only, no app surface
- [ ] Network clean — n/a: a planning skill and docs only, no app surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: a planning skill and docs only, no app surface
- [ ] Any shared file touched — n/a: a planning skill and docs only, no app surface
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: a planning skill and docs only, no app surface

## 7. Documentation

- [x] Backlog item ticked
- [x] Non-obvious design
- [x] `README.md` (nothing in it describes how work is picked; unchanged)
- [ ] **Release notes.** — n/a: a planning skill and docs; no shelter user or Admin sees anything
- [x] Commit messages say why
- [x] **Claims in commit messages and decisions were measured**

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at depl — n/a: a planning skill and docs only, no app surface
- [ ] Deployed SHA matches the tested SHA — n/a: a planning skill and docs only, no app surface

### On the deployed build

- [ ] Deployed to test — n/a: a planning skill and docs only, no app surface
- [ ] Smoke-tested on `test — n/a: a planning skill and docs only, no app surface
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour — n/a: a planning skill and docs only, no app surface
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of t — n/a: a planning skill and docs only, no app surface
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: a planning skill and docs only, no app surface
- [ ] Public pages — n/a: a planning skill and docs only, no app surface

### Deploy safety

- [ ] `deploy — n/a: a planning skill and docs only, no app surface
- [ ] `strip-baked-env — n/a: a planning skill and docs only, no app surface
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: a planning skill and docs only, no app surface

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes,  — n/a: a planning skill and docs only, no app surface
- [ ] `node scripts/apply-migrations — n/a: a planning skill and docs only, no app surface
- [ ] For a destructive or rewriting migration only — n/a: a planning skill and docs only, no app surface
- [ ] Apply plan stated — n/a: a planning skill and docs only, no app surface

### Rollback

- [ ] Rollback position stated, including what it does not cover — n/a: a planning skill and docs only, no app surface

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | none | | |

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

- [x] Everything in this checklist
- [x] Nothing is ticked

Automated checks by: Claude  Date: 2026-12-12

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above

Manual verification by: n/a: nothing on screen to look at

### Result

- [x] Open defects are
- [ ] Checklist pasted into the PR — n/a: docs-only PR, the file in the PR is the checklist
- [ ] Handed to the production release manager — n/a: docs-only PR, the file in the PR is the checklist

Result: pass

Release manager acknowledgement: n/a: docs-only change, nothing to deploy
