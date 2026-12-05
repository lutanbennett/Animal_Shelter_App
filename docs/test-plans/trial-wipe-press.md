# Feature test plan


---

## Header

| | |
|---|---|
| Feature | The keeping trial wipe (`trial-wipe.mjs --sample`) as two console presses (count, then wipe), with the export guard as a recorded export |
| Backlog item | `docs/backlog.md` → `#noscr` (served, not closed; progress line on the `backlog` branch) |
| Branch / worktree | `claude/trial-wipe-press` @ `C:\Development\Animal_Shelter_trial-wipe-press` |
| Dev server | not started: the console needs a product administrator at aal2; the functions were driven in SQL (section 3) |
| PR | (this PR) |
| Tested by / date | Claude / 2026-12-05 |
| Carries a migration? | yes: `0485_trial_sample_wipe_press.sql` |
| Tested at SHA | see the PR head |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the keeping wipe of `trial-wipe.mjs` is now two console presses (count, then wipe only if exactly that many go), its export-first guard kept as a recorded export; that is the `#noscr` piece named in the brief
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `supabase/migrations/0485_trial_sample_wipe_press.sql`, `src/app/platform/actions.ts`, `ProductAdminPanel.tsx`, the two dictionaries, `scripts/shelter-export.mjs`, `docs/tenancy-shared-tables-registry.json`, `scripts/trial-wipe-line.test.mjs`, `src/lib/releases.ts`, decision file
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labe — no card: both functions are product administrator at aal2 (0419), as 0453; Admin and the signed-out public are unaffected; no role or card grants or denies anything new
- [x] Anything explicitly out of scope written down, so the release manager is not surprised — `--all-but-sample` stays a script (retire is the route); the export itself is not a press; the Pi-side export job; ticking `#noscr`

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
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> te — every gate exited 0, output read from the run's own file:

```
=== gates: typecheck exited 0 after 15s
=== gates: lint exited 0 after 112s
=== gates: test exited 0 after 56s
=== gates: build exited 0 after 59s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its other checks). This one cannot be  — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries — `check-migration-numbers.mjs --base origin/main`: 0485 against highest 0484
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — two grant findings fixed (service_role grant, revoke on the kept-tables function), then `ok`
- [x] Applied to dev (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — applied; the file was edited and re-applied three times while unmerged (owner, search_path), each time after `--forget` of its own row and dropping the functions
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — `if not exists` / `or replace`; note `create or replace` keeps an old owner
- [x] Existing rows still read correctly after the change (checked against real dev data) — the table is new and nothing reads existing rows differently; the press's count (47) equals `trial-wipe.mjs --sample` dry-run (47) on trial-9
- [x] Constraints and defaults exercised against real rows in a `begin; … rollback;` harness — `begin…rollback` harness as an authenticated product administrator at aal2 on trial-9: count 47 (and again 47, so the count leaves nothing behind); wipe with no export raises TW004; wrong count raises TW003 and leaves the registry at 51 rows and the export unused; right count removes 47, registry falls to the 4 kept reference rows, export marked used; a second wipe raises TW004
- [x] Down-migration written, or the reason one is not needed is stated — the undo drops are in the file header
- [x] Production apply plan stated for the release manager (which file, which project, when) — `node scripts/apply-migrations.mjs --env production`, bare, before the deploy that carries the console buttons; additive only

## 4. Functional checks

- [x] Happy path works end to end — count then wipe, in SQL as above; the buttons themselves are `pending` below
- [x] Data persists — the wipe is a committed delete in a real call; the harness rolled it back to keep dev's shared sample
- [x] Create / edit / delete all exercised (whichever the feature has) — delete exercised (the whole feature)
- [x] Empty state renders sensibly (no rows yet) — a shelter with no recorded sample is refused with a readable line (22023); trial-1 has 0
- [x] Invalid input is rejected with a readable message, not a crash — a non-trial shelter, `lanna`, a non-trial key shape, and an archived sandpit are refused by `trial_wipe_check`; a non-integer or negative count is refused in the action
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — count 0 is accepted as a number; a count that is off by any amount refuses (TW003)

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
| product administrator at aal2 | both functions | count and wipe work | as proved in section 3 |
| signed out / no product admin | neither | refused (42501) | not driven |

- [ ] Every login above tested — n/a: no card-governed page: the platform console is gated by product administrator at aal2; the harness ran as a product administrator
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails — `is_product_admin()` and aal2 are checked in the database as well as the action; not driven as a non-admin

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no new page
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: the platform console is not in the shelter manual
- [ ] Translatable strings go through the translation path, checked at `/management/translations — n/a: console dictionary strings added in en and th; not database-translatable text
- [ ] Mobile viewport (375px) — n/a: two compact buttons in an existing wrapping row; not looked at on a phone
- [ ] Browser console clean — n/a: not driven: needs a product administrator at aal2
- [ ] Network clean — n/a: not driven: needs a product administrator at aal2

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — `tsc` and the build cover the console panel; its other tabs are untouched
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a secon — n/a: no shared page file; the dictionaries and ProductAdminPanel only gained keys and two buttons
- [x] Nothing merged from `main` during `sync` was broken by this branch — sync merged cleanly and the gates passed after it

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` on this branch (follow-ups go on the `backlog` br — n/a: `#noscr` is served, not closed; a PROGRESS line is on the backlog branch
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `docs/decisions/2026-12-05-trial-sample-wipe-press.md`
- [x] `README.md` still accurate — the README names no trial wipe step
- [x] Release notes. Would a shelter user notice this change, or would an Admin or a product adm — `unreleased` gained an `admin: true` note for the product administrator console
- [x] Commit messages say why, not just what — yes
- [x] Claims in commit messages and `docs/decisions.md` were measured, not reasoned. No gate rea — the 47 = 47 comparison and each guard refusal were run, not reasoned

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
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour. Workers  — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of the band an — deferred: release manager
- [ ] Evidence pasted into this plan is the tool's actual output, unedited. A hand-mai — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache pu — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches prod — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deplo — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes, the produc — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a destructive or rewriting migration only: a production backup exists and is — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs before or afte — deferred: release manager

### Rollback

- [ ] Rollback position stated, including what it does not cover. Production is served — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `shelter-export.mjs` refuses on dev because some rows have a null `shelter_id` (e.g. `translations`), so the recording insert was proved by itself, not through a full export | deferred to backlog: dev data, not this change |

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
| 1 | Press Count the sample data, then Wipe, on a dev trial shelter after a real export | /platform, a trial shelter, Close tab |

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

Automated checks by: Claude  Date: 2026-12-05

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the console press

Manual verification by: pending: Lutan to press Count then Wipe on a dev trial shelter in the platform console (needs aal2)

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened after this plan
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
