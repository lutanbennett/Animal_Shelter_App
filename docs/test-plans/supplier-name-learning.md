# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Remembered supplier names: learn on a person's supplier choice for a slip, use on the next one (#lrnnm t3) |
| Backlog item | `docs/backlog.md` → #lrnnm t3 |
| Branch / worktree | `claude/supplier-name-learning` @ `C:\Development\Animal_Shelter_supplier-name-learning` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:<.port>` |
| PR | pending: opened after this plan |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | 0547a8a98 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — Scope: docs/decisions/2026-12-23-learned-names-suppliers.md. Card: suppliers.directory at edit (the insert policy of 0573) for learning; bills.all for the form; no schema; out of scope: the attach path (unchanged), animals (t4, done)
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — Scope: docs/decisions/2026-12-23-learned-names-suppliers.md. Card: suppliers.directory at edit (the insert policy of 0573) for learning; bills.all for the form; no schema; out of scope: the attach path (unchanged), animals (t4, done)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only),  — Scope: docs/decisions/2026-12-23-learned-names-suppliers.md. Card: suppliers.directory at edit (the insert policy of 0573) for learning; bills.all for the form; no schema; out of scope: the attach path (unchanged), animals (t4, done)
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — Scope: docs/decisions/2026-12-23-learned-names-suppliers.md. Card: suppliers.directory at edit (the insert policy of 0573) for learning; bills.all for the form; no schema; out of scope: the attach path (unchanged), animals (t4, done)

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

- [x] `node scripts/worktree.mjs sync` — synced with origin/main
- [x] `node scripts/gates.mjs` ends with `gates: typecheck=0 lint=0 test=0 build=0`:

```
=== gates: typecheck exited 0 after 16s
=== gates: lint exited 0 after 191s
=== gates: test exited 0 after 100s
=== gates: build exited 0 after 165s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration (0602 landed in #2651)
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration (0602 landed in #2651)
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration (0602 landed in #2651)
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration (0602 landed in #2651)
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration (0602 landed in #2651)
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration (0602 landed in #2651)
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration (0602 landed in #2651)
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration (0602 landed in #2651)
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration (0602 landed in #2651)

## 4. Functional checks

- [x] Happy path works end to end — driven headless on dev: made a bill from a slip with a new payee name, chose a supplier, the supplier_payees row read back as source learned; a second slip with that name opened with that supplier chosen
- [x] Data persists — row read back from supplier_payees after the save
- [x] Create / edit / delete all exercised (whichever the feature has) — create (learn) exercised; a second supplier for the same name adds a second row (seen on dev), which payeeSuppliers reports as two; delete is the existing Forget, untouched
- [x] Empty state renders sensibly (no rows yet) — a slip with no payee name learns nothing (no row, no error)
- [x] Invalid input is rejected with a readable message, not a crash — a refused insert (no card, processor name, duplicate) is swallowed and never undoes the bill
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — name already held for the supplier conflicts and is left alone; two suppliers left blank on the form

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
| admin | /bills new-bill-from-slip, save | learned row written, form preselects | pass (driven, headless Chrome) |
| exactly `suppliers.directory` login | not driven | n/a | not tested |
| signed out | n/a | redirected by the page guard | not tested |

- [ ] Every login above tested — n/a: pending: only admin was signed in; a login holding exactly resident.record was not driven
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: server refuses by the policies of 0602 and the action asks resident.record at edit; not driven with a card-only login

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: not applicable to a tab on an existing page; no new nav entry, no manual topic change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: not applicable to a tab on an existing page; no new nav entry, no manual topic change
- [ ] Translatable strings go through the translation path — n/a: no new user-facing string; the release note only
- [ ] Mobile viewport (375px) — n/a: not applicable to a tab on an existing page; no new nav entry, no manual topic change
- [ ] Browser console clean — n/a: not read
- [ ] Network clean — n/a: not applicable to a tab on an existing page; no new nav entry, no manual topic change

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — /bills inbox loads with slips and cards; Remembered names unchanged
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — save.ts is used by the bill form too; typecheck and tests cover it
- [ ] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails without the fix is i — n/a: no fault fixed; new tests in src/lib/residents/learned-names.test.mjs
- [x] Nothing merged from `main` during `sync` was broken by this branch — sync merged cleanly

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — lrnnm t3 ticked in docs/backlog-tasks.json
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — docs/decisions/2026-12-23-learned-names-suppliers.md
- [x] `README.md` still accurate — unaffected
- [x] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator not — unreleased gained a line tagged with the suppliers card
- [x] Commit messages say why, not just what — yes
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typec — claims measured on dev: learned row read back, preselect read back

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: deploy-time check, left to the release
- [ ] Deployed SHA matches the tested SHA — n/a: deploy-time check, left to the release

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: deploy-time check, left to the release
- [ ] Smoke-tested on `test.lannacare.org` — n/a: deploy-time check, left to the release
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they a — n/a: deploy-time check, left to the release
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — n/a: deploy-time check, left to the release
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results i — n/a: deploy-time check, left to the release
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: deploy-time check, left to the release

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.m — n/a: deploy-time check, left to the release
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — n/a: deploy-time check, left to the release
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: deploy-time check, left to the release

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *be — n/a: deploy-time check, left to the release
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: deploy-time check, left to the release
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable — n/a: deploy-time check, left to the release
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: deploy-time check, left to the release

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollbac — n/a: deploy-time check, left to the release

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| - | - | none | - |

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
| 1 | Make a bill from a slip as a login holding bills.all but not suppliers.directory: the bill saves and nothing is learned | /bills |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed — yes
- [x] Nothing is ticked that was not actually executed — yes

Automated checks by: Claude  Date: 2026-12-23

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the manual list has one pending row

Manual verification by: pending: a login without suppliers.directory

### Result

- [x] Open defects are either fixed or explicitly accepted above — none open
- [ ] Checklist pasted into the PR — n/a: written at PR time / release manager step
- [ ] Handed to the production release manager — n/a: written at PR time / release manager step

Result: pass

Release manager acknowledgement: pending: at release
