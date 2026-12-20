
## Header

| | |
|---|---|
| Feature | Regional settings: country, tax, currency, time zone on the shelter (0589) |
| Backlog item | `docs/backlog.md` → `#regst` t1 |
| Branch / worktree | `claude/regional-settings` @ `C:\Development\Animal_Shelter_regional-settings` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:<.port>` |
| PR | see the PR |
| Tested by / date | Claude / 2026-12-20 |
| Carries a migration? | yes — `0589_shelter_region.sql` |
| Tested at SHA | `4b424e3f7` |

## 1. Scope and risk

- [x] Change is described in one sentence — a shelter's country, tax (name and rate apart), currency and time zone are recorded and set in the platform console; nothing reads them yet (`#regst` t1)
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/` — `0589_shelter_region.sql`, `supabase/harness/0589_shelter_region_harness.sql`, `src/lib/region.ts` (+test), `src/app/platform/{RegionForm,actions,page,ProductAdminPanel}`, en/th dictionaries, decision file, `docs/backlog-tasks.json`
- [x] Cards affected identified (the cards whose behaviour changes — no card: the write is `is_product_admin()` at aal2; shelter logins may only read their own region through `shelter_region()`; anon refused; Admin sees no change
- [x] Anything explicitly out of scope written down — making the app follow tax, currency or zone (`#regst` t2, t3, t6 to t8), receipts, `shelter_time_zone()`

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

- [x] `node scripts/worktree.mjs sync`  — origin/main merged cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates — run output below

```
ƒ Proxy (Middleware)

ƒ  (Dynamic)  server-rendered on demand


=== gates: build exited 0 after 342s

gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main` — 0589 against highest 0588; `check-migration-numbers` ok; the batch's only migration stream
- [x] `node scripts/apply-migrations — dev showed 1 pending (0589) before applying
- [x] `node scripts/apply-migrations — `ok` for 0589
- [x] Applied to dev  — applied to the dev project by `apply-migrations.mjs`
- [x] File is re-runnable  — columns added `if not exists` with defaults, constraint dropped then added, `create or replace`, trigger dropped then created
- [x] Existing rows still read correctly after the change  — every dev shelter read TH, VAT 7, THB, Asia/Bangkok after the apply (no shelter has a null region; `not null` columns)
- [x] Constraints and defaults exercised against real rows in a `begin; … rollback;` harness  — `0589_shelter_region_harness.sql` on dev (raises HARNESS OK): Thai defaults on a new shelter; product admin sets AU/GST/10/AUD; zone untouched; tax at zero kept, no tax stored as null; bad country, currency, rate, name-without-rate and bad zone refused in words; non-product-admin and anon cannot write; shelter A reads A's region and B reads B's; console list empty for a non-product-admin
- [ ] Down-migration written — n/a: additive; the undo (drop three functions, trigger, five columns) is written in the file header
- [x] Production apply plan stated for the release manager (which file, which project — `node scripts/apply-migrations.mjs --env production` bare, before or with the deploy; additive, nothing reads it yet so order does not matter

## 4. Functional checks

- [x] Happy path works end to end — driven with playwright-core on dev as a product administrator at aal2 on a disposable shelter: saved AU/GST/10/AUD and the row read back
- [x] Data persists  — read the row back from the database after the save
- [ ] Create / edit / delete all exercised  — n/a: edit only: the setting has no create or delete (every shelter has a region from birth)
- [ ] Empty state renders sensibly  — n/a: a region is never empty: columns are not null with defaults, tax null means no tax and shows a dash
- [x] Invalid input is rejected with a readable message — rate 150 gave the readable sentence on the form; the database refuses each bad value in words (harness)
- [x] Boundary cases checked (long text, zero, negative, missing optional fields — rate 0 kept as a tax, empty name and rate stored as no tax, 101 and -1 refused, 3-letter country and 4-letter currency refused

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

- [x] Every login above tested — product administrator at aal2 (driven), Admin, a login with no product-admin row, and anon (harness)
- [x] A login that should not have access is blocked server-side  — harness: the function and a direct update were refused for a non-product-admin and anon

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en — n/a: a product-administrator console screen is not in the shelter manual
- [x] Translatable strings go through the translation path — en and th dictionaries both gain the keys; `/th/platform` is not translated into Thai for the console, so the Thai strings are present but not seen on screen
- [x] Mobile viewport (375px) — no overflow — 390 px screenshot read: no overflow, controls reachable
- [ ] Browser console clean  — n/a: driven headless; console not recorded
- [ ] Network clean  — n/a: driven headless; the save and the page loaded without an error shown

## 6. Regression

- [x] The pages nearest the change still work  — the platform console loaded with all shelters and the Names form beside the new one
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts` — `ProductAdminPanel.tsx` and the dictionaries loaded in the driven console
- [ ] Every fault leaves a test. If this change fixes a fault — n/a: no fault fixed; new behaviour is covered by `src/lib/region.test.mjs` and the 0589 harness
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after sync

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` on this branch  — n/a: the story `#regst` stays open; its task t1 is ticked in `docs/backlog-tasks.json`, t2 and t3 unblocked, t7 rewritten
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug> — `docs/decisions/2026-12-20-regional-settings.md`
- [x] `README — nothing in it names these settings
- [ ] **Release notes.** Would a shelter user notice this change — n/a: only a product administrator sees the new form, nothing a shelter user or Admin sees changes, and the app does not use the values yet
- [x] Commit messages say why — yes
- [x] Claims in commit messages and `docs/decisions.md` were measured, not reasoned — the Thai-baseline claim was read back from dev rows, not reasoned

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

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — `deploy — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build — deferred: release manager
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour — n/a: no date logic touched: the zone is stored, nothing reads it
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change — n/a: no boundary logic; the rate check bounds (0, 100, 101, -1) are in the harness
- [x] Evidence pasted into this plan is the tool's actual output, unedited — the gates block is the script's own output
- [ ] Public pages (`/`, `/adopt`, `/our-work` — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output  — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [x] Does this PR contain both a migration and code that reads it? If yes — yes: the console reads the new functions, so the migration is applied to production before the deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean  — deferred: release manager
- [ ] For a destructive or rewriting migration only: a production backup exists and is fresh.  — n/a: additive columns with defaults, no backup gate
- [x] Apply plan stated: which file, which project — 0589 to the production project before the deploy

### Rollback

- [x] Rollback position stated, including what it does not cover — additive schema is safe to leave; app rollback does not need the migration undone; the form simply disappears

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

- [x] Everything in this checklist that could be verified without human eyes was run — gates, harness and the driven form were run
- [x] Nothing is ticked that was not actually executed — yes

Automated checks by: Claude  Date: 2026-12-20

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

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: nothing left for a person to look at beyond the release manager's section 8

Manual verification by: n/a: nothing for a person to look at beyond the release manager's pre-deploy section

### Result

- [x] Open defects are either fixed or explicitly accepted above — none found
- [x] Checklist pasted into the PR — in the PR body
- [ ] Handed to the production release manager — pending: the release manager reads it before deploy

Result: pass

Release manager acknowledgement: pending: the release manager signs at the pre-deploy pass
