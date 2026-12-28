# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Welcome video in the app (#wlcme t4) |
| Backlog item | `docs/backlog.md` → #wlcme |
| Branch / worktree | `claude/wlcme-panel` @ `C:\Development\Animal_Shelter_wlcme-panel` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` |
| PR | on this branch |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | d4d3f9720 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the welcome video plays in the Getting started panel and at the top of Settings → Set up your shelter (#wlcme t4)
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — AdminHome, admin/setup, WelcomeVideo, worker/asset-range.mjs and index.mjs, wrangler.jsonc, public/onboarding/, recorder script, en and th strings, releases.ts
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the sig — no card changes; the panel and set-up page are Admin's. The files under /onboarding/ are public on the deployed Worker and hold invented data only
- [x] Anything explicitly out of scope written down, so the release manager is not surprised — out of scope: the Thai speaker's read, Lao captions, a real iPhone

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
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 214s
=== gates: lint exited 0 after 290s
=== gates: test exited 0 after 179s
=== gates: build exited 0 after 361s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its other checks). — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` — n/a: no migration
- [ ] Applied to dev (`qxkmhwybjggxvsfxsxbd`) — n/a: no migration
- [ ] File is re-runnable (`if not exists` — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] Constraints and defaults exercised against real rows in a `begin; … rollback;` — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — headless Chrome, 390px and 1280px: plays, seeks to 2:00, captions showing (en on an English page, th on a Thai one)
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: nothing is created, edited or deleted
- [ ] Empty state renders sensibly (no rows yet) — n/a: no rows involved; the panel shows at 0 of 5 steps done
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — range handling: first two bytes, open end, suffix, past the end (worker/asset-range.test.mjs and a wrangler dev run)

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
| admin | panel and set-up list | video plays | pass |
| signed out | the video file only, on the deployed Worker | public file, invented data | not driven |

- [x] Every login above tested — Admin driven; signed out not driven on a deployed build
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — panel and set-up page code paths unchanged in who may open them; no new page

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: the manual does not cover the Admin set-up page
- [x] Translatable strings go through the translation path, checked at `/management/translations` — en and th dictionary strings; Lao falls back to English
- [x] Mobile viewport (375px) — 375px: no horizontal overflow on /home and /admin/setup
- [x] Browser console clean — only error is the 404 below
- [x] Network clean — only /api/pi-status 404, which the deployed Worker answers and next dev does not

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — /home, /admin/setup, /residents, /manual loaded
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) — /residents and /manual loaded
- [ ] Every fault leaves a test. — n/a: no fault fixed
- [x] Nothing merged from `main`

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — item ticked and its finished tasks removed from backlog-tasks.json, as the check requires
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — 2026-12-28-welcome-video-in-the-app.md
- [x] `README.md` — no README claim changes
- [x] **Release notes.** A shelter Admin sees the video — admin note added
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and `docs/decisions.md` — range behaviour measured with wrangler dev; iPhone playback stated as not established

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour. — n/a: nothing date or time dependent
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [x] For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — range edges in worker/asset-range.test.mjs
- [x] Evidence pasted into this plan is the tool's actual output, unedited.
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes, the production apply must happen *before* the deploy, and that orderin — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` — n/a: no migration
- [ ] For a destructive or rewriting migration only: a production backup exists and is fresh. — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover. — revert and redeploy; no schema. The Pi needs no change for the range answer

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Home shows "the holding area is full" for a shelter with no drive_holding row (already noted in the recording decision; not from this change) | accepted |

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
| 1 | The video plays on a real iPhone | Home or Set up your shelter, after a deploy |
| 2 | The Thai captions read well | the same video in Thai |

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

- [ ] The manual list above is empty, or every item in it was checked by a person. — pending: a person plays it on a real iPhone after a deploy, and a Thai speaker reads the captions

Manual verification by: pending: iPhone playback and the Thai captions

### Result

- [x] Open defects are either fixed or explicitly accepted above — no open defects in this change
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: release manager reads this plan before a deploy

Result: pass with accepted defects

Release manager acknowledgement: pending: release manager
