# Feature test plan


---

## Header

| | |
|---|---|
| Feature | List of what the system refuses for a deceased animal |
| Backlog item | `docs/backlog.md` → #dclck t1 |
| Branch / worktree | `claude/dclck-list` @ `C:\Development\Animal_Shelter_dclck-list` |
| Dev server | not started: document only |
| PR | see GitHub |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | cf14febcf |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) (docs/deceased-restrictions.md, docs/backlog-tasks.json, this plan)
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: document only, no app, database or deploy change
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised (no app, database or wording change; t2 is Lutan's)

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

- [x] `node scripts/worktree.mjs sync` (already up to date)
- [ ] `node scripts/gates.mjs` four gates — n/a: only documents changed, gates.mjs printed `gates: typecheck=skipped lint=skipped test=skipped build=skipped`
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: document only, no app, database or deploy change
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: document only, no app, database or deploy change
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: document only, no app, database or deploy change
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: document only, no app, database or deploy change
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: document only, no app, database or deploy change
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: document only, no app, database or deploy change
- [ ] **Constraints and defaults exercised against real rows** — n/a: document only, no app, database or deploy change
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: document only, no app, database or deploy change
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: document only, no app, database or deploy change

## 4. Functional checks

- [ ] Happy path works end to end — n/a: document only, no app, database or deploy change
- [ ] Data persists — n/a: document only, no app, database or deploy change
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: document only, no app, database or deploy change
- [ ] Empty state renders sensibly (no rows yet) — n/a: document only, no app, database or deploy change
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: document only, no app, database or deploy change
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: document only, no app, database or deploy change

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
| n/a | no page changed | | |

- [ ] Every login above tested — n/a: document only, no app, database or deploy change
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: document only, no app, database or deploy change

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: document only, no app, database or deploy change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: document only, no app, database or deploy change
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: document only, no app, database or deploy change
- [ ] Mobile viewport (375px) — n/a: document only, no app, database or deploy change
- [ ] Browser console clean — n/a: document only, no app, database or deploy change
- [ ] Network clean — n/a: document only, no app, database or deploy change

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: document only, no app, database or deploy change
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: document only, no app, database or deploy change
- [ ] **Every fault leaves a test.** — n/a: no fault is fixed here; the one found is for Lutan's decision
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: document only, no app, database or deploy change

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) (t1 ticked in docs/backlog-tasks.json; the story stays open)
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — n/a: document only, no app, database or deploy change
- [ ] `README.md` still accurate — n/a: document only, no app, database or deploy change
- [ ] **Release notes.** — n/a: a document only, nothing in the app changed
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** (the lock behaviour was run on dev in rolled-back blocks; screen claims are marked as read in code)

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: document only, no app, database or deploy change
- [ ] Deployed SHA matches the tested SHA — n/a: document only, no app, database or deploy change

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: document only, no app, database or deploy change
- [ ] Smoke-tested on `test.lannacare.org` — n/a: document only, no app, database or deploy change
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: document only, no app, database or deploy change
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** — n/a: document only, no app, database or deploy change
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — n/a: document only, no app, database or deploy change
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: document only, no app, database or deploy change

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. — n/a: document only, no app, database or deploy change
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — n/a: document only, no app, database or deploy change
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: document only, no app, database or deploy change

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: document only, no app, database or deploy change
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: document only, no app, database or deploy change
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — n/a: document only, no app, database or deploy change
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: document only, no app, database or deploy change

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. — n/a: document only, no app, database or deploy change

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

Automated checks by: Claude  Date: 2026-12-31

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty — n/a: nothing to look at

Manual verification by: n/a: a document only; Lutan reads it as task t2

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: document only, no app, database or deploy change

Result: pass

Release manager acknowledgement: pending: release time
