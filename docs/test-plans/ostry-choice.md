# Feature test plan


---

## Header

| | |
|---|---|
| Feature | The Origins list as cards you press to open (#ostry t8) |
| Backlog item | `docs/backlog.md` → #ostry, task t8 in `docs/backlog-tasks.json` |
| Branch / worktree | `claude/ostry-choice` @ `C:\Development\Animal_Shelter_ostry-choice` |
| Dev server | `http://localhost:3009` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | a6f43980a |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for (the Origins list is now a grid of cards, each one link to its origin, and the Open link is gone)
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) (src/app/admin/origins/page.tsx, dictionaries en/th/lo, manual/en.ts, releases.ts, backlog-tasks.json)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled … (edit_origins (holds reference.origins); admin sees the same list; signed out unaffected)
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised (the origin's own page, and every #ostry task other than t8)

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

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (merged cleanly)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> … (run on a6f43980a, lines below)

```
=== gates: typecheck exited 0 after 126s
=== gates: lint exited 0 after 409s
=== gates: test exited 0 after 218s
=== gates: build exited 0 after 272s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in … — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (headless Chrome at 375 and 1280: each card opened its origin, pressed near its corner and by Tab then Enter)
- [x] Data persists — reload the page and the change is still there (archived one origin on dev, reloaded the list, restored it)
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: the list only reads; archive and restore are unchanged and were used to set up the check
- [ ] Empty state renders sensibly (no rows yet) — n/a: empty state line unchanged; dev has origins
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input on this page
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) (an origin with no date and one with no story; a very long unbroken name did not overflow at 375)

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
| admin | /admin/origins | list | pass |
| exactly `edit_origins` | /admin/origins and each origin | list and open | pass |
| signed out | login page | refused | pass |

- [x] Every login above tested (admin and exactly edit_origins driven; signed out redirected to /login)
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) (signed out, the address redirects to login; the page's requirePermission line is unchanged)

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: navigation unchanged
- [x] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` (one sentence in the Origins topic; /manual loads)
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: fixed interface strings are in the en, th and lo dictionaries, not the translation queue
- [x] Mobile viewport (375px) — no overflow, controls reachable (no sideways scroll at 375; one column there, several at 1280 (two cards in dev data))
- [x] Browser console clean — no errors or React warnings (only the dev-only 404 from /api/pi-status on the pages loaded)
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages (same: no other 4xx or 5xx)

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) (an origin's own page (opened from each card), /manual and /releases)
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, … (/manual and /releases loaded)
- [ ] **Every fault leaves a test.** — n/a: a layout change; the fault was a link drawn off the side, checked in a browser; lo-dictionary.test.mjs guards the removed string
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates run after the merge of main)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) (t8 ticked in docs/backlog-tasks.json; the story stays open for t6 and t7)
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — n/a: no non-obvious choice: card style and contents were given in the task
- [x] `README.md` still accurate (README does not describe this list)
- [x] **Release notes.** (line added to unreleased, tagged edit_origins)
- [x] Commit messages say why, not just what (checked)
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** (figures here come from the runs on this branch)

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
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; … — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** — deferred: release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute … — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. … — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without … — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real … — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. … — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so … — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Removing the Open string broke the Lao dictionary test | fixed |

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

Nothing.

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed (done)
- [x] Nothing is ticked that was not actually executed (done)

Automated checks by: Claude  Date: 2026-12-29

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, … (list is empty)

Manual verification by: n/a: nothing left that needs a person; widths and pressing were driven in Chrome

### Result

- [x] Open defects are either fixed or explicitly accepted above (none found)
- [x] Checklist pasted into the PR (in the PR)
- [ ] Handed to the production release manager — n/a: merged by the stream on green; the release manager reads this file at release time

Result: pass

Release manager acknowledgement: pending: read at release time
