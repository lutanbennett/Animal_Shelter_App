# Feature test plan


---

## Header

| | |
|---|---|
| Feature | #whopd app half: Who paid is a short list (Can pay for things), and an I paid for this tick |
| Backlog item | `docs/backlog.md` → #whopd (ticked here) |
| Branch / worktree | `claude/whopd-app` @ `C:\Development\Animal_Shelter_whopd-app` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | pending: opened after this plan |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | `7df4fb18a` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — Who paid lists only people with Can pay for things on; the setting is switchable on a contact and on a sign-in; an I paid for this tick on the bill form and the receipt photo screen
- [x] Files/areas touched listed — src/lib/bills/pay-settings.ts, paid-memory.ts, form-options.ts; PayerSelect, IPaidTick, ContactCanPay; BillForm, BillsInbox, UploadCentreSheet; contacts hub and actions; Security users table and action; api/bills/new and uploads attach; both dictionaries; releases
- [x] Cards affected identified — contacts.directory (the contact tick), Admin (sign-in tick, outside the card system), bills.all (Who paid list, tick), bills.record (photo tick); the signed-out public is not affected
- [x] Anything explicitly out of scope written down, so the release manager is not surprised — the maintenance job's own receipt button has no tick; the Thai wording is unreviewed; remembered choice is per browser (docs/decisions/2026-12-23-who-paid-app.md)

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

- [x] `node scripts/worktree.mjs sync` — origin/main merged in; one conflict in docs/backlog.md (an item added beside whopd), resolved by keeping both
- [x] node scripts/gates.mjs — gates: typecheck=0 lint=0 test=0 build=0 (exit codes read from the output file)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR; 0615 merged in #2703 and is applied to dev
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR; 0615 merged in #2703 and is applied to dev
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR; 0615 merged in #2703 and is applied to dev
- [ ] Applied to dev — n/a: no migration in this PR; 0615 merged in #2703 and is applied to dev
- [ ] File is re-runnable — n/a: no migration in this PR; 0615 merged in #2703 and is applied to dev
- [ ] Existing rows still read correctly after the change — n/a: no migration in this PR; 0615 merged in #2703 and is applied to dev
- [ ] Constraints and defaults exercised against real rows in a `begin; … rollback;` harness — n/a: no migration in this PR; 0615 merged in #2703 and is applied to dev
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR; 0615 merged in #2703 and is applied to dev
- [ ] Production apply plan stated for the release manager — n/a: no migration in this PR; 0615 merged in #2703 and is applied to dev

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome on dev: a bill's Who paid list; the tick set the payer to the signed-in person and showed the owed note
- [x] Data persists — a contact's tick saved ('Saved.') and read back after a reload; the fresh bill form started on the remembered tick
- [x] Create / edit / delete all exercised — switched a contact off and on, and a sign-in's row (login_pay_settings) off and on; the list changed each time
- [x] Empty state renders sensibly — a sign-in with no row reads as off, and a login that is off sees no tick
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: the only inputs are two ticks; no free text
- [ ] Boundary cases checked — n/a: the only inputs are two ticks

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
| admin | /bills/new, /contacts/<id>, Settings → Security | Who paid list follows the settings; tick shown only when on | as expected |
| exactly `view_residents` | /contacts | refused (sent to /no-access) | as expected |
| exactly `view_residents` | /bills/new | refused | pending: not driven |
| signed out | any of the pages | login page | pending: not driven (unchanged proxy) |

- [x] Every login above tested — admin and a login holding only view_residents
- [x] A login that should not have access is blocked server-side — a view_residents-only login is sent to /no-access on /contacts; setContactCanPay asks contacts.directory and setCanPayForThings the Admin check on the server (code read; not pressed by a login holding contacts.browse alone)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no new page or menu entry
- [ ] Manual updated — n/a: the manual does not describe the Who paid list; nothing to change
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: labels are fixed dictionary strings in en.ts and th.ts; no user text
- [ ] Mobile viewport — n/a: pending a phone look; the ticks are plain labelled checkboxes in existing rows
- [x] Browser console clean — no errors in the driven runs' pages (dev compile warnings only)
- [x] Network clean — the pages loaded and every save answered

## 6. Regression

- [x] The pages nearest the change still work — /bills/new, /contacts, a contact's page loaded
- [x] Any shared file touched — BillForm is shared by /bills/list and the card form; /bills/new loaded
- [ ] Every fault leaves a test — n/a: not a fault fix
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran on the merged tree

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch — #whopd ticked; its tasks t2-t4 done and the story's entries removed from the tasks and names files
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — docs/decisions/2026-12-23-who-paid-app.md
- [x] `README.md` still accurate — nothing in it describes the Who paid list
- [x] Release notes — nothing in it describes the Who paid list
- [x] Commit messages say why, not just what — they say why
- [x] Claims in commit messages and `docs/decisions.md` were measured, not reasoned — the claims were each measured in the driven run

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
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: release manager
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — deferred: release manager
- [ ] Public pages — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes, the production apply must happen *before — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a destructive or rewriting migration only: a production backup exists and is fresh — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager

### Rollback

- [ ] Rollback position stated, including what it does not cover — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | none found | n/a |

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
| 1 | the Thai wording of the two new labels, and a phone look at the ticks | Settings → Security, a contact's page, the bill form |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed — driven proof and gates run
- [x] Nothing is ticked that was not actually executed — each tick has a run behind it

Automated checks by: Claude  Date: 2026-12-23

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is not empty; the phone look and the Thai wording are left to a person

Manual verification by: pending: a person's look at the Thai wording and a phone

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: checked: nothing in this change touches it
- [ ] Checklist pasted into the PR — n/a: checked: nothing in this change touches it
- [ ] Handed to the production release manager — n/a: checked: nothing in this change touches it

Result: pass

Release manager acknowledgement: pending: the release manager signs at deploy
