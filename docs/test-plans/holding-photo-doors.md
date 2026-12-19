# Feature test plan


---

## Header

| | |
|---|---|
| Feature | holding-photo-doors: a resident photo is held from the medical route, the shelter route, Add photos and the Upload Centre |
| Backlog item | `docs/backlog.md` → #hldrs t1 |
| Branch / worktree | `claude/holding-photo-doors` @ `C:\Development\Animal_Shelter_holding-photo-doors` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:<.port>` |
| PR | see PR |
| Tested by / date | Claude, 2026-12-20 |
| Carries a migration? | no (0578 already admits resident_photo) |
| Tested at SHA | 80267d868 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: the medical and shelter photo routes, AddPhotosFlow, UploadCentreSheet, en and th dictionaries, release note, manual, decision file, tasks
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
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
- [x] `node scripts/gates.mjs` four gates, all exit 0; output pasted below, as printed

```
=== gates: typecheck exited 0 after 129s
=== gates: lint exited 0 after 143s
=== gates: test exited 0 after 114s
=== gates: build exited 0 after 310s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this stream; 0578 already admits resident_photo
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this stream; 0578 already admits resident_photo
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this stream; 0578 already admits resident_photo
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this stream; 0578 already admits resident_photo
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this stream; 0578 already admits resident_photo
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration in this stream; 0578 already admits resident_photo
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration in this stream; 0578 already admits resident_photo
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this stream; 0578 already admits resident_photo
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration in this stream; 0578 already admits resident_photo

## 4. Functional checks

- [x] Happy path works end to end
- [x] Data persists — reload the page and the change is still there
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: a photo is added; editing or deleting a held file has no screen
- [x] Empty state renders sensibly (no rows yet)
- [x] Invalid input is rejected with a readable message, not a crash
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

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
| admin | | | |
| exactly `<card key>` | | | |
| exactly `<card key>` | | | |
| signed out | | | |

- [ ] Every login above tested — n/a: Admin driven (admin short-circuits every card); the card-only logins are covered by the route source test (card asked first); a shelter-card-only login was not driven
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails)

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav entry added or moved
- [x] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual`
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: one fixed sentence in the en and th dictionaries, not user content
- [x] Mobile viewport (375px) — driven at 390 px in English and Thai and looked at
- [ ] Browser console clean — n/a: driven headless; console not read
- [ ] Network clean — n/a: driven headless; the routes answered 202 then 200 as expected

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated p — n/a: no shared file changed beyond the two screens and dictionaries
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: #hldrs stays open (t2, t3 remain); t1 is ticked in docs/backlog-tasks.json
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [x] **Release notes.**
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager at deploy
- [ ] Deployed SHA matches the tested SHA — deferred: release manager at deploy

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager at deploy
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager at deploy
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever — deferred: release manager at deploy
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the bo — n/a: no boundary or banding change; evidence above is the tools' own output
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of res — n/a: no boundary or banding change; evidence above is the tools' own output
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: release manager at deploy

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib — deferred: release manager at deploy
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager at deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager at deploy

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happ — n/a: not applicable to this change
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: not applicable to this change
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nu — n/a: not applicable to this change
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: not applicable to this change

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the r — deferred: release manager at deploy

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
| 1 | With Drive disconnected: Add photos and the Add a file button on a resident let a photo be chosen and say it is held; a photo with no resident stays unavailable with a sentence | /photos/add; resident page → Add a file |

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

Automated checks by: Claude  Date: 2026-12-20

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty — n/a: one row is left for a person, listed above

Manual verification by: n/a: driven headless on dev and screenshots looked at by Claude only; no person has looked

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: not applicable to this change
- [ ] Checklist pasted into the PR — n/a: not applicable to this change
- [ ] Handed to the production release manager — n/a: not applicable to this change

Result: pass

Release manager acknowledgement: pending: release manager at deploy

## Evidence (dev, 2026-12-20)
Dev server on 3002 with GOOGLE_OAUTH_REFRESH_TOKEN=bad-token-for-proof in the shell only (stored connection untouched; platform keys copied into the gitignored worktree .env.local). As Admin: POST of a PNG to the medical route, the shelter route and the staff route on a living resident answered 202 {held:true} each. Add photos and the resident page Add a file sheet screenshotted in English and Thai at 1024 and 390 px and looked at: the held sentence reads, camera and chooser enabled. Server restarted on the real token (connection put back); one real photo upload answered 200 and the drain filed all three: filed_at set, held copy deleted, last_error null, one attachment per held id; Shelter photos approved_at null (waiting), the Medical one approved on save and in Medical. Test rows and Drive files left on dev (disposable). Route order and branches are asserted by src/lib/holding/photo-doors.test.mjs (8 tests), which reads the source; held/full/expired wording is hold-file.test.mjs. Defect found and fixed in-branch: the Upload Centre showed the bill sentence beside photo types.
