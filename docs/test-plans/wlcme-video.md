# Test plan: welcome video (#wlcme t3)

## Header

| | |
|---|---|
| Feature | The welcome video, recorded by script from an invented shelter |
| Backlog item | `docs/backlog.md` → #wlcme t3 |
| Branch / worktree | `claude/wlcme-video` @ `C:\Development\Animal_Shelter_wlcme-video` |
| Dev server | `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | 61196746e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is …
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
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=N lint=N …

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 358s
=== gates: test exited 0 after 256s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

gates.mjs skipped typecheck and build by its own rule (no TypeScript path changed); CI runs on the PR head.

- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot … — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch … — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration in this PR
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` … — n/a: no migration in this PR
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — reload the page and the change is still there — n/a: the deliverable is a recording, not a data feature
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no feature added to the app
- [ ] Empty state renders sensibly (no rows yet) — n/a: no app code changes: a script, two caption files and docs
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no app code changes: a script, two caption files and docs
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no app code changes: a script, two caption files and docs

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
| admin | the invented dev shelter | the recorded walkthrough runs | pass |

- [ ] Every login above tested — n/a: no page, permission or route changes
- [ ] A login that should not have access is blocked server-side (hitting the URL directly … — n/a: no page, permission or route changes

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no app code changes: a script, two caption files and docs
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no app code changes: a script, two caption files and docs
- [ ] Translatable strings go through the translation path, checked at … — n/a: no app code changes: a script, two caption files and docs
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no app code changes: a script, two caption files and docs
- [ ] Browser console clean — no errors or React warnings — n/a: no app code changes: a script, two caption files and docs
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no app code changes: a script, two caption files and docs

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: no app code changes: a script, two caption files and docs
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a … — n/a: no shared file touched
- [ ] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails … — n/a: this change fixes no fault; the two found are reported for a later fix
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the …
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`N-N.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** Would a shelter user notice this change, **or would an Admin or a … — n/a: a script and caption files; nothing appears in the app until wlcme t4
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No …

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy

### Deploy safety

- [ ] `deploy: production → Supabase project N` line read and the ref **matches … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no app code changes: a script, two caption files and docs, nothing to deploy

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by … — n/a: no app code changes: a script, two caption files and docs, nothing to deploy

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | A shelter with no drive_holding row is told the holding area is full (`src/lib/holding/notice.ts`); masked in the recording | accepted, reported in the PR for the planner |
| 2 | low | The manual introduction names "Lanna Care for Animals" on every shelter; masked in the recording | accepted, reported in the PR for the planner |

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
| 1 | Watch the video through | Desktop, "CooperJaidee welcome video" |
| 2 | A Thai speaker reads the Thai captions, which are a draft | `docs/onboarding/welcome-video.th.vtt` |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, not …
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan watches the video and a Thai speaker reads the captions

Manual verification by: pending: Lutan to watch the video, and a Thai speaker to read the Thai captions

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing in this PR is deployed

Result: pass with accepted defects

Release manager acknowledgement: n/a: nothing to deploy
