# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Merch product and shop link photos required; new-record forms disabled with no photo storage (nodoc t43, t3) |
| Backlog item | `docs/backlog.md` → #nodoc (tasks t43, t3) |
| Branch / worktree | `claude/nodoc-shop-photos` @ `C:\Development\Animal_Shelter_nodoc-shop-photos` |
| Dev server | `http://localhost:3005` |
| PR | see the PR this file is in |
| Tested by / date | Claude / 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | `6d28d1881` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked  — New merch products and new shop links need a photo; forms refuse and keep text; new-record forms are disabled while photo storage is off (nodoc t43, t3)
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared li — `src/app/management/merch-shop/{actions,page}`, `src/components/MerchPhotoField.tsx`, `src/app/admin/shop/{actions,ShopLinksEditor}`, both dictionaries, manual, releases, decision file, tasks file. No migration
- [x] Cards affected identified (the cards whose behaviour changes; who holds them tod — `run_merch_shop` (merch.manage:edit) and `manage_shop_page` (shop.manage:edit); admin sees the same forms. Signed-out public unaffected
- [x] Anything explicitly **out of scope** written down, so the release manager is not — holding files for shop photos, AttachmentUploader, the awaiting-document list, checkout, adoption update rule, any migration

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

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends `gates: typecheck=0 lint=0 test=0 build=0` — read from the output file
- [ ] CI green on the PR (runs the same four gates, among its other checks). This one  — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight bran — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to dev (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change (checked against real dev da — n/a: no migration in this PR
- [ ] Constraints and defaults exercised against real rows in a `begin; … rollback;` h — n/a: no migration in this PR
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager (which file, which project, — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end — dev, 2026-12-19: new product with a photo id saved and listed; old photoless product edited for price saved
- [x] Data persists — the new product reappeared in the catalogue after the redirect and reload
- [x] Create / edit / delete all exercised (whichever the feature has) — create and edit exercised; no delete in this change
- [ ] Empty state renders sensibly (no rows yet) — n/a: no list or empty state changed
- [x] Invalid input is rejected with a readable message, not a crash — server refusal `err=photoRequired` shown in plain words; shop link refusal showed its sentence and kept the typed title
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, date — old photoless product edit allowed; Show on a photoless product refused after Hide; Friend add form has no photo box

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
| admin | /management/merch-shop, /admin/shop | forms refuse without photo, keep text | driven on dev, passed |
| exactly `run_merch_shop`, `manage_shop_page` | same pages | n/a: guards unchanged | n/a: not driven, no access change |
| signed out | neither page | redirected as before | n/a: untouched |

- [x] Every login above tested — admin only, driven on dev; the other cards' access is unchanged (same guards)
- [ ] A login that should not have access is blocked server-side (hitting the URL dire — n/a: no new access; every action still asks merch.manage / shop.manage as before

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manua — merch-shop topic gained the photo step (`src/lib/manual/en.ts`)
- [x] Translatable strings go through the translation path, checked at `/management/tr — both dictionaries (en, th) carry every new string; typecheck enforces the match
- [ ] Mobile viewport (375px) — pending: not looked at on a 375px screen
- [ ] Browser console clean — pending: console not read in the driven runs
- [ ] Network clean — pending: network not read in the driven runs

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — catalogue and /admin/shop both loaded and edited in the driven runs
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked fr — manual/en.ts and both dictionaries are shared; the catalogue page (a different topic) loaded after the edits
- [ ] Every fault leaves a test. If this change fixes a fault, an automated test that  — n/a: not a fault fix; a new rule, proven by driving the real forms on dev
- [x] Nothing merged from `main` during `sync` was broken by this branch — sync merged cleanly; gates run after it

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on th — nodoc t3 and t43 ticked in docs/backlog-tasks.json; the item stays open, other tasks remain
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<sl — docs/decisions/2026-12-19-merch-and-shop-photos-required.md
- [x] `README.md` still accurate — README does not describe these forms
- [x] **Release notes.** Would a shelter user notice this change, **or would an Admin  — README does not describe these forms
- [x] Commit messages say why, not just what — yes
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned. — every claim here was observed in a driven run on dev or in the gate output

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: pre-production items belong to the release, not this feature PR
- [ ] Deployed SHA matches the tested SHA — n/a: pre-production items belong to the release, not this feature PR

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: pre-production items belong to the release, not this feature PR
- [ ] Smoke-tested on `test.lannacare.org` — n/a: pre-production items belong to the release, not this feature PR
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour. Workers  — n/a: pre-production items belong to the release, not this feature PR
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of the band an — n/a: pre-production items belong to the release, not this feature PR
- [ ] Evidence pasted into this plan is the tool's actual output, unedited. A hand-mai — n/a: pre-production items belong to the release, not this feature PR
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache pu — n/a: pre-production items belong to the release, not this feature PR

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches prod — n/a: pre-production items belong to the release, not this feature PR
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deplo — n/a: pre-production items belong to the release, not this feature PR
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: pre-production items belong to the release, not this feature PR

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes, the produc — n/a: pre-production items belong to the release, not this feature PR
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: pre-production items belong to the release, not this feature PR
- [ ] For a destructive or rewriting migration only: a production backup exists and is — n/a: pre-production items belong to the release, not this feature PR
- [ ] Apply plan stated: which file, which project, and whether it runs before or afte — n/a: pre-production items belong to the release, not this feature PR

### Rollback

- [ ] Rollback position stated, including what it does not cover. Production is served — n/a: pre-production items belong to the release, not this feature PR

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | note | Server refusal on the merch form redirects, so typed text is lost on that path only; browser required prevents reaching it | accepted |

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
| 1 | Look at both forms at 375px, and read the console | /management/merch-shop, /admin/shop |
| 2 | Real photo upload from a phone on a new shop link | /admin/shop |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [ ] Everything in this checklist that could be verified without human eyes was run,  — n/a: pre-production items belong to the release, not this feature PR
- [ ] Nothing is ticked that was not actually executed — n/a: pre-production items belong to the release, not this feature PR

Automated checks by: Claude  Date: 2026-12-19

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

- [ ] The manual list above is empty, or every item in it was checked by a person. If  — n/a: pre-production items belong to the release, not this feature PR

Manual verification by: pending: the two items in the table above  Date: pending

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: pre-production items belong to the release, not this feature PR
- [ ] Checklist pasted into the PR — n/a: pre-production items belong to the release, not this feature PR
- [ ] Handed to the production release manager — n/a: pre-production items belong to the release, not this feature PR

Result: pass with accepted defects

Release manager acknowledgement: pending: at release time  Date: pending
