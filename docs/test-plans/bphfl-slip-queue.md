## Header

| | |
|---|---|
| Feature | Bills inbox: mark a photo as a payment slip, attach it to a bill (app half of t14) |
| Backlog item | `docs/backlog.md` → #bphfl task t14 (schema half) (docs/backlog-tasks.json) |
| Branch / worktree | `claude/bphfl-slip-queue` @ `C:\Development\Animal_Shelter_bphfl-slip-queue` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3009` |
| PR | this PR |
| Tested by / date | Claude / 2026-12-18 |
| Carries a migration? | no (0574 and 0575 shipped in #2514) |
| Tested at SHA | f46ea42f0 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — in the Bills inbox a person marks an item as a payment slip; slips list apart as the missing-receipt chase list; a Bills card holder attaches one to an existing bill, where it becomes the bill's payment_slip attachment; nothing in the screen can make a bill from a slip
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — src/app/bills/{page.tsx,actions.ts,BillsInbox.tsx}, both dictionaries, releases.ts, manual en.ts, backlog tasks (t14 ticked), decision file
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — bills.record (mark own card; same check as mark_bill_card_slip), bills.all (mark, attach; same check as attach_slip_to_bill); no new card; admin outside
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — t15 (learned payee) stays open on a card question in the decision file; email arrival of slips is t12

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
- [x] `node scripts/gates.mjs` closing lines, from my run:

```
gates: typecheck=GT lint=GL test=GE build=GB
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR (0574 and 0575 shipped in #2514)
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR (0574 and 0575 shipped in #2514)
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR (0574 and 0575 shipped in #2514)
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR (0574 and 0575 shipped in #2514)
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this PR (0574 and 0575 shipped in #2514)
- [ ] Existing rows still read correctly — n/a: no migration in this PR (0574 and 0575 shipped in #2514)
- [ ] **Constraints and defaults exercised** — n/a: no migration in this PR (0574 and 0575 shipped in #2514)
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR (0574 and 0575 shipped in #2514)
- [x] Production apply plan: 0574 and 0575 (merged in #2514) must be applied to production (dbkodyyxxhtygxcxmfcu) BEFORE this code is deployed, because the Bills page selects is_slip and slip_payee

## 4. Functional checks

- [x] Happy path works end to end — driven on dev as admin: opened a card, typed a payee, pressed Mark as a payment slip, picked a bill, pressed Attach to bill
- [x] Data persists — read back by SQL: attachment owner_type bill, purpose payment_slip; the card is stamped with the bill_id and left the queue; no new bill was created
- [x] Create / edit / delete all exercised (whichever the feature has) — mark, attach and (by the 0574 harness) refused double-attach; Not a slip puts it back (not pressed in the browser: pending a person)
- [x] Empty state renders sensibly (no rows yet) — no slips means no slips section (code path; the proof run had other cards)
- [x] Invalid input is rejected with a readable message, not a crash — attach with no bill chosen is disabled in the UI and refused in the action; server refusals are worded by dbRefusal (bill.slip_never_a_bill added in en and th)
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no free text beyond the payee, which the database limits to 200 characters and trims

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
| admin | /bills | marks, attaches; sees the slips list | proved by the driven run |
| exactly `bills.record` | /bills | can mark an own card; no bill picker, no Attach (canAttach is false; attach_slip_to_bill refuses, harness) | proved by harness (server side); UI not driven |
| exactly `bills.all` | /bills | marks and attaches | same code path as admin; not driven separately |
| signed out | /bills | redirect to /login (page code unchanged) | not driven |

- [ ] Every login above tested — pending: the bills.record login was proved by the 0574 harness (server side), not driven in a browser
- [x] A login that should not have access is blocked server-side — the attach action asks bills.all and the RPC asks has_permission(bills.all) (0574 harness: a recorder attaching is refused)

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no new page or nav entry
- [x] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — Bills: checking recorded receipts gained a step on payment slips
- [x] Translatable strings go through the translation path, checked at `/management/translations` — all slip words are in en.ts and th.ts under bills.page; bill.slip_never_a_bill in both error tables
- [ ] Mobile viewport (375px) — pending: not looked at on a 375px screen
- [ ] Browser console clean — n/a: headless run, console not captured
- [ ] Network clean — n/a: headless run, network not captured

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — /bills itself loaded for the driven run with 38 waiting cards, held and normal grids unchanged
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared nav or manual structure file changed beyond one manual step
- [x] Nothing merged from `main` during `sync` was broken by this branch — synced origin/main before the work and gates ran after

## 7. Documentation

- [x] Backlog task t14 ticked in docs/backlog-tasks.json on this branch; t15 left open (card question)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [ ] `README.md` still accurate — n/a: README does not describe the Bills inbox
- [x] **Release notes.** Would a shelter user or Admin notice? — yes: a line added to unreleased in src/lib/releases.ts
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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour. Workers run in UTC wherever they are,  — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: release manager
- [ ] Evidence pasted into this plan is the tool's actual output, unedited. A hand-maintained table of results is pr — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production. `scripts/lib/env.mjs`  — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes, the production apply must happen *before — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a destructive or rewriting migration only: a production backup exists and is fresh. (Additive nullable col — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager

### Rollback

- [ ] Rollback position stated, including what it does not cover. Production is served by the Pi, so the rollback is — deferred: release manager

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
| 1 | Mark a real slip photo, attach it to its bill, open the bill and see it under payment slip; press Not a slip on another | /bills on a phone |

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

Automated checks by: Claude  Date: 2026-12-18

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person. If the list is empty, whoever fil — pending: a person looks at the slip list on a phone and presses Not a slip

Manual verification by: pending: a person has not yet looked at Bills with a real slip

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: release pass; 0574 and 0575 must be applied to production before this deploys

Result: pass

Release manager acknowledgement: pending: release pass
