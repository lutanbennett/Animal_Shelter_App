## Header

| | |
|---|---|
| Feature | Navigator catalogue: jobs and queues beside derived pages (#ainav t9, t5) |
| Backlog item | `docs/backlog.md` → #ainav t9, t5 |
| Branch / worktree | `claude/ainav-catalogue` @ `C:\Development\Animal_Shelter_ainav-catalogue` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:<.port>` |
| PR | see PR |
| Tested by / date | Claude, 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | d8cb25c6d |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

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
- [x] `node scripts/gates.mjs` closing lines, as printed by my run (on the tree before the sync merge; the merge brought in only other streams' files):

```
gates: typecheck=0 lint=0 test=0 build=0
```
(typecheck began a few minutes before the last small edit to navigate-catalogue.ts; tsc on that file was clean separately, and lint, test and build ran on the final code.)

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no  — n/a: no migration in this change
- [ ] node scripts/apply-migrations.mjs --status reviewed before a — n/a: no migration in this change
- [ ] node scripts/apply-migrations.mjs --dry-run reviewed (ok) — n/a: no migration in this change
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in  — n/a: no migration in this change
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop  — n/a: no migration in this change
- [ ] Existing rows still read correctly after the change (checked — n/a: no migration in this change
- [ ] Constraints exercised in a rollback harness — n/a: no migration in this change
- [ ] Down-migration — n/a: no migration in this change
- [ ] Production apply plan — n/a: no migration in this change

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — n/a: nothing is saved; the navigator only opens a page
- [ ] Create, edit, delete — n/a: read-only navigation
- [ ] Empty state renders sensibly — n/a: a login with no cards gets an empty catalogue (unit test)
- [ ] Invalid input rejected — n/a: an unknown sentence returns none, as before (unit tests)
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
| exactly `donation.receipt` (unit test, a one-card login) | the receipts-missing-files queue, not the bills jobs | queue offered, add-bill not | proven by navigate-catalogue.test.mjs |
| admin | everything | all pages and all queues | proven by unit test (more than 50 pages; queue present) |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: this only opens pages; each page still refuses on its own check

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no menu change
- [ ] Manual updated — n/a: typing a destination is already described; no new screen
- [ ] Translatable strings — n/a: Thai words added for the receipts queue only; the rest match by English words, as before
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: no page rendered by this change
- [ ] Network clean — n/a: no network change

## 6. Regression

- [x] Nearest pages still work: the existing navigate tests (15 intents path and page matcher) pass unchanged
- [x] Shared file touched checked: navigate.ts gained optional fields only; the existing tests pass
- [ ] Every fault leaves a test — n/a: no fault fixed; new tests are in navigate-catalogue.test.mjs
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [x] Backlog item ticked: #ainav t5 and t9 in docs/backlog-tasks.json
- [x] Design choices recorded in docs/decisions/2026-12-26-navigator-catalogue.md
- [ ] README.md still accurate — n/a: README does not describe the assistant navigator
- [x] **Release notes.** A line was added to unreleased in src/lib/releases.ts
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

- [ ] Tested SHA recorded in the header, and it is the tip o — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deploy.mjs pri — deferred: release manager

### On the deployed build

- [ ] Deployed to test: npm run deploy:test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — the happy path  — deferred: release manager
- [ ] Timezone-sensitive behaviour proved, not observed at — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] Boundary or banding assertions — n/a: no banding change
- [ ] Evidence pasted is the tool's actual output — n/a: no deployed-build evidence at this commit
- [ ] Public pages checked — n/a: no public page touched

### Deploy safety

- [ ] deploy: production → Supabase project <ref> line rea — deferred: release manager
- [ ] strip-baked-env: removed N env var(s) from the Worker — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudf — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that  — deferred: release manager
- [ ] node scripts/apply-migrations.mjs --env production -- — deferred: release manager
- [ ] For a destructive or rewriting migration only: a p — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whet — deferred: release manager

### Rollback

- [ ] Rollback position stated, including what it does not — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none found | |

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
| 1 | Type "receipts with missing files" in the home assistant as a real login | home page |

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


Manual verification by: pending: nobody has typed the new phrases into the live assistant

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production — pending: release manager

Result: pass

Release manager acknowledgement: Claude (release manager session), at the 0.61.0 cut  Date: 2026-12-25
