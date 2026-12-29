# Feature test plan


---

## Header

| | |
|---|---|
| Feature | The dead Drive link check works in parts and finishes (#stkjb t2) |
| Backlog item | `docs/backlog.md` → #stkjb |
| Branch / worktree | `claude/stkjb-parts` @ `C:\Development\Animal_Shelter_stkjb-parts` |
| Dev server | n/a: cron route, driven by a script |
| PR | the PR this file is in (schema was #2940) |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no (0666 merged in #2940) |
| Tested at SHA | d49984a47 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the check asks what each tick's budget covers, saves its place and records one result when the pass ends
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): `src/lib/drive-links/run.ts`, its test, `worker/index.mjs` (drive-links stage only), `src/lib/releases.ts`
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the sig: card `drive_links` (files.dead_links) sees results appear; no grant changes
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised: out of scope: the Drive links page, other cron jobs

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

- [x] `node scripts/worktree.mjs sync`: merged cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`: run output below

```
=== gates: typecheck exited 0 after 17s
=== gates: lint exited 0 after 145s
=== gates: test exited 0 after 109s
=== gates: build exited 0 after 138s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration in this PR
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration in this PR
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [x] Production apply plan stated for the release manager (which file, which project, when): 0666 must be applied to production before this deploys

## 4. Functional checks

- [x] Happy path works end to end: dev, real route code, 6-request budget: 305 ids in 4 calls (100, 200, 300, 305), 48 dead, then nothing due
- [x] Data persists: result row in `drive_link_checks` (ids_asked 305) and no progress row afterwards
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no screen changed
- [x] Empty state renders sensibly (no rows yet): shelters with no ids record 0 and move on (21 on dev)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no screen changed
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates): unit tests: budget too small, batches capped, ids not reached, refused account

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
| n/a | | no screen or access change | |

- [ ] Every login above tested — n/a: no screen changed
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no screen changed

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no screen changed
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no screen changed
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no screen changed
- [ ] Mobile viewport (375px) — n/a: no screen changed
- [ ] Browser console clean — n/a: no screen changed
- [ ] Network clean — n/a: no screen changed

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked): `worker/*.test.mjs` pass, including the scheduled dispatch; no page changed
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page: `releases.ts` adds one note; build and tests pass
- [x] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails without the fix is in this PR (a unit test in `src: `src/lib/drive-links/run.test.mjs` (resume, carry-over, budget)
- [x] Nothing merged from `main` during `sync` was broken by this branch: gates run after the sync

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: #stkjb t2 is done only when production shows a result; its detail says so
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`): `docs/decisions/2026-12-30-drive-link-check-in-parts.md`
- [x] `README.md` still accurate: nothing in README describes this
- [x] **Release notes.**: one line in `unreleased`, for the `drive_links` card
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and thi: the dev figures are from the run; the production tick count is labelled an estimate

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: production release manager
- [ ] Deployed SHA matches the tested SHA — deferred: production release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: production release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: production release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "toda — deferred: production release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: production release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement ra — deferred: production release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: production release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production — deferred: production release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: production release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: production release manager

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ord: 0666 (#2940) applied to production before this deploys
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: production release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: additive only
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: production release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover — deferred: production release manager

## Defects found

None.

## Left for manual verification

Empty: production's first full result is read after the release, by the planner.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.6)  Date: 2026-12-30

### Manual verification


- [x] The manual list above is empty, or every item in it was checked by a person: the manual list is empty

Manual verification by: n/a: no screen changed

### Result

- [x] Open defects are either fixed or explicitly accepted above: no defects
- [x] Checklist pasted into the PR: in the PR
- [ ] Handed to the production release manager — pending: release pre-deploy pass

Result: pass

Release manager acknowledgement: pending: release pre-deploy pass
