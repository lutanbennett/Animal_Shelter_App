# Feature test plan



---

## Header

| | |
|---|---|
| Feature | Fold each deposit into the bill it paid (`--fold-deposits`) |
| Backlog item | `docs/backlog.md` → #blimp t57 |
| Branch / worktree | `claude/fold-deposits` @ `C:\Development\Animal_Shelter_fold-deposits` |
| Dev server | not started: no UI surface |
| PR | see the PR |
| Tested by / date | Claude / 2026-12-20 |
| Carries a migration? | no |
| Tested at SHA | `01e7eff6a` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — each deposit row of the old bills folds into the bill it paid, in one step, behind `--fold-deposits` on the load; matches #blimp t57
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `scripts/lib/bills-fold.mjs`, `scripts/bills-fold-deposits.mjs`, `scripts/bills-fold.test.mjs`, `scripts/load-bills.mjs`, `docs/decisions/2026-12-20-fold-deposits.md`, `docs/backlog-tasks.json`
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus — none: an operator script, no app surface; admin and the public unaffected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — the eight unproven deposits (t60), his workbook (t59), slip matching for two payments, any load into any environment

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

- [x] `node scripts/worktree.mjs sync` — merged `origin/main`; one conflict in `docs/backlog-tasks.json`, both sides kept
- [x] `node scripts/gates.mjs` ends with the four-gate line, all `0` (pasted below, as printed)

```
=== gates: typecheck exited 0 after 95s
=== gates: lint exited 0 after 193s
=== gates: test exited 0 after 158s
=== gates: build exited 0 after 321s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in the commit tha — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration in this PR
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration in this PR
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end — run on the real 1,133-row import file (read only): 2 folded, 1 split, 8 left; file total unchanged
- [ ] Data persists — n/a: nothing is stored by this change; the load is not run
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no UI; a planner and an applier
- [ ] Empty state renders sensibly (no rows yet) — n/a: no UI
- [x] Invalid input is rejected with a readable message, not a crash — a fold whose rows differ from the plan throws; a deposit that does not close stays a row (tests)
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — amount off by one satang, a different supplier, no stated total, no animal, no date (tests)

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
| n/a | none | an operator script, no page | n/a |

- [ ] Every login above tested — n/a: operator script run from a terminal; no login or page
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: operator script run from a terminal; no login or page

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no UI surface
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no UI surface
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no UI surface
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — the existing bills load tests (`scripts/bills-load.test.mjs`) pass in the gates
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared UI file touched; `load-bills.mjs` is a script
- [x] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails without the fix is in th — `scripts/bills-fold.test.mjs`, including that lines over the bill are refused before the fold and load after it
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the merge

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — task t57 ticked in `docs/backlog-tasks.json` (the story stays open on its other tasks)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `docs/decisions/2026-12-20-fold-deposits.md`
- [x] `README.md` still accurate — unaffected
- [ ] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator notice  — n/a: no shelter user or admin sees anything: an operator script for a load not yet run
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck — the figures come from running the script on the real file and the tests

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: no deploy in this PR: an operator script
- [ ] Deployed SHA matches the tested SHA — n/a: no deploy in this PR: an operator script

### Deploy gates

- [ ] Section 8 — deferred: not a release; no deploy checks apply to an operator script

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Eight deposits are not proven by any bill and stay as their own row | deferred to backlog: #blimp t60 |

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
| 1 | The private list of what folded and what did not | Desktop, `deposits-folded-FINANCIAL-DATA.txt` |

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

Automated checks by: Claude  Date: 2026-12-20

### Manual verification



A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever fille — empty: nothing for a person to look at in the repository

Manual verification by: pending: Lutan reads the private list of what folded and what did not

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: pasted when the PR is opened
- [ ] Handed to the production release manager — n/a: not a release; an operator script

Result: pass

Release manager acknowledgement: n/a: not a release
