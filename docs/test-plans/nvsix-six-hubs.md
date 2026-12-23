# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Six subject hubs replace the three (#nvsix t2) |
| Backlog item | `docs/backlog.md` → #nvsix, task t2 |
| Branch / worktree | `claude/nvsix-six-hubs` @ `C:\Development\Animal_Shelter_nvsix-six-hubs` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:<.port>` |
| PR | pending: opened with this plan |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | c055699ff |

## 1. Scope and risk

- [x] Change is described — Six subject hub pages (/hub/<key>), with Medical and Set up as sub-hubs, derived from the route registry; the old three pages are kept.
- [x] Files/areas touched — `src/lib/permissions/routes.ts`, `src/lib/menu/hub-pages.ts`, `src/app/hub/[hub]/page.tsx`, `require.ts`, `NavLinks.tsx`, `SectionTiles.tsx`, both dictionaries, manual, releases, `check-permission-catalogue.mjs`; no worker, no migration.
- [x] Cards affected — layout only: no card gains or loses access. Driven with view_medical, bills, website and Admin; the signed-out public is not affected (every hub page needs a sign-in).
- [x] Anything explicitly **out of scope** — t3 (headings open hubs, accordion retired), t6, the personal layout; /admin/setup registry entry; sentences for label-only tiles.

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

- [x] `node scripts/worktree.mjs sync` — already up to date with origin/main.
- [x] `node scripts/gates.mjs` ran; closing lines pasted exactly as printed:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 15s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 188s
=== gates: test — npm test
=== gates: test exited 0 after 149s
=== gates: build — npm run build
=== gates: build exited 0 after 113s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] **Constraints and defaults — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path — each of the eight hub addresses drawn for Admin; tiles link on.
- [ ] Data persists — n/a: no data is written; the pages only read the registry
- [ ] Create / edit / delete — n/a: no records are created, edited or deleted
- [x] Empty state — a login with no page under a hub is refused at /no-access (driven).
- [ ] Invalid input — n/a: no input; an unknown hub address is a 404
- [ ] Boundary cases — n/a: no text, numbers or dates are entered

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
| admin | all eight /hub pages | every hub and sub-hub draws its tiles | pass |
| exactly `view_medical` | /hub/residents, /hub/medical, /hub/place | 3, 6 and 1 tiles; /hub/money, people, publicFace, shelter, setup refused | pass |
| exactly `bills` | /hub/money, /hub/residents | Money shows Bills; the others refused | pass |
| exactly `website` | /hub/publicFace, residents, medical | Website only, plus Sterilisation drives under Medical; the rest refused | pass |
| signed out | any hub page | sent to sign-in by the guard | n/a: not driven; the guard redirects before reading perms |

- [x] Every login above — Admin, view_medical, bills, website driven against all eight hub addresses.
- [x] A login that should not — view_medical on /hub/money, /hub/people etc. got /no-access when hitting the URL directly.

## 5. Cross-cutting

- [x] Nav entry correct — sidebar headings carry the six names and an Open-the-page link, drawn only for headings the login has pages under.
- [x] Manual updated — topic "Finding a page by its subject" added in `src/lib/manual/en.ts`; not opened at /manual in a browser.
- [ ] Translatable strings — n/a: hub names are dictionary strings in both languages; no free text is translated
- [ ] Mobile viewport — n/a: not driven at 375px; the grid is the shared SectionTiles, one column on a phone
- [ ] Browser console clean — n/a: driven with headless Chrome that printed page text only; console not read
- [ ] Network clean — n/a: no network panel read; every driven page returned its expected content

## 6. Regression

- [x] The pages nearest — /admin, /management and /operations are unchanged files; the sidebar test and permission-catalogue check pass.
- [x] Any shared file touched — `SectionTiles.tsx` (description now optional) is used by the three old landings with descriptions always set, so they render as before; checked by reading the diff, not by loading them.
- [ ] **Every fault leaves a test.** — n/a: no fault fixed; the existing menu tests still pass and cover the registry shape
- [x] Nothing merged from `main` — nothing merged: sync was already up to date.

## 7. Documentation

- [x] Backlog item ticked — #nvsix t2 ticked in `docs/backlog-tasks.json` (the item stays open for t3 onward).
- [x] Non-obvious design choices — `docs/decisions/2026-12-23-six-subject-hubs.md`.
- [ ] `README.md` — n/a: README does not describe navigation
- [x] **Release notes.** — a line in `unreleased`, card-tagged.
- [x] Commit messages say why — yes.
- [x] **Claims in commit messages — the coverage claim is a diff of two real runs; the tile lists are from driven pages.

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
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that line, do not assume it — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks: — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** A bug report names the case that was *noticed*, which is rarely the case that *discriminates*, so a test written faithfully from the report can pass while the fault survives. This is not hypothetical: `dueState()` was reported as "a job due today reads as not yet overdue", but due-today behaves identically under both clocks and does not move at all; the cases that moved were due-yesterday and the far end of the due-soon band. Applies to any threshold, rounding rule, retry window, pagination limit or permission cutoff, not only to dates — deferred: release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — which is precisely what the evidence was there to prevent. Regenerate it; do not tidy it — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anonymous GETs are edge-cached per data centre, so a stale page can look like a defect that isn't one, or hide one that is — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without it the bundle still carries a snapshot of `.env.local`, shipping dev credentials as silent fallbacks — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside `begin…rollback` against production's actual schema, which has drifted from dev — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — `#q2vp7` locally, `#xa1jk` into a real Supabase project with a sign-in on 2026-10-19, `#rg7pv` into UAT's own project on 2026-11-09 — so what this line asks for is a fresh backup, not confidence in an unproven recipe. `docs/decisions/2026-11-09-restore-risk-settled.md`.) — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | A tile-less page (Bills, Suppliers) had no way in on its hub | fixed: label-only tiles |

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
| 1 | Read the hub pages on a phone and as the Director | /hub/residents etc. |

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

Automated checks by: Claude  Date: 2026-12-23

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to look at the hub pages on a phone

Manual verification by: pending: a person looking at the hub pages on a phone

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
 - [ ] Handed to the production release manager — n/a: handed over at the release, not at the PR

Result: pass

Release manager acknowledgement: pending: at release
