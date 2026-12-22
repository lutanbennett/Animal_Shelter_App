# Test plan: drop-th-columns

---

## Header

| | |
|---|---|
| Feature | Drop the `_th` columns (`#mulng` t5) and rewrite `bill_visit_picker()` |
| Backlog item | `docs/backlog.md` → `#mulng` t5 |
| Branch / worktree | `claude/drop-th-columns` @ `C:\Development\Animal_Shelter_drop-th-columns` |
| Dev server | `http://localhost:3013` |
| PR | see the PR this file is in |
| Tested by / date | Claude / 2026-12-22 |
| Carries a migration? | yes: 0600 |
| Tested at SHA | 54ac26652 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public ar…
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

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
- [x] `node scripts/gates.mjs` closing lines, as printed by this run:

```
=== gates: typecheck exited 0 after 13s
=== gates: lint exited 0 after 108s
=== gates: test exited 0 after 83s
=== gates: build exited 0 after 74s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). This one cannot be true in the commit that creates the PR, so write it `n/a: not y… — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [x] Existing rows still read correctly after the change (checked against real dev data)
- [ ] Constraints and defaults exercised against real rows in a `begin; … rollback;` harness — the `do $$ … $$` block CLAUDE.md describes under "Database migra… — n/a: no constraint or default added; checked instead by a before/after count on dev: 39 column/labels pairs, 0 rows differing, and an information_schema query that now finds only label_drafts.text_th
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: not written: the Thai text lives on in labels (0 rows differed from the dropped columns before the drop), so a column could be re-added from labels if ever wanted
- [x] Production apply plan stated for the release manager (which file, which project, when)

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — reload the page and the change is still there — n/a: no new write path with its own state; the website settings save now merges Thai into labels, read back was not pressed (see manual list)
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: not pressed: the one changed write, the website settings save, is left for a person (manual list)
- [ ] Empty state renders sensibly (no rows yet) — n/a: no list or empty state changed
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input validation changed
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no boundary logic changed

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
| admin | `/bills`, `/bills?add=1`, `/bills/vet-costs`, `/bills/list`, `/residents`, `/admin/website`, `/management/translations`, `/admin/who-does-what`, `/` in English and Thai | each loads (200), no page error | pass |
| signed out | not tested | no access rule changed | n/a: no access change |

- [ ] Every login above tested — n/a: one login driven (admin); the change adds no access, so no card matrix applies
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no access rule changed; has_permission checks inside bill_visit_picker() are carried over verbatim

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no page or nav entry added
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no user-facing behaviour changed
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no new strings; Thai text moves storage only
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no layout change
- [ ] Browser console clean — no errors or React warnings — n/a: not read; pages loaded with no page errors, the only 5xx were seed Drive photos (502)
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: pages returned 200; the only 5xx were seed Drive photos (502) on /bills

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — by loading that page, not by reading the file…
- [x] Every fault leaves a test. If this change fixes a fault, an automated test that fails without the fix is in this PR (a unit test in `src/lib`, a `scripts…
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] Release notes. Would a shelter user notice this change, or would an Admin or a product administrator notice something appear, move or disappear (a ti… — n/a: 0600 is not on production yet, so a note would promise users something not live; nothing visible changes once it is
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and `docs/decisions.md` were measured, not reasoned. No gate reads prose: `typecheck`, `lint`, `build` and this checklist all p…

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: deploy-time check, not true at PR time
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that line, do not assume it — deferred: release manager at the next production release

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager at the next production release
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — deferred: release manager at the next production release
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour. Workers run in UTC wherever they are, so anything deriving "today" is wrong for p… — n/a: no date logic touched
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named. A … — n/a: no boundary or banding change
- [x] Evidence pasted into this plan is the tool's actual output, unedited. A hand-maintained table of results is prose about a measurement rather than the mea…
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anonymous GETs are edge-cached per data centre, so … — deferred: release manager at the next production release

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production… — deferred: release manager at the next production release
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without it the bundle still carries a snapshot of `.env.local`, sh… — deferred: release manager at the next production release
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or variable

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes, the production apply must happen *before* the deploy, and that ordering is written … — deferred: release manager at the next production release
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside `begin…rollback` against production's actual s… — deferred: release manager at the next production release
- [ ] For a destructive or rewriting migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README rest… — deferred: release manager at the next production release
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy

### Rollback

- [x] Rollback position stated, including what it does not cover. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` th…

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `scripts/check-lifecycle-guards`, `check-map-rooms`, `check-public-enclosures` insert or read the dropped columns; not in the gates | deferred to backlog (for the planner to file) |
| 2 | low | a pending website-settings draft proposed before this change carries `_th` keys and would be refused on approve | accepted: re-propose in one press |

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
| 1 | Save the website settings with a Thai tagline, reload, and the Thai tagline is still shown (the one changed write path, not pressed) | /admin/website |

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

Automated checks by: Claude  Date: 2026-12-22

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person. If the list is empty, whoever filled the plan may tick this and write `n/a: … — n/a: the manual list holds one pending item, see below

Manual verification by: pending: the website settings save with a Thai field, pressed and read back

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — deferred: release manager at the next production release

Result: pass with accepted defects

Release manager acknowledgement: pending: next production release
