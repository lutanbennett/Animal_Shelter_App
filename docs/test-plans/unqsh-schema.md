# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Diet type name, live community place name and exchange-rate key unique per shelter |
| Backlog item | `docs/backlog.md` → #unqsh t1 |
| Branch / worktree | `claude/unqsh-schema` @ `C:\Development\Animal_Shelter_unqsh-schema` |
| Dev server | not started: no screen changes |
| PR | opened from this commit |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | yes, `0656` |
| Tested at SHA | d7d28ca24 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `supabase/migrations/0656`, `supabase/harness/unqsh_names_per_shelter.sql`, `worker/uat-refresh-plan.mjs`, docs
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: no card behaviour changes
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — out of scope: microchip and merch order numbers stay global; no app screen changes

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
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates:

```
=== gates: typecheck exited 0 after 126s
=== gates: lint exited 0 after 201s
=== gates: test exited 0 after 178s
=== gates: build exited 0 after 531s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its other checks). — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — 0656 after 0655; this batch holds one migration
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: applied directly to dev; a single re-runnable index file with no dependency on another pending file
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — every statement is drop-if-exists then create
- [x] Existing rows still read correctly after the change (checked against real dev data) — 8 diet types, 1 place, 5 rates, one shelter; the indexes built over them
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — harness: two shelters accept the same diet name, place name and currency; a duplicate within one is refused (place: case and spaces ignored). Proves nothing about anon. Before the migration it failed on `diet_types_name_key`
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: restoring the global rules is only possible while names are not shared; a new migration would do it
- [x] Production apply plan stated for the release manager (which file, which project, when) — see section 8

## 4. Functional checks

- [x] Happy path works end to end — by the harness
- [ ] Data persists — n/a: no screen changes; the change is three database index rules
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no screen changes; the change is three database index rules
- [ ] Empty state renders sensibly (no rows yet) — n/a: no screen changes; the change is three database index rules
- [x] Invalid input is rejected with a readable message, not a crash — duplicate within a shelter still raises 23505, which the existing actions already handle
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — place name differing by case and spaces is still refused

### Role access matrix

Not applicable: no page, card or policy changes.

- [ ] Every login above tested — n/a: no screen changes; the change is three database index rules
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no policy or grant changes

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no navigation change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no screen changes; the change is three database index rules
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no strings added
- [ ] Mobile viewport (375px) — n/a: no screen changes; the change is three database index rules
- [ ] Browser console clean — n/a: no screen changes; the change is three database index rules
- [ ] Network clean — n/a: no screen changes; the change is three database index rules

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: no screen changes; the change is three database index rules
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared UI or lib file touched
- [x] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails without the fix is in this PR (a unit test in `src/lib`, a `scripts/*.test.mjs`, or a `begin … rollback` harness in `supabase/harness/`). — `supabase/harness/unqsh_names_per_shelter.sql`
- [x] Nothing merged from `main` during `sync` was broken by this branch — sync reported already up to date

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `docs/decisions/2026-12-28-names-unique-per-shelter.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: only a second shelter reusing a name could meet this, and none has; nothing appears, moves or disappears
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: — dev index definitions and row counts were read from the database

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
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. — n/a: no time logic
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — n/a: no threshold or banding change
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no public page changes

### Deploy safety

- [ ] `deploy: — deferred: release manager
- [ ] `strip-baked-env: — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. — the only reader changed is the UAT refresh plan; apply 0656 before the deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: — n/a: no rows are rewritten or removed
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — `0656_names_unique_per_shelter.sql`, production project `dbkodyyxxhtygxcxmfcu`, before the deploy

### Rollback

- [x] Rollback position stated, **including what it does not cover**. — redeploying the old app is safe with 0656 in place; the migration is not reverted by it

## Defects found

None.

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

None.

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

- [x] The manual list above is empty, or every item in it was checked by a person. — the list is empty

Manual verification by: n/a: no screen changes, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is linked from the PR
- [ ] Handed to the production release manager — n/a: handled at release, outside this PR

Result: pass

Release manager acknowledgement: pending: release
