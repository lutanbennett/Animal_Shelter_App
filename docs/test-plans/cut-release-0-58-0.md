# Feature test plan — cut-release-0-58-0

## Header

| | |
|---|---|
| Feature | Cut release `0.58.0`, **MAJOR, and it mails**: move the 28 `unreleased` notes into a new register entry and bump `package.json` to match |
| Backlog item | `docs/backlog.md` → none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-58-0` @ `C:\Development\Animal_Shelter_cut-release-0-58-0` |
| Dev server | not started — this PR changes register data, not the app |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-18 |
| Carries a migration? | no — but **21 migrations** (`0545`–`0565`) sit between the deployed build and `main`. See §3 |
| Tested at SHA | `38ba9596e` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — three files: a `0.58.0` entry holding 28 notes, `package.json`/`package-lock.json`'s version, and the one owed note added to `unreleased` before the cut (`pigrw-mirror-size`), plus the deferred-note answers in `docs/deferred-notes-settled.json`
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json` (version fields), `docs/deferred-notes-settled.json`, this plan. No `src/app/`, no `worker/`, no migrations
- [x] Cards affected identified — **none changes behaviour.** 20 of the 28 notes are card-tagged, 4 are `admin: true`, 4 are plain, **0 are `platform: true`**. Who holds which card today is transient context and is not analysed here. The signed-out public is unaffected
- [x] Anything explicitly **out of scope** written down — (a) the production Worker deploy, Lutan's one job; (b) the release record and handover, written after the deploy in this same worktree; (c) applying `0545`–`0565`, which is a release step and not this PR's (§3); (d) the production runs of `drtre`'s refile scripts and `#uatrf`'s first proven refresh, both of which stay deferred notes

**His instruction, in his words, 2026-12-18:** *"Let's do a major release, email to be sent. Note any gaps in test"* — both halves of the one question the runbook reserves for him, settled in his first message. `major: true` is therefore asserted, not inferred, and the mail presence check in §2 is the one that matters.

**ONE NOTE WAS ADDED BEFORE THE CUT, and it is the deferred-note step working as designed.** `pigrw-mirror-size`'s release-notes line read `n/a: nothing is visible until the Pi runs the new script, at the next release`. This **is** that release and its Pi builds run the script, so the note was owed here and was written: Settings → System status now reports the Pi mirror's size, free space and a filling/full warning. It is `admin: true` and **not** `platform: true` — the tile is `src/app/admin/status/`, the shelter Admin's page; the plan's phrase *"the platform console's"* was about cards, not about which page shows it. **Getting that wrong would have created a product-administrator email class that this release otherwise does not have.**

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (the worktree was cut from `origin/main` at `38ba9596e` minutes earlier; `git rev-list --count HEAD..origin/main` read `0`)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 8s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 96s
=== gates: test — npm test
=== gates: test exited 0 after 65s
=== gates: build — npm run build
=== gates: build exited 0 after 49s
gates: typecheck=0 lint=0 test=0 build=0
```

That is the SECOND run, pasted as it printed. The first run on the same commit printed `build exited 0 after 160s`; the second is warm, which is why its timings are shorter. Both ended `typecheck=0 lint=0 test=0 build=0`.

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit
- [x] **`node scripts/cut-release.mjs 0.58.0 2026-12-18 major --verify --base <built base>` — all 17 assertions passed**, including *every note carried across character-identical, with its role tags, same order* and *nothing invented (note count equal) [28 vs 28]*
- [x] **The `--verify` base was built by hand and the reason is recorded.** `--verify` compares with `origin/main:src/lib/releases.ts`, which stopped being the pre-cut state the moment the cut added the `pigrw` note. The base is `origin/main`'s file **plus exactly that one note**, built with `MSYS_NO_PATHCONV=1 git show origin/main:src/lib/releases.ts` into the session scratchpad and then edited by script. Against that base both the 27 carried notes and the 1 added note are asserted rather than waved through
- [x] **Mail PRESENCE asserted, not inferred from `major: true`** — `majorReleasesSince("0.57.3")` is exactly `["0.58.0"]`, and the control from further back still finds `0.57.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — **`Carried from earlier releases, unanswered: none`** after the 17 answers were written. The 8 raised in this range are answered in `--deferred-reviewed` and durably in `docs/deferred-notes-settled.json`
- [x] `node scripts/check-test-plan.mjs --base origin/main` run the way CI runs it
- [x] The release-notes line below is `n/a`, which is the only honest state on a cut — a tick requires `unreleased` to have *gained* a line and a cut's purpose is to empty it

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status --env production` reviewed before applying — **545 applied, 21 pending** (`0545`–`0565`); *Applied here, no file on `origin/main`: 0*; every applied file with a recorded checksum still matches. 519 rows predate `0518` and carry no checksum, so they cannot be checked — unchanged for seventeen releases
- [ ] `--dry-run` reviewed — pending: run as the first step of §8's apply, against production and UAT, before any build
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration in this PR. Dev is ahead of production by these 21, every one applied by its own feature stream
- [ ] File is re-runnable — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change — n/a: this PR reads no database
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR. Each of the 21 was exercised by its own stream's plan
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [x] Production apply plan stated for the release manager — **apply all 21 to production and to UAT BEFORE any build.** 16 of the 21 name consumer code shipping in this release, so the code would read columns the database does not have. Order: `check-release-order.mjs` for each environment, then `--dry-run`, then the apply, then the production read-only checks

**TWO OF THE 21 ARE ONE-WAY AND BOTH REFUSE RATHER THAN LOSE DATA. This is the sharpest edge in the release and it is why the counts below are run first, on the real databases, not reasoned about.**

| File | What makes it one-way | Its own guard |
|---|---|---|
| `0551_drop_old_bill_tables.sql` | drops `general_bills`, `utility_bills`, `maintenance_bills`, and deletes the activities `bills.general`, `bills.utilities`, `maintenance.bills` from `card_grants`, `role_permissions`, `permission_activities` | **refuses to run** while an old table holds a live row with no counterpart in `bills`/`bill_lines`. Rows a person voided are not counted. Count first: `node scripts/count-old-bill-rows.mjs --env <env>` |
| `0558_retire_old_money_columns.sql` | retires `stock_deliveries.amount`, `stock_receipts.cost`, `clinic_visits.cost`; **there is no down-migration for the values** — the bills it writes hold them | a visit still carrying a typed cost with no bill line gets a bill first; **stock money has no visit to hang a bill on, so any left REFUSES the file** |

- [ ] **Both row counts read on production and on UAT before the apply** — pending: §8's apply plan runs `count-old-bill-rows.mjs` on each before `0551`, and reads `0558`'s own refusal conditions the same way. A refusal here **stops the release** and is reported, not overridden
- [x] **`0558` must not reach a database whose app half is older.** Its own header says so: the previous release reads the dropped columns. So on every environment the apply and the build go together, and no environment is left applied-but-not-built overnight

## 4. Functional checks

- [x] Happy path works end to end — the register was loaded the way `scripts/deploy.mjs` loads it: newest entry `0.58.0` / `2026-12-18` / `major: true` / 28 notes, `unreleased` length 0
- [ ] Data persists — n/a: static data compiled into the build
- [ ] Create / edit / delete all exercised — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: `releases` has many entries; `unreleased` is now empty, its correct post-cut state
- [ ] Invalid input is rejected with a readable message — n/a: no input. The rules that reject bad register data live in `cut-release.mjs --verify` and `deploy.mjs`, and were run in §2
- [x] Boundary cases checked — the note count was fixed before the cut and the cut asserts it (`28 vs 28`); the version ordering, `latestRelease`, and the three-way agreement of `package.json`, the lockfile's top level and its root package were each asserted

### Role access matrix

Analysed by card, as `CLAUDE.md` requires. **This PR changes no access**, so there is no card under test.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/releases` | every note, as Admin sits outside the card system | n/a: no access change in this PR; `/releases` behaves exactly as at `0.57.3` |
| exactly `tax_pack` | `/releases` | only its own card's notes | n/a: as above |
| signed out | `/releases` | refused | n/a: as above |

- [ ] Every login above tested — n/a: this PR changes no access rule, no page and no gate; the register is data read by a page that is unchanged
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual describes features, not the release register
- [ ] Translatable strings go through the translation path — n/a: release notes are not translated; **8 of the 28 notes disclose unread Thai in their own text or their stream's plan**, which is recorded as a gap in §"Left for manual verification" rather than fixed here
- [ ] Mobile viewport (375px) — n/a: no screen changes in this PR
- [ ] Browser console clean — n/a: no screen changes in this PR
- [ ] Network clean — n/a: no screen changes in this PR

## 6. Regression

- [x] The pages nearest the change still work — `/releases` renders from the same `releases` array; the entry was asserted free of `[object Object]` and `undefined`, which is the one way a bad cut shows on that page
- [x] Any shared file touched checked from a second, unrelated page — `src/lib/releases.ts` is also read by `scripts/deploy.mjs` (mail routing) and by `majorReleasesSince`; both were exercised in §2 by loading the file the way each loads it, not by reading it
- [x] Nothing merged from `main` during `sync` was broken by this branch — the four gates ran on the merged tree

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a by shape: a cut closes no backlog item. The one task this touches, `#pigrw` t1, was ticked by its own stream; its release note is published here
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — the two that matter are recorded in `docs/deferred-notes-settled.json` itself (the `admin:` versus `platform:` reading of the mirror tile, and `rmaud-attach`'s step closing without a note being owed), which is where the next release manager looks
- [x] `README.md` still accurate — unchanged by a version bump
- [ ] **Release notes.** — n/a: a cut PR cannot tick this line; the checker holds it to the diff and a tick requires `unreleased` to have *gained* a line, while this PR empties it into the `0.58.0` entry. The 28 notes are the release
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned.** The note count, the mail presence, the pending-migration count and the deferred-note answers are each read from a command's output quoted above, not inferred

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — deferred: release manager
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: a version bump has no band or boundary
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: this PR contains no migration. The release as a whole does, and §3 states the ordering: apply before every build
- [ ] `--env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — deferred: release manager. `0551` and `0558` make this the first release in a long while where the line is not boilerplate
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — deferred: release manager. Already known and stated here so it is not re-derived: `0551` drops three tables and `0558` retires three columns, and **neither has a down-migration for its values**, so "rollback available" is true of the code and false of the schema from the moment `0551` runs

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `uatrf-runbook.md`'s release-notes `n/a` reason says *"the refresh is not switched on yet (UAT key unset)"*; the key was set on 2026-12-14 (`#uatrf` t8), so the stated reason is stale | accepted — the conclusion still holds (operator-only, no refresh proven), and the correction is written into `docs/deferred-notes-settled.json` rather than left in the plan |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Thai wording across this release.** 8 of the 28 notes, or their streams' plans, record Thai that no Thai speaker has read — bills discounts and deposits, the prescription pages, the clinics-and-suppliers merge, the deposits list, the Close deposit form, the Drive links page, the triage page and the new project-folder date field | a Thai speaker, on `test.lannacare.org` after the deploy |
| 2 | **The first release email with an inline logo** (`#rmaud` t10). This is the first mailing release since the relay learned to carry the product mark inline, so whether the image actually displays in a mail client is unknown | Lutan's own inbox, after the production deploy |
| 3 | **Settings → System status, the mirror tile** — the note published here promises size, free space and a filling/full warning. Nobody has seen that tile on production; the `0.51.0` tiles have now gone seventeen releases unseen | a person signed in as Admin on production |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-18

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the three rows above; only the person who looked may tick this

Manual verification by: pending: the three rows above — Thai wording, the first inline-logo release mail, and the mirror tile on production

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-18
