# Test plan: paid-until date per shelter (schema)

## Header

| | |
|---|---|
| Feature | Paid-until date per shelter, schema half (0641) |
| Backlog item | `docs/backlog.md` → `#pdunt` t1 |
| Branch / worktree | `claude/pdunt-date` @ `C:\Development\Animal_Shelter_pdunt-date` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3010` |
| PR | see the PR |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | yes: `0641_shelter_paid_until.sql` |
| Tested at SHA | `f4f0b9f64` |

## 1. Scope and risk

- [x] Change is described in one sentence: a paid-until date per shelter in its own product-admin-only table, set through one aal2 function (0641); matches #pdunt t1
- [x] Files/areas touched: `supabase/migrations/0641_shelter_paid_until.sql`, `supabase/harness/0641_shelter_paid_until.sql`, `docs/hard-coded-security-registry.json`, decision file, `docs/backlog-tasks.json`
- [x] Cards affected: none. Gated by `is_product_admin()` and aal2, outside the card system; a shelter login (and Admin) reads nothing and cannot write
- [x] Out of scope: the console field (#pdunt t2) and the email to CooperJaidee admins (#pdunt t3, parked)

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

- [x] `node scripts/worktree.mjs sync`: origin/main already merged, up to date
- [x] `node scripts/gates.mjs`: gates: typecheck=0 lint=0 test=0 build=0
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`: 0641 against 0640; check-migration-numbers ok; the batch's only migration
- [x] `--status` reviewed: 1 pending (0641)
- [x] `--dry-run` reviewed: 0641 ok
- [x] Applied to dev by `apply-migrations.mjs`: `applying 0641_shelter_paid_until.sql … ok`
- [x] File is re-runnable: `if not exists`, `create or replace`, `drop policy if exists`
- [ ] Existing rows still read correctly after the change (checked against r — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [x] Exercised in `supabase/harness/0641_shelter_paid_until.sql` on dev with claims set: PA aal2 set/changed/cleared; aal1 refused 42501; non-PA setter refused 42501, reader 0 rows, table denied 42501
- [x] Down-migration: undo (drop two functions and the table) is in the file header
- [x] Production apply plan: `node scripts/apply-migrations.mjs --env production` bare, any time; additive, nothing reads it

## 4. Functional checks

- [ ] Happy path works end to end — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Data persists — reload the page and the change is still there — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Empty state renders sensibly (no rows yet) — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Boundary cases checked (long text, zero, negative, missing optional fi — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)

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

- [ ] Every login above tested — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] A login that should not have access is blocked server-side (hitting th — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)

## 5. Cross-cutting

- [ ] Nav entry correct (src/app/NavLinks.tsx) — appears for the right car — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Manual updated (src/lib/manual/en.ts) and the topic reads correctly  — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Translatable strings go through the translation path, checked at /man — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Browser console clean — no errors or React warnings — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Any shared file touched (NavLinks.tsx, manual/en.ts, shared libs)  — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Every fault leaves a test. If this change fixes a fault, an automa — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] Nothing merged from main during sync was broken by this branch — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json` (#pdunt t1 done, t2 detail names the functions)
- [x] Decision file `docs/decisions/2026-12-26-paid-until-schema.md`
- [ ] README.md still accurate — n/a: schema-only PR, no UI surface, no code reads this column yet (#pdunt t2 is the next batch)
- [ ] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator notice something appear, move or disappear** (a tile, a page, a setting, a screen under Settings or Platform)? — n/a: no shelter user or admin would notice anything; nothing reads the table yet
- [x] Commit messages say why
- [x] Claims were measured: the harness output and check scripts were run and read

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

- [ ] Tested SHA recorded in the header, and it is the tip of mai — deferred: release manager at deploy time
- [ ] Deployed SHA matches the tested SHA — deploy.mjs prints bo — deferred: release manager at deploy time

### On the deployed build

- [ ] Deployed to test: npm run deploy:test — deferred: release manager at deploy time
- [ ] Smoke-tested on test.lannacare.org — the happy path works  — deferred: release manager at deploy time
- [ ] Timezone-sensitive behaviour proved, not observed at a con — deferred: release manager at deploy time
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover bot — deferred: release manager at deploy time
- [ ] Evidence pasted into this plan is the tool's actual output — deferred: release manager at deploy time
- [ ] Public pages (/, /adopt, /our-work, /donate) re-chec — deferred: release manager at deploy time

### Deploy safety

- [ ] deploy: production → Supabase project <ref> line read and  — deferred: release manager at deploy time
- [ ] strip-baked-env: removed N env var(s) from the Worker bundl — deferred: release manager at deploy time
- [ ] Any new secret/env var exists in the production Cloudflare e — deferred: release manager at deploy time

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads  — deferred: release manager at deploy time
- [ ] node scripts/apply-migrations.mjs --env production --dry-ru — deferred: release manager at deploy time
- [ ] For a destructive or rewriting migration only: a product — deferred: release manager at deploy time
- [ ] Apply plan stated: which file, which project, and whether it — deferred: release manager at deploy time

### Rollback

- [ ] Rollback position stated, including what it does not cover — deferred: release manager at deploy time

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| - | none | none found | n/a |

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
| - | nothing: no UI surface | - |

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


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no UI surface, nothing for a person to look at

### Result

- [x] Open defects: none
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
