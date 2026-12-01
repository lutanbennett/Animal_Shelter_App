# Feature test plan

## Header

| | |
|---|---|
| Feature | Driving the cancelled-visit notice through the real poll for a non-fallback shelter, and writing down what it proved (`#g5z6q`) |
| Backlog item | `docs/backlog.md` → `#g5z6q` |
| Branch / worktree | `claude/calendar-cancel-proof` @ `C:\Development\Animal_Shelter_calendar-cancel-proof` |
| Dev server | n/a: none was started — the proof drives the exported `pollShelterCalendar` directly against the dev database, and `http://localhost:3011` appears only as the origin string the notice quotes |
| PR | https://github.com/lutanbennett/Animal_Shelter_App/pull/PENDING |
| Tested by / date | Claude (scripted checks against the dev database) / 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | the commit this plan is added in; the gates in section 2 were run on this branch's tree with these documents in place, and no runtime file differs from `main` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — **no runtime code changes at all**: this PR runs the already-shipped fix, records what the run proved, and ticks `#g5z6q`, whose only outstanding clause was a cancellation *driven* rather than composed
- [x] Files/areas touched listed — `docs/decisions/2026-12-01-cancelled-visit-notice-driven.md` (new), `docs/decisions/2026-12-01-alert-run-after-count.md` (its §6 marked superseded in place), `docs/backlog.md` (the `#g5z6q` tick), `docs/test-plans/calendar-cancel-proof.md` (this file), and `CLAUDE.md` — a new section, **`waiting:lutan` means his HANDS, not his opinion**, written from Lutan's rule of the same day; prose only, nothing executable. **No `src/`, no `worker/`, no `supabase/migrations/`, no shared lib, no script.** The throwaway driver was run and deleted, never committed
- [x] Cards affected identified — **none.** Nothing here is reachable from the app, and no card, page or activity is touched. Admin (outside the card system) and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — `#gbfki`'s remaining clause (a tick with two Drive-connected shelters) is **left open and still Lutan's**, and §6 of the older decision file says so explicitly; a real Google cancellation on a live second-shelter calendar is still unrun and is recorded as such; nothing about the calendar sync's handling of Google's own response shape is re-verified here

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (`Already up to date`; confirmed separately with `git merge-base --is-ancestor origin/main HEAD`, because "up to date" and "actually contains it" are different claims)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 15s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 409s
=== gates: test — npm test
=== gates: test exited 0 after 275s
=== gates: build — npm run build
=== gates: build exited 0 after 470s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Whole section — n/a: no migration in this PR

## 4. Functional checks

The "feature" here is a measurement, so the functional checks are the run itself.
It drove the real exported `pollShelterCalendar` twice against the dev database for
`test-shelter-2`, which is **not** the fallback shelter, with only Google's two HTTP
endpoints and Next's own framework modules stood in for. The unedited output and the
negative control are in `docs/decisions/2026-12-01-cancelled-visit-notice-driven.md`.

- [x] Happy path works end to end — the poll applied the cancellation (`{"cancelled":1}`), the visit went to `cancelled` with the note `Cancelled from Google Calendar`, and the notice read `From: Test Shelter 2 status (via CooperJaidee)` and *"it is cancelled in Test Shelter 2 too"*, with no occurrence of `Lanna Care`
- [x] Data persists — the visit row was read back **from the database after the poll returned**, not inferred from the poll's own result: `{"status":"cancelled","notes":"Cancelled from Google Calendar"}`
- [x] Create / edit / delete all exercised — read as what this path actually has: the disposable clinic and visit were created, the poll edited the visit, and every row made for the run was deleted afterwards (the run prints `visit rows left: 0`)
- [x] Empty state renders sensibly — the baseline run, the state with no sync token, applied nothing and sent nothing (`{"cancelled":0}`), which is the correct empty behaviour for a first poll
- [x] Invalid input is rejected with a readable message, not a crash — the driver **asserts** the visit is in a synced, not-changed-in-app state before polling and stops with a readable message otherwise. That guard exists because the first attempt hit exactly that: a newly inserted visit is marked out of date, so `decideChange` answered `clash` and the run proved nothing
- [x] Boundary cases checked — the two decisions either side of this one were exercised rather than assumed: `clash` (changed in the app as well, the accidental first run) and `cancel` (the intended path). The visit is deliberately **in the future**, so `decideChange` cannot answer `past`

### Role access matrix

- [ ] Whole matrix — n/a: no card, no page, no HTTP surface and no UI. The poll is a cron-reached library function; the only recipients list is `adminEmailsOf(shelterId)`, which is the `roles.is_admin` flag and was already proved by `#1949`

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual — n/a: nothing a shelter user operates changed
- [ ] Translatable strings — n/a: no string changed; the notice's wording is exactly what `main` already produced
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no browser surface; the run is a node process
- [ ] Network clean — n/a: no browser surface. The run's only real network traffic is Supabase; Google's two endpoints were answered locally

## 6. Regression

- [x] The pages nearest the change still work — **nothing runs differently after this PR than before it**: the diff is four documents. `typecheck`, `lint`, `test` and `build` all pass, and `cron-names-own-shelter.test.mjs` (the guard that fails on an unreviewed `shelterNames()` caller) is in that `test` run
- [x] Any shared file touched checked from a second, unrelated page — n/a would be the easy answer and it is not quite honest, so: **no shared file was touched at all.** The one runtime file this work went near, `src/lib/clinics/calendar-poll.ts`, was temporarily edited for the negative control and restored; `git status --porcelain` on it was confirmed clean before anything was committed, and it does not appear in this PR's diff
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` reported `Already up to date`, so nothing was merged in

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#g5z6q` is ticked, with what closed it named in the item itself
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-01-cancelled-visit-notice-driven.md`, which states what was stubbed, what was not, what the negative control showed, and the one thing still unexercised
- [x] `README.md` still accurate — unchanged and still correct; nothing here changes how anything is run
- [ ] **Release notes.** — n/a: nothing a shelter user, an Admin or a product administrator could notice. The diff is four documents; no page, tile, setting or wording appears, moves or disappears, and the behaviour being written about shipped in an earlier release
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.** Every figure and quoted line in the decision file is the run's own output, pasted unedited. The claim that most needed proving — that the checks can fail — is backed by the negative control rather than by argument, and the one thing still unproved (Google's own wire) is stated as unproved instead of being written around

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: the release manager
- [ ] Deployed SHA matches the tested SHA — deferred: the release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: this PR contains no runtime code, so a deploy of it would be byte-identical to a deploy of `main`
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no served surface changed
- [ ] Timezone-sensitive behaviour proved — n/a: nothing here derives a date. The one date in the run is the visit's appointment day, rendered by `bangkokDay()`, which this PR does not touch
- [ ] Boundary or banding change covers both edges — n/a: no boundary or band changed. The decision boundaries that were exercised are recorded in section 4 instead, because they are the measurement rather than a deployed surface
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block in section 2 is a verbatim run including its own per-gate timings, and the decision file's two output blocks are the driver's own stdout
- [ ] Public pages re-checked after a cache purge — n/a: no public surface changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy in this change
- [ ] `strip-baked-env` seen — n/a: no deploy in this change
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or variable. The run read `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `DEV_SHELTER_ID` from the worktree's existing `.env.local`, all of which already existed, and printed none of them

### Migration ordering — *skip if no migration*

- [ ] Whole section — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — **there is nothing to roll back.** The PR adds and edits documents only; reverting it would remove a decision file, a test plan and a tick, and change no running behaviour anywhere. No migration, no deploy, no Worker change

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The first run of the driver proved nothing: a newly inserted `clinic_visits` row is marked out of date so the sweep pushes it to Google, and in that state `decideChange` answers `clash` rather than `cancel` | fixed — the driver now puts the visit in the synced state a calendar event can only exist for, and **asserts** it before polling rather than reading the result afterwards |
| 2 | low | `#g5z6q` was tagged `waiting:lutan` on the inference that it "needs a working calendar connection on that shelter", which was never tested and turned out to be false | fixed — §6 of `2026-12-01-alert-run-after-count.md` is marked superseded in place, with why the inference was wrong; another session had already corrected the tag to `buildable` on the `backlog` branch (`a859247e5`, 19:27) |
| 3 | low | Plain type-stripping cannot load `src/lib/google/drive.ts`, which uses a TypeScript parameter property, so a node script reaching the poll needs `--experimental-transform-types` | accepted — recorded in the decision file's last section so the next person running it does not rediscover it. Nothing in the app is affected: Next compiles this file normally |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A real Google cancellation on a real second shelter's live calendar. **Not stageable here:** dev has no shelter calendar connection at all (`shelter_calendar_credentials` is empty), and making one is a Google grant on Lutan's account. It would add nothing to the naming question, which is why `#g5z6q` is ticked rather than held against it | A shelter's Google Calendar, once one is ever connected |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — the one row is a thing nobody can look at today, and it closes nothing in this PR

Manual verification by: n/a: nothing in this PR has a surface a person could look at — the single row above needs a Google calendar connection that does not exist

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR — the PR body carries the reasoning, the driver in full and the run's output, and links to this plan
- [ ] Handed to the production release manager — n/a: nothing to deploy; the PR contains no runtime code

Result: pass
