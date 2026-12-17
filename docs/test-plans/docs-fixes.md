# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Two stale document lines corrected |
| Backlog item | `docs/backlog.md` → `#rmaud` t9, `#mvdmp` t3 |
| Branch / worktree | `claude/docs-fixes` @ `C:\Development\Animal_Shelter_docs-fixes` |
| Dev server | not started: docs only |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | 3f60ebcf0 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for (the runbook now says how a release mail is counted, and the dump-count decision file carries the 2026-12-13 figures)
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) (`docs/release-procedure.md`, `docs/decisions/2026-12-09-dump-copies-count.md`, `docs/backlog.md`, `docs/backlog-tasks.json`)
- [ ] Cards affected identified — n/a: documents only, no card behaviour changes
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised (the shelter logo on release mail, and the stale quotation in `docs/release-handover.md`)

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

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [ ] `node scripts/gates.mjs` ends with one line of the shape `gates — n/a: gates.mjs skipped all four (only documents changed): typecheck=skipped lint=skipped test=skipped build=skipped
- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries — n/a: documents only, no code, UI or data changed
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: documents only, no code, UI or data changed
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: documents only, no code, UI or data changed
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: documents only, no code, UI or data changed
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: documents only, no code, UI or data changed
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: documents only, no code, UI or data changed
- [ ] **Constraints and defaults exercised against real rows** — n/a: documents only, no code, UI or data changed
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: documents only, no code, UI or data changed
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: documents only, no code, UI or data changed

## 4. Functional checks

- [ ] Happy path works end to end — n/a: documents only, no code, UI or data changed
- [ ] Data persists — n/a: documents only, no code, UI or data changed
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: documents only, no code, UI or data changed
- [ ] Empty state renders sensibly (no rows yet) — n/a: documents only, no code, UI or data changed
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: documents only, no code, UI or data changed
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: documents only, no code, UI or data changed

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
| none | n/a: documents only | | |

- [ ] Every login above tested — n/a: documents only, no code, UI or data changed
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails — n/a: documents only, no code, UI or data changed

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: documents only, no code, UI or data changed
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: documents only, no code, UI or data changed
- [ ] Translatable strings go through the translation path, checked at `/management/translations — n/a: documents only, no code, UI or data changed
- [ ] Mobile viewport (375px) — n/a: documents only, no code, UI or data changed
- [ ] Browser console clean — n/a: documents only, no code, UI or data changed
- [ ] Network clean — n/a: documents only, no code, UI or data changed

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: documents only, no code, UI or data changed
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a secon — n/a: documents only, no code, UI or data changed
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: documents only, no code, UI or data changed

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) (`#mvdmp` ticked; `#rmaud` t9 ticked, the item stays open)
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — n/a: no design choice; the decision file edited only records figures
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** — n/a: documents only, no user or Admin would notice anything
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell (recipient rule read from `src/lib/release-mail-routing.ts`; figures copied from the tasks and the 0.57.0 record)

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: documents only, no code, UI or data changed
- [ ] Deployed SHA matches the tested SHA — n/a: documents only, no code, UI or data changed

### On the deployed build

- [ ] Deployed to test — n/a: documents only, no code, UI or data changed
- [ ] Smoke-tested on `test.lannacare.org` — n/a: documents only, no code, UI or data changed
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: documents only, no code, UI or data changed
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** — n/a: documents only, no code, UI or data changed
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — n/a: documents only, no code, UI or data changed
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 1 — n/a: documents only, no code, UI or data changed

### Deploy safety

- [ ] `deploy — n/a: documents only, no code, UI or data changed
- [ ] `strip-baked-env — n/a: documents only, no code, UI or data changed
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: documents only, no code, UI or data changed

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: documents only, no code, UI or data changed
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: documents only, no code, UI or data changed
- [ ] For a **destructive or rewriting** migration only — n/a: documents only, no code, UI or data changed
- [ ] Apply plan stated — n/a: documents only, no code, UI or data changed

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — n/a: documents only, no code, UI or data changed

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

Automated checks by: Claude  Date: 2026-12-17

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: n/a: documents only, nothing to look at in the app

### Result

- [x] Open defects are either fixed or explicitly accepted above (none)
- [ ] Checklist pasted into the PR — n/a: the PR body links this file
- [ ] Handed to the production release manager — n/a: documents only, nothing deploys

Result: pass

Release manager acknowledgement: n/a: documents only, nothing deploys
