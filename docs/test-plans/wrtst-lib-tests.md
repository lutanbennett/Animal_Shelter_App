# Feature test plan


---

## Header

| | |
|---|---|
| Feature | wrtst t2: judgement out of money and medical actions into tested src/lib |
| Backlog item | `docs/backlog.md` → #wrtst |
| Branch / worktree | `claude/<feature>` @ `C:\Development\Animal_Shelter_<feature>` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:<.port>` |
| PR | see PR |
| Tested by / date | Claude, 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | ae33dfa88 |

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
- [x] `node scripts/gates.mjs` four gates all 0 (output below)

```
gates: this branch is 1 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck exited 0 after 10s
=== gates: lint exited 0 after 132s
=== gates: test exited 0 after 126s
=== gates: build exited 0 after 252s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highes — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --sta — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxb — n/a: no migration
- [ ] File is re-runnable (`if not exists` / ` — n/a: no migration
- [ ] Existing rows still read correctly after — n/a: no migration
- [ ] **Constraints and defaults exercised aga — n/a: no migration
- [ ] Down-migration written, or the reason on — n/a: no migration
- [ ] Production apply plan stated for the rel — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end
- [x] Data persists — reload the page and the change is still there
- [ ] Create / edit / delete — n/a: only a blood test create was driven; visit book/edit and void are covered by unit tests of the moved rules
- [ ] Empty state — n/a: no list or screen changed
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
| admin | blood test new (driven) | saves | pass |

- [ ] Every login above tested — n/a: card checks are untouched and stay in the actions; nothing about access changed
- [ ] A login that should not have access is b — n/a: card checks are untouched and stay in the actions; nothing about access changed

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/Na — n/a: no UI surface changed
- [ ] Manual updated (`src/lib/manua — n/a: no UI surface changed
- [ ] Translatable strings go throug — n/a: no UI surface changed
- [ ] Mobile viewport (375px) — no o — n/a: no UI surface changed
- [ ] Browser console clean — no err — n/a: no UI surface changed
- [ ] Network clean — no unexpected  — n/a: no UI surface changed

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file**. Reading proves only that you did not edit it; loading proves the value it still supplies at runtime is the one the other page expects. The weaker reading is the tempting one
- [x] Every fault leaves a test: this change fixes no fault; it adds tests `src/lib/clinics/visit-form.test.mjs`, `src/lib/medical/blood-test-form.test.mjs`, `src/lib/bills/void-check.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a refactor with no change a user, Admin or product administrator could notice
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell

## 8. Pre-production gate
 Pre-production gate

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

- [ ] Tested SHA recorded in the header, and it is the t — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — the happy p — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observe — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions — deferred: release manager
- [ ] **Evidence pasted into this plan is the tool's act — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Wo — deferred: release manager
- [ ] Any new secret/env var exists in the production Cl — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code t — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env productio — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: — deferred: release manager
- [ ] Apply plan stated: which file, which project, and  — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | isIsoDate accepts 2026-02-31 (existing behaviour, recorded by a KNOWN GAP test) | deferred to backlog |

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

- [ ] Everything in this checklist that could be verifie — deferred: release manager
- [ ] Nothing is ticked that was not actually executed — deferred: release manager

Automated checks by: Claude  Date: 2026-12-19

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in i — deferred: release manager

Manual verification by: n/a: nothing for a person to look at; behaviour unchanged

### Result

- [ ] Open defects are either fixed or explicitly accept — deferred: release manager
- [ ] Checklist pasted into the PR — deferred: release manager
- [ ] Handed to the production release manager — pending: release manager pass — deferred: release manager

Result: pass with accepted defects

Release manager acknowledgement: pending: release manager
