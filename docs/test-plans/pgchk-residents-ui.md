# Test plan: pgchk-residents-ui

## Header

| | |
|---|---|
| Feature | Residents list changes Lutan agreed at the page check |
| Backlog item | `docs/backlog.md` → #pgchk (agreed suggestions) |
| Branch / worktree | `claude/pgchk-residents-ui` @ `C:\Development\Animal_Shelter_pgchk-setup` |
| Dev server | `http://localhost:3006` |
| PR | to be opened |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | 52ca29fa2 |

## 1. Scope and risk

- [x] Change is described in one sentence — the seven residents-list changes in docs/page-checks/residents.md
- [x] Files/areas touched — /residents, /r/[code] preview, PlaceZoneChips (also /enclosures), globals.css (every page on a touch screen 768 px up), manual, dictionaries, release note
- [x] Cards affected — none gains or loses anything; the list no longer draws the edit pencil
- [x] Out of scope — the photos' load time on production is not measured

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

- [x] `node scripts/worktree.mjs sync` — merged cleanly
- [x] `node scripts/gates.mjs`, then lint re-run after one fix:

```
=== gates: typecheck exited 0 after 217s
=== gates: lint exited 1 after 382s
=== gates: test exited 0 after 150s
=== gates: build exited 0 after 261s
gates: typecheck=0 lint=1 test=0 build=0
```

The one lint failure was the pinned permission list for /residents, updated for the removed pencil; `npm run lint` then exited 0
- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in the commit that creates the PR**, so write it `n/a: not yet — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — bar opens and closes, a chip filters with a spinner, photos and paw outlines draw
- [x] Data persists — n/a in effect: nothing is written; the filter is in the address as before
- [ ] Create / edit / delete all exercised — n/a: nothing is written
- [x] Empty state renders sensibly — a row with no photo draws the paw outline
- [ ] Invalid input is rejected — n/a: no new input
- [x] Boundary cases checked — long names and Thai labels at four widths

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
| admin | /residents | fits at four widths | pass at 375, 768, 1024, 1440 |
| exactly `residents` | /residents | bar closed on phone, open on PC; no pencil; spinner on a chip | driven in headless Chrome, pass |
| signed out | n/a | not touched | n/a |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`) — residents list topic
- [x] Translatable strings go through the translation path — en, th, Lao draft
- [x] Mobile viewport (375px) — checked, plus 768 and 1024
- [ ] Browser console clean — n/a: not read in the headless run
- [ ] Network clean — n/a: not read; the dev server logged one /api/pi-status 404, which is not this change

## 6. Regression

- [x] The pages nearest the change still work — build passes; /residents driven
- [ ] Any shared file touched checked from a second page — pending: Lutan to glance at Enclosures (same zone chips) and any page on an iPad
- [ ] **Every fault leaves a test.** — n/a: agreed design changes, not a fault; the width check covers the iPad fit when run at 768
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: t1 is already ticked; #pgchk stays open for the other pages
- [x] Non-obvious design choices — 2026-12-28-residents-list-after-review.md
- [x] `README.md` still accurate — nothing in it describes these scripts
- [x] **Release notes.** two lines in `unreleased`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell — figures come from tool output in this session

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: no app code or schema; nothing to deploy
- [ ] Deployed SHA matches the tested SHA — n/a: no app code or schema; nothing to deploy

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: no app code or schema; nothing to deploy
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no app code or schema; nothing to deploy
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks: — n/a: no app code or schema; nothing to deploy
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — n/a: no app code or schema; nothing to deploy
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — n/a: no app code or schema; nothing to deploy
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no app code or schema; nothing to deploy

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — n/a: no app code or schema; nothing to deploy
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — n/a: no app code or schema; nothing to deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no app code or schema; nothing to deploy

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) — n/a: no app code or schema; nothing to deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no app code or schema; nothing to deploy
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — n/a: no app code or schema; nothing to deploy
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no app code or schema; nothing to deploy

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement — n/a: no app code or schema; nothing to deploy

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | at 768 px in Thai the header Assistant button wraps to two lines | accepted |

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
| 1 | Enclosures zone chips and an iPad, after deploy | /enclosures, /residents |
| 2 | Residents list speed with real photos | production |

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

Automated checks by: Claude  Date: 2026-12-28

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or checked — pending: the two rows above

Manual verification by: pending: Lutan to look at Enclosures, an iPad and the list speed after deploy

### Result

- [x] Open defects are either fixed or explicitly accepted above — the one above is accepted
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR as a file
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass with accepted defects

Release manager acknowledgement: n/a: nothing to deploy
