# Feature test plan — uat-refresh-paired-constraints

---

## Header

| | |
|---|---|
| Feature | UAT refresh: empty a login column together with the column a CHECK constraint pairs it with |
| Backlog item | `docs/backlog.md` → `#uatrf` t13 |
| Branch / worktree | `claude/uat-refresh-paired-constraints` @ `C:\Development\Animal_Shelter_uat-refresh-paired-constraints` |
| Dev server | not started: no UI surface |
| PR | pending: opened after this commit |
| Tested by / date | Claude / 2026-12-15 |
| Carries a migration? | no |
| Tested at SHA | pending: the commit this file is in |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the brief asked for — the UAT refresh no longer empties a login column that a CHECK constraint pairs with another column (adoption_update_submissions, merch_orders), and a test now reads the constraints so the shape cannot recur
- [x] Files/areas touched — `worker/uat-refresh-plan.mjs`, `worker/uat-refresh.mjs`, `worker/uat-refresh.test.mjs`, `scripts/lib/schema-from-migrations.mjs`, `scripts/lib/uat-refresh-constraints.mjs`, `scripts/check-uat-refresh-coverage.test.mjs`
- [ ] Cards affected — n/a: no card, page or access rule changes; the refresh runs from the console press and writes UAT only
- [x] Out of scope written down — no refresh was started on UAT (it holds the loaded bills); shelter-id fault is `#uatrf` t14; Drive file ids t4; table list and copy order untouched; a resumable failed run is raised in the PR, not built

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

- [x] `node scripts/worktree.mjs sync` — ran clean, branch pushed
- [x] `node scripts/gates.mjs`, closing lines exactly as printed:

```
=== gates: typecheck exited 0 after 107s
=== gates: lint exited 0 after 252s
=== gates: test exited 0 after 102s
=== gates: build exited 0 after 303s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-f — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_mi — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exist — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Existing rows still read correctly after the change (checked against r — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] **Constraints and defaults exercised against real rows** in a `begin;  — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Production apply plan stated for the release manager (which file, whic — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Data persists — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Empty state renders sensibly (no rows yet) — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Boundary cases checked (long text, zero, negative, missing optional fi — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only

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

- [ ] Every login above tested — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] A login that should not have access is blocked server-side (hitting th — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly  — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Translatable strings go through the translation path, checked at `/man — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Mobile viewport (375px) — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Browser console clean — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Network clean — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs)  — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only

## 7. Documentation

- [x] Backlog item ticked — `#uatrf` t13 in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-15-uat-refresh-paired-constraints.md`
- [x] `README.md` still accurate — it does not describe the copy plan
- [ ] **Release notes.** n/a: nobody would notice, it changes what an operator-pressed UAT refresh copies and no screen, tile or setting moves
- [x] Commit messages say why
- [x] Claims were measured: both constraints were read from the migrations and the new test run red against the old plan shape (the second test asserts both broken shapes are reported)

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

- [ ] Tested SHA recorded in the header, and it is the tip of `mai — deferred: release manager at deploy time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager at deploy time

### On the deployed build

- [ ] Deployed to test — deferred: release manager at deploy time
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager at deploy time
- [ ] Timezone-sensitive behaviour proved, not observed at a conve — deferred: release manager at deploy time
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both  — deferred: release manager at deploy time
- [ ] Evidence pasted into this plan is the tool's actual output,  — deferred: release manager at deploy time
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-chec — deferred: release manager at deploy time

### Deploy safety

- [ ] `deploy — deferred: release manager at deploy time
- [ ] `strip-baked-env — deferred: release manager at deploy time
- [ ] Any new secret/env var exists in the production Cloudflare e — deferred: release manager at deploy time

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it — deferred: release manager at deploy time
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and — n/a: no UI surface, no migration; a Worker copy plan, a test and a test helper only
- [ ] For a destructive or rewriting migration only — deferred: release manager at deploy time
- [ ] Apply plan stated — deferred: release manager at deploy time

### Rollback

- [ ] Rollback position stated, including what it does not cover.  — deferred: release manager at deploy time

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

Automated checks by: Claude  Date: 2026-12-15

### Manual verification

<!-- guidance:start -->
The items in **Left for manual verification** above. Signed by the person who
looked. Claude never signs this line on someone else's behalf, unless that person
has looked and explicitly asks in chat; the line then says so, e.g. `<name> —
confirmed in chat; line written by Claude at their request  Date: <yyyy-mm-dd>`.
Three valid states:

- `<name>  Date: <yyyy-mm-dd>` — a person looked. The date is required here.
- `n/a: <reason>` — there was nothing to look at.
- `pending: <what is outstanding>` — the work is done and something genuinely
  needs a person who has not got to it yet. **This does not fail the check**
  (changed 2026-09-24): it is the normal state for most of a PR's life, and a
  check that is permanently red is one people learn to filter. The checker prints
  *awaiting manual verification: <what>* and exits 0, so the outstanding item is
  on the record without drowning the signal. What still fails is a plan that is
  missing, incomplete or self-contradictory. Use `pending:` rather than reaching
  for `n/a` — green is no longer something you have to buy, and an `n/a` over a
  real outstanding item is a false assurance about the one thing you could not
  verify. **Nothing ships on a `pending:`** — the release manager's pre-deploy
  pass is what holds that line, not CI.

`n/a:` and `pending:` take **no `Date:` segment** — there is no date to record, so
write the line and stop. A trailing `Date: —` is accepted too, since existing
plans use it. A bare *name* with no date is still rejected, which is what stops an
empty signature quietly passing.
<!-- guidance:end -->

A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: nothing for a person to look at; no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: at release time

Result: pass

Release manager acknowledgement: pending: at release time
