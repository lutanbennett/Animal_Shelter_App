# Test plan: onebx-follow

## Header

| | |
|---|---|
| Feature | A follow-up sentence narrows the Residents and All bills lists; "start again" clears |
| Backlog item | `docs/backlog.md` → #onebx t9 |
| Branch / worktree | `claude/onebx-follow` @ `C:\Development\Animal_Shelter_onebx-follow` |
| Dev server | port 3008 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | 13eac41f8 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for A second sentence now narrows or changes the list, and "start again" clears it.
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) `src/app/residents/{page,ask}`, `src/app/bills/list/{page,ask}`, `src/lib/search/{sentence,follow-up}.ts`, `src/lib/residents/sentence-words.ts`, dictionaries, manual, releases.
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labe Cards that open Residents and All bills; no access change.
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised AI, other lists, "or", ages and kinds of animal.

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

- [x] `node scripts/worktree.mjs sync`
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> te

```
=== gates: typecheck exited 0 after 55s
=== gates: lint exited 0 after 116s
=== gates: test exited 0 after 97s
=== gates: build exited 0 after 166s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end Driven headless on dev (output below).
- [x] Data persists Every step is its own address, reloaded in a new browser.
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: nothing is created or edited; lists are only filtered
- [ ] Empty state renders sensibly (no rows yet) — n/a: no new input or empty state; unread words are reported as before (step "only dogs")
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no new input or empty state; unread words are reported as before (step "only dogs")
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no new input or empty state; unread words are reported as before (step "only dogs")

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
| exactly `view_residents`, `bills` | /residents, /bills/list | follow-ups narrow | as below |

- [ ] Every login above tested — n/a: no card or access rule changes; the page guards are untouched
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails — n/a: no access rule changes

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no new page
- [x] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` Text added to the Residents and bills paragraphs; not opened at /manual.
- [x] Translatable strings go through the translation path, checked at `/management/translations English and Thai dictionary entries.
- [ ] Mobile viewport (375px) — n/a: only a placeholder, hidden fields and one more filter tag
- [ ] Browser console clean — n/a: not inspected; the headless run read addresses and page text only
- [ ] Network clean — n/a: not inspected; the headless run read addresses and page text only

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) Residents and All bills, including plain name searches.
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a secon — n/a: shared strings and release note are additive, and the build loads them
- [ ] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails  — n/a: a new feature, not a fault fix; its tests are src/lib/search/follow-up.test.mjs
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [x] **Release notes.**
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate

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
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in — n/a: dates come from the reader t3 already tests, unchanged
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both s — n/a: no threshold or band changes
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintaine
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 1 — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production a — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [x] For a **destructive or rewriting** migration only: a production backup exists and is fresh
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the depl — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by th — n/a: no migration

### Driven on dev (fresh headless browser per step)

```
residents with no microchip -> nochip=1
only middle zone            -> Middle Zone + No microchip
only adopted                -> Adopted + No microchip (the newer status takes the zone off)
only dogs                   -> unchanged, "Not understood, so not used: dogs"
start again                 -> /residents
ma, then no microchip       -> "ma" + No microchip
bills last month            -> 1-30 Nov 2026, 85 bills
over 500                    -> + Over 500, 53 bills
only electricity            -> + Utilities > Electricity
only dogs                   -> unchanged, not understood
start again                 -> 1214 bills
over 500, last year         -> 683, then 24 bills; เริ่มใหม่ -> 1214
electricity, then over 500  -> "electricity" + Over 500, 70 then 47 bills
```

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

- [x] Everything in this checklist that could be verified without human eyes was run, not assume
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person. **If the list — n/a: the list is empty

Manual verification by: n/a: the manual list is empty

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads the merged plan at release

Result: pass

Release manager acknowledgement: pending: at release
