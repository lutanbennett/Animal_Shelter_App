# Feature test plan

## Header

| | |
|---|---|
| Feature | uat-refresh-schema — the progress record of a "refresh UAT from production" run (#uatrf t2, schema half) |
| Backlog item | `docs/backlog.md` → `#uatrf` (t2 only; the item stays open for t3–t9) |
| Branch / worktree | `claude/uat-refresh-schema` @ `C:\Development\Animal_Shelter_uat-refresh-schema` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` (not started: no UI surface) |
| PR | opened from this branch after this commit |
| Tested by / date | Claude, 2026-12-14 |
| Carries a migration? | yes — `0538_uat_refresh_runs.sql` |
| Tested at SHA | 58ffa8f55 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — two platform tables (one row per refresh run, one per table per run) with product-admin start/cancel/read functions and service-role-only recorders, one live run enforced by a partial unique index; exactly t2's "progress table and its row rules for the platform console"
- [x] Files/areas touched listed — `supabase/migrations/0538_uat_refresh_runs.sql`, `supabase/harness/0538_uat_refresh_runs.sql`, `docs/hard-coded-security-registry.json` (six declared objects), `docs/decisions/2026-12-14-uat-refresh-schema.md`, `docs/backlog-tasks.json`. No `src/` or `worker/`
- [x] Cards affected identified — none: no card's behaviour changes. The functions are gated by the product-administrator list (outside the card system, 2026-11-18), as 0503's. Admin and the signed-out public are unaffected: neither holds any grant on the tables (anon proved in the harness)
- [x] Anything explicitly **out of scope** written down — the console button, progress screen, cron copy step and copy module (t7), the shelter_hosts remap (t3), Drive ids (t4), the UAT write key and production deploy (t8, Lutan's), the PC script (t9); nothing applied to UAT or production

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (58ffa8f55, three docs files)
- [x] `node scripts/gates.mjs` — all four gates ran and every exit code is 0. Closing lines of the run, unedited:

```
=== gates: typecheck exited 0 after 195s
=== gates: lint exited 0 after 229s
=== gates: test exited 0 after 163s
=== gates: build exited 0 after 436s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in the commit that creates the PR**, so write it `n/a: not yet — the PR does not exist at this commit` and **leave it there.** Changed 2026-10-20: ticking it in a follow-up commit used to be the rule, and that commit **invalidated its own evidence** — a new HEAD means a new run, so every PR in this repository paid two full CI cycles to transcribe a result GitHub already records permanently against the commit. A tick here attests to nothing a reader can check better by looking at the PR. **What must still happen, and is a merge step rather than a checklist line: before merging, read the run for your current HEAD (`gh run view <id> --json status,conclusion,headSha`) and confirm its `headSha` matches.** Merging on an older run's strength merges a commit whose CI never finished. **Do not pre-tick this line either** — a green you have not seen is the exact failure this checklist exists to prevent — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs`: ok against origin/main, highest 0537; the only migration stream in this batch
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — 538 applied, 1 pending (0538)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0538_uat_refresh_runs.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0538_uat_refresh_runs.sql … ok`; `--status` lists it as applied
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — tables and indexes `if not exists`, functions `or replace`, policies dropped then created, re-owns guarded on rls_definer existing
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: two new tables with no rows and no change to any existing table, view or function
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — `supabase/harness/0538_uat_refresh_runs.sql`, every call made as `authenticated` (or `service_role`) with `request.jwt.claims` set. Asserted: a non-product-admin gets 42501 from start, cancel and both reads, and 42501 selecting either table directly; a product admin at aal1 gets 42501 starting but reads; at aal2 a run starts and a second is refused 23505 from the console function AND from the script path; the recorders are refused to `authenticated` (42501); the cron path (running, two tables, done) tallies 2 done and reads the scrub count back; a new run starts after one ends; a cancel survives a late cron tick; anon holds no grant. Result line: `non-PA start 42501; non-PA read 42501; non-PA tables 42501; non-PA cancel 42501; direct runs 42501; direct tables 42501; recorder 42501; PA aal1 start 42501; PA aal1 read ok (0 runs); second console run 23505; second script run 23505; tally 2 done; scrub row read 1; new run after done ok; cancel ok; cancel survives a late tick; anon holds nothing;`
- [x] Down-migration written, or the reason one is not needed is stated — not needed: purely additive, nothing reads it; the undo (drop the six functions and the two tables) is written in the file's header
- [x] Production apply plan stated for the release manager (which file, which project, when) — `0538_uat_refresh_runs.sql` to production `dbkodyyxxhtygxcxmfcu` and UAT `fsjagxmxjosauwmxwype` with the next release, in the ordinary order; no code reads it until t7, so before or after the deploy is equally safe

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI or code path yet; the database path (start, record, read, cancel) is exercised in the harness above
- [ ] Data persists — reload the page and the change is still there — n/a: no page; nothing reads these tables until t7
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no screen; start, record and cancel exercised in the harness
- [ ] Empty state renders sensibly (no rows yet) — n/a: no screen; the read function returns 0 rows on an empty table (harness: `PA aal1 read ok (0 runs)`)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no form; the second live run's refusal carries a worded message (`a UAT refresh is already queued or running`) for t7 to show
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no input surface; error text is capped at 2000 characters and counts checked non-negative by constraint

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator at aal2 (a list of people, not a card) | start, cancel, read runs and tables | allowed | allowed (harness) |
| product administrator at aal1 | read only | start refused 42501 | refused 42501 (harness) |
| any login not on the product-admin list, aal2 (holds whatever cards it holds; none open this) | nothing | 42501 from every function and from both tables | 42501 everywhere (harness) |
| signed out (anon) | nothing | no grant on tables or functions | no grant (harness) |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — the database refuses: direct selects on both tables 42501 for `authenticated`

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no page in this PR
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: nothing a user can see yet; the console screen (t7) carries its manual text
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI
- [ ] Browser console clean — no errors or React warnings — n/a: no UI
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no pages

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: no page reads or writes the new objects and no existing object changed
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file**. Reading proves only that you did not edit it; loading proves the value it still supplies at runtime is the one the other page expects. The weaker reading is the tempting one — n/a: no shared code file touched; the only shared file is the security registry, read by `check-hard-coded-security.mjs`, which prints `no coded security outside the Admin bypass`
- [x] Nothing merged from `main` during `sync` was broken by this branch — the sync brought three docs files; gates run after it

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: #uatrf stays open for t3–t9; t2 is ticked in `docs/backlog-tasks.json` and t7 unblocked
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `docs/decisions/2026-12-14-uat-refresh-schema.md`, t7's specification
- [x] `README.md` still accurate — it describes no platform-console tables at this level
- [ ] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator notice something appear, move or disappear** (a tile, a page, a setting, a screen under Settings or Platform)? Answering only for shelter users is how `0.47.5` shipped with `unreleased` empty after eleven streams, while it deleted a page an Admin had used that day: every `n/a` was right about shelter users and wrong about Admin. A change only Admin sees gets a note too, written `{ text: "…", admin: true }`, which shows to Admin only on `/releases` and needs no card, because Admin holds none (`docs/decisions/2026-11-03-release-note-admin-flag.md`; the type is in `src/lib/releases.ts`). If so, `unreleased` in `src/lib/releases.ts` has a line for it, **in this PR**, written for a shelter user and not as a commit message. If not, `n/a: <why nobody would notice>`: a refactor, a script, a fix to something no user reached. The checker holds this line to the diff. A tick fails if `unreleased` gained no line. A PR touching `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` fails if this line is missing, and its `n/a` reason is printed for the reviewer. An empty `unreleased` looks exactly like "nothing visible shipped", so this line is the only place that difference gets written down. **Do not tick while this PR's own decision file, README or backlog note records a step still outstanding before a user could see it (a deploy, a hand-edited file on the Pi, a setting).** A note promises the user it works now; a tick that only means "the code is in" sent #518's false note to every admin (decisions, 2026-10-11). Write `n/a: <the outstanding step>` and put the note in the PR that closes the step A PR that touches nothing but `docs/test-plans/` (a sign-off recorded after merge) has a tick checked against the merge that introduced the plan instead, so leave the feature's tick as it was. **And who is it for?** If the note is about a page only some roles can open (anything under Settings, an admin page), write it as `{ text: "…", cards: [...] }` naming the card (a `CardKey` from `src/lib/permissions/cards.ts`) that opens it, because a plain string is shown to every live role, including ones who cannot open the page. A card-tagged note is shown to whoever holds one of its cards and always to Admin; a tag whose cards nobody recognises shows to everyone rather than hiding. **Do not tag a new note with `roles`**: that older form is in Lanna's own role keys, which a shelter may rename, so it is closed to new notes (history keeps the tags it has: `docs/decisions/2026-10-26-release-notes-by-card.md`). You know the audience; the release manager can only guess from the wording. The checker warns, and never fails, on an untagged note that names an admin-only place and on a new note tagged `roles` (a wrong tag hides a note from the people it is for, which is worse). The checker finds this line by its bold **Release notes.** label, so keep the label as it is — n/a: schema only, nothing reads it; nobody, product administrators included, sees anything until the console screen (t7) ships, and that PR carries the note
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell — the scrub table list was read from dev's `information_schema.columns`, the access claims are the harness's own result line, and one unmeasured claim (what mail goes to the account holder's address) was corrected to what the code shows before commit

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that line, do not assume it — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — n/a: no code path on any build until t7
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks: — n/a: timestamps only, stored as timestamptz; nothing derives a date
- [x] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** A bug report names the case that was *noticed*, which is rarely the case that *discriminates*, so a test written faithfully from the report can pass while the fault survives. This is not hypothetical: `dueState()` was reported as "a job due today reads as not yet overdue", but due-today behaves identically under both clocks and does not move at all; the cases that moved were due-yesterday and the far end of the due-soon band. Applies to any threshold, rounding rule, retry window, pagination limit or permission cutoff, not only to dates — the one-live-run rule tested both sides: refused while one is live, allowed once it has ended, and a cancelled run frees the slot
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — which is precisely what the evidence was there to prevent. Regenerate it; do not tidy it
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anonymous GETs are edge-cached per data centre, so a stale page can look like a defect that isn't one, or hide one that is — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without it the bundle still carries a snapshot of `.env.local`, shipping dev credentials as silent fallbacks — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no secret or env var in this PR (the UAT write key is t8)

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) — no: migration only, nothing reads it
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside `begin…rollback` against production's actual schema, which has drifted from dev — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — `#q2vp7` locally, `#xa1jk` into a real Supabase project with a sign-in on 2026-10-19, `#rg7pv` into UAT's own project on 2026-11-09 — so what this line asks for is a fresh backup, not confidence in an unproven recipe. `docs/decisions/2026-11-09-restore-risk-settled.md`.) — n/a: additive, two new tables
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — section 3's last line

### Rollback

- [x] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement — no code to roll back; 0538 is purely additive and safe to leave in place; dropping it needs a new file (the undo is in its header)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: no surface a person can look at | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-14

### Manual verification

A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: n/a: schema only, no surface a person can look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR body links this plan when the PR is opened
- [ ] Handed to the production release manager — pending: the next release cut

Result: pass

Release manager acknowledgement: pending: next release
