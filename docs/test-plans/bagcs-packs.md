# Feature test plan



---

## Header

| | |
|---|---|
| Feature | Bills upload keeps pack count and size, reads several lots on one line |
| Backlog item | `docs/backlog.md` → #bagcs t1 |
| Branch / worktree | `claude/bagcs-packs` @ `C:\Development\Animal_Shelter_bagcs-packs` |
| Dev server | not started: no UI surface |
| PR | see PR |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | `d26a1b7e6` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the bac — the bills upload keeps pack count/size in `entered` and reads multi-lot lines when sums match
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrati — `scripts/lib/bills-deliveries.mjs`, its test, decision file, `docs/backlog-tasks.json`
- [x] Cards affected identified (the cards whose behaviour changes; wh — none: a loader, no card or page changes
- [x] Anything explicitly **out of scope** written down, so the releas — the typed-bill suggestion (t3), the average-cost answer (t2), any UAT/production load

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

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in clean — merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: — see PR body for the line
- [ ] n/a: not yet — the PR does not exist at this commit CI green on the PR (ru

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)

## 4. Functional checks

- [x] Happy path works end to end — `node --test scripts/bills-deliveries.test.mjs`: his example reads 28 packs, 980 gross, 665 paid
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [x] Invalid input is rejected with a readable message, not a crash — mismatched lot sums stay ambiguous (test)
- [x] Boundary cases checked (long text, zero, negative, missing optio — single lot, loose weight (no entered), mismatched gross and paid (tests)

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
| admin | nothing | n/a: no page | n/a: loader only |
| exactly `<card key>` | nothing | n/a: no page | n/a: loader only |
| exactly `<card key>` | nothing | n/a: no page | n/a: loader only |
| signed out | nothing | n/a: no page | n/a: loader only |

- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)

## 5. Cross-cutting

- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — none: no page touched; bills-load tests re-run
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [x] **Every fault leaves a test.** If this change fixes a fault, an — the new tests in `bills-deliveries.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this bran — nothing broke

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (fol — `#bagcs` t1 done in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a new file in `docs/decision — `2026-12-23-bills-pack-sizes.md`
- [x] `README.md` still accurate — nothing in it changes
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measure — the reading was run, not reasoned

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

- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)

### On the deployed build

- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)

### Deploy safety

- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)

### Migration ordering — *skip if no migration*

- [ ] n/a: not yet — the PR does not exist at this commit
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)

### Rollback

- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 0 | n/a | none | n/a |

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
| 1 | Nothing: no surface for a person | n/a |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without huma
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification



A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)

Manual verification by: n/a: no UI, a loader library

### Result

- [x] Open defects are either fixed or explicitly accepted above — none
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)
- [ ] n/a: no UI, no schema and no deploy in this change (a loader library; nothing reaches a page, and the release deploys it)

Result: pass

Release manager acknowledgement: pending: release manager at deploy time
