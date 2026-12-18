# Feature test plan

the checker does not read it for unfilled `<…>` placeholders, so leave it or delete
it. Everything outside those comments is judged.
<!-- guidance:end -->

---

## Header

| | |
|---|---|
| Feature | lblsh-labels: size the label leak |
| Backlog item | `docs/backlog.md` → #lblsh t1 |
| Branch / worktree | `claude/lblsh-labels` @ `C:\Development\Animal_Shelter_lblsh-labels` |
| Dev server | n/a: no UI, port 3007 not needed |
| PR | opened with this commit |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | 387342c48 |

## 1. Scope and risk

- [x] Change is described in one sentence: sizes which label tables leak through label_translations() and whether the label write path leaks, and adds a read-only check (backlog #lblsh t1)
- [x] Files: scripts/lib/readonly-checks.mjs, supabase/harness/lblsh_labels_harness.sql, docs/decisions, docs/backlog-tasks.json
- [x] Cards affected: none changed; the translations cards are only the login the harness asks as. Admin and the public are unaffected
- [x] Out of scope: the fix (t2, a migration), the labels_with grant fault, label_translations_for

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
- [x] `node scripts/gates.mjs` ends with one line of the shape gates: all four exit 0; output pasted below

```
=== gates: typecheck exited 0 after 99s
=== gates: lint exited 0 after 176s
=== gates: test exited 0 after 96s
=== gates: build exited 0 after 243s
gates: typecheck=0 lint=0 test=0 build=0
```
(Run before the final sync, which merged only docs and test plans from other streams.)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — the `do $$  — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Data persists — reload the page and the change is still there — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Empty state renders sensibly (no rows yet) — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness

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
| a login holding translations.manage and translations.propose only (harness) | label_translations(), propose/approve/set on a foreign row | foreign rows must not be listed or written | reads LEAK (sized), writes refused, see decision file |
| exactly `<card key>` | | | |
| exactly `<card key>` | | | |
| signed out | n/a, functions revoked from anon | | |

- [ ] Every login above tested — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Browser console clean — no errors or React warnings — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated p — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: no UI, no screen and no migration: a sizing, a read-only check and a harness

## 7. Documentation

- [x] Task t1 of #lblsh ticked in docs/backlog-tasks.json (the item stays open: t2 and t3 remain)
- [x] Decision file docs/decisions/2026-12-18-label-translations-leak-sized.md
- [x] README.md still accurate
- [ ] **Release notes.** — n/a: no user-visible change, a check script and a harness only
- [x] Commit messages say why
- [x] Claims were measured on dev (harness and check output), not reasoned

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are,  — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is pr — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs`  — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a destructive or rewriting migration only: a production backup exists — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is — deferred: release manager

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

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-18

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty — n/a: no UI, nothing for a person to look at

Manual verification by: n/a: nothing for a person to look at, no UI

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: done when the PR is opened
- [ ] Handed to the production release manager — pending: release time

Result: pass

Release manager acknowledgement: pending: read at release time
