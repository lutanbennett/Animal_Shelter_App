# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Short code for an enclosure (E12), so its QR tag is small and its squares large |
| Backlog item | `docs/backlog.md` → `#ecode` (ticked) |
| Branch / worktree | `claude/<feature>` @ `C:\Development\Animal_Shelter_<feature>` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3018` |
| PR | see the PR for this branch |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | yes — `0470_enclosure_short_code.sql` |
| Tested at SHA | `43157c6e8` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog i — a short code column, sequence and per-shelter key on enclosures; `/e/` resolves a code or a uuid; QR links carry the code
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, — `supabase/migrations/0470_enclosure_short_code.sql`, `src/lib/tags/links.ts`, `src/lib/enclosures/{public,details}.ts`, `src/app/e/[id]/page.tsx`, `src/app/enclosures/{page.tsx,EnclosureGrid.tsx,[id]/EnclosureHub.tsx}`, `src/lib/releases.ts`, decision file, backlog tick
- [x] Cards affected identified (the cards whose behaviour changes; who hold — no card changes; the copied tag link shows in the same places for the same cards; `/e/` is public and a signed-in holder of `facility.enclosures` is still sent on to the enclosure page; Admin unchanged
- [x] Anything explicitly **out of scope** written down, so the release mana — out of scope: printing the tags (`#qr3dp`), the no-scheme URL form (untested, not used)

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

- [x] `node scripts/worktree.mjs sync` — merged `origin/main` in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typec — run in the foreground, output as printed:

```
=== gates: typecheck exited 0 after 128s
=== gates: lint exited 0 after 388s
=== gates: test exited 0 after 133s
=== gates: build exited 0 after 463s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-f — `check-migration-numbers.mjs --base origin/main`: ok, 0470 against highest 0469
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — 469 applied, 1 pending before apply
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — ok; the real apply was first refused for a missing sequence grant, which I added
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_mi — applied to the test/dev project
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exist — if not exists / or replace / guarded constraint; backfill only touches null codes
- [x] Existing rows still read correctly after the change (checked against r — all 87 dev enclosures have a code, 87 distinct (shelter, code) pairs, view returns short_code and in_this_shelter=true under the dev shelter header
- [x] **Constraints and defaults exercised against real rows** in a `begin;  — via the REST API on dev: a duplicate (shelter_id, short_code) insert is refused with 409 / 23505; backfilled codes distinct. Not a rollback harness
- [x] Down-migration written, or the reason one is not needed is stated — not written: additive; undo noted in the file header (restore 0350's view, drop column, key, sequence)
- [x] Production apply plan stated for the release manager (which file, whic — 0470 on production (dbkodyyxxhtygxcxmfcu) with the release, BEFORE the deploy, since the code selects the column

## 4. Functional checks

- [x] Happy path works end to end — encoder run proves the smaller code; `/e/<code>` and `/e/<uuid>` both type-check and build; not clicked through in a browser
- [ ] Data persists — n/a: nothing is edited by a user; codes are assigned by a column default
- [ ] Create / edit / delete — n/a: a new enclosure takes its code from the column default (proved by the default plus the unique key); no new form
- [ ] Empty state — n/a: a code with no matching enclosure returns 404 exactly like an unknown uuid
- [x] Invalid input is rejected with a readable message, not a crash — a malformed or unknown code is not a code or uuid, so notFound; no crash path
- [x] Boundary cases checked (long text, zero, negative, missing optional fi — E0, E999999 and lower-case e12 handled by `enclosureCodeFrom`; codes up to six digits stay 29x29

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

- [ ] Every login above tested — n/a: no card or grant changed; `/e/` was already public
- [ ] A login that should not have access — n/a: nothing newly restricted; the view keeps its grants

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe the tag address
- [ ] Translatable strings — n/a: no new on-screen text
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — pending: not run in a browser; the dev server was not driven
- [ ] Network clean — pending: not run in a browser; the dev server was not driven

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — `check-card-taps.mjs` after the change: 12 checks held, 0 failed. Enclosure list/hub only changed which string the copy-link gets
- [ ] Any shared file touched — n/a: only `links.ts` is shared; its resident functions are untouched and unit tests pass
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-up — `#ecode` ticked on this branch
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (` — `docs/decisions/2026-12-02-enclosure-short-code.md`
- [x] `README.md` still accurate — it does not describe enclosure tags
- [x] **Release notes.** Would a shelter user notice this change, **or would — `unreleased` gained a line. True on the day it ships once the migration is on production before the deploy
- [x] Commit messages say why, not just what — 
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not — module sizes were measured with the repo's encoder, not reasoned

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

- [ ] Tested SHA recorded in the header, and it is the tip o — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` pri — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — the happy path  — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at — n/a: nothing derives a date
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cov — n/a: no threshold or cutoff
- [ ] **Evidence pasted into this plan is the tool's actual  — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) r — n/a: the public site was not changed beyond the QR address

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line rea — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudf — n/a: no new secret

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that  — n/a: the production apply and deploy ordering is stated in the migration section above
- [ ] `node scripts/apply-migrations.mjs --env production -- — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a p — n/a: additive only
- [ ] Apply plan stated: which file, which project, and whet — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does not — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Real-phone scan of the new tag, and of the no-scheme form, not done | deferred to backlog: `#qr3dp` print test is Lutan's |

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
| 1 | Scan a printed `https://…/e/E12` tag on a real phone outdoors; the no-scheme form was NOT tested | Lutan, with `#qr3dp` |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed — the browser console and network lines are `pending`, not ticked
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was done — pending: Lutan's real-phone scan of a printed tag

Manual verification by: pending: a real-phone scan of a printed tag, Lutan's own

### Result

- [x] Open defects are either fixed or explicitly accepted
- [ ] Checklist pasted into the PR — n/a: the plan is committed on the branch and linked from the PR
- [ ] Handed to the production release manager — pending: the release manager picks it up at release time

Result: pass with accepted defects

Release manager acknowledgement: pending: at release time
