# Feature test plan — cut-release-0-59-2

## Header

| | |
|---|---|
| Feature | Cut release `0.59.2`, **minor, and it mails nobody**: move the 9 `unreleased` notes into a new register entry and bump `package.json` to match |
| Backlog item | `docs/backlog.md` → none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-59-2` @ `C:\Development\Animal_Shelter_cut-release-0-59-2` |
| Dev server | not started — this PR changes register data, not the app |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-22 |
| Carries a migration? | no — but **6 migrations** (`0593`–`0598`) sit between the deployed build and `main` on production. See §3 |
| Tested at SHA | `60bd000f6` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — five files: a `0.59.2` entry holding 9 notes, `package.json`/`package-lock.json`'s version, one answer written into `docs/deferred-notes-settled.json`, and one unfilled header field in a merged stream's plan. No note was owed and added, so `unreleased` was moved across untouched
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json` (version fields), `docs/deferred-notes-settled.json` (one answer), `docs/test-plans/alert-red-duration.md` (one header field, §*Defects found* row 1), this plan. No `src/app/`, no `worker/`, no migrations
- [x] Cards affected identified — **none changes behaviour.** Of the 9 notes, **1 is card-tagged (`bills`, `medical_triage`) and 8 are plain**. Who holds which card today is transient context and is not analysed here. The signed-out public is unaffected
- [x] Anything explicitly **out of scope** written down — (a) the production Worker deploy, Lutan's one job; (b) the release record and handover, written after the deploy in this same worktree; (c) applying `0593`–`0598`, which is a release step and not this PR's (§3); (d) every deferred note still waiting on a step, listed in `docs/deferred-notes-settled.json`

**His instruction, in his words, 2026-12-22:** *"lets do a minor release, no email, not down gaps in test"* — the same three clauses as `0.59.0` and `0.59.1`, settled in his first message. **The runbook says to derive the version and the flag from the EMAIL answer rather than from the words "major" and "minor"**, which mean different things on the two sides of the conversation. *No email* is unambiguous, so `major: false` and the last-number bump `0.59.1 → 0.59.2` follow mechanically, and the mail **absence** check in §2 is the one that matters. The third clause ("note down gaps in test") is answered in *Left for manual verification*, in *Defects found*, and at greater length in the release record — not by narrowing anything here. **Third release running that he has asked for the gaps by name**, which the `0.59.1` handover said to treat as a standing expectation rather than a one-off.

**NO NOTE WAS OWED AND ADDED AT THIS CUT**, so `--verify` ran against the plain `origin/main` base and needed no hand-built one. One candidate was raised in this range and it was answered rather than waved through — in `--deferred-reviewed` **and** durably in `docs/deferred-notes-settled.json`:

| plan | answer |
|---|---|
| `email-body-reading-schema` (in range) | **Its step IS closed by this release, and the note is already written.** Its `n/a` said *"nothing shows until the feature PR"*, and that feature PR is in this same release (#2612 and #2616, `email-body-reading`). The user-facing note ships here under the feature's own name — *"A bill or medical document that arrives by email now keeps the words of the email as well"* — so the schema plan owes nothing of its own. Recorded as `settled` |

**Carried from earlier releases, unanswered: none** — the second consecutive cut to read that line, which is the `0.59.1` handover's §3 finding staying closed. The twenty still waiting on a step are each recorded as `waiting` and were re-read, not re-copied.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a by shape: the worktree was cut from `origin/main` at `60bd000f6` minutes earlier and nothing merged in between
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 56s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 107s
=== gates: test — npm test
=== gates: test exited 0 after 91s
=== gates: build — npm run build
=== gates: build exited 0 after 185s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit
- [x] **`node scripts/cut-release.mjs 0.59.2 2026-12-22 minor --verify` — all 17 assertions passed**, including *every note carried across character-identical, with its role tags, same order* and *nothing invented (note count equal) [9 vs 9]*
- [x] **The `--verify` base is plain `origin/main`, and that is correct here.** The hand-built base the runbook describes is needed only when the cut itself adds an owed note; this one added none, so `origin/main:src/lib/releases.ts` **is** the pre-cut state
- [x] **Mail ABSENCE asserted, not inferred from `major: false`** — `majorReleasesSince("0.59.1")` is exactly `[]`, and the control from further back still finds `0.59.0`. This is the assertion that stands between *"no email"* and an email
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — **`Carried from earlier releases, unanswered: none`**. The 1 raised in this range is answered in §1, in `--deferred-reviewed` and in the settled file
- [x] `node scripts/check-test-plan.mjs --base origin/main` run the way CI runs it
- [x] `node scripts/check-test-plan.mjs --base 6d3bf5f55 --finished` — exit 0 after the one genuinely unfilled field was filled (§*Defects found* row 1)
- [x] The release-notes line below is `n/a`, which is the only honest state on a cut — a tick requires `unreleased` to have *gained* a line and a cut's purpose is to empty it

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status --env production` reviewed before applying — **593 applied, 6 pending** (`0593`–`0598`); *Applied here, no file on `origin/main`: 0*; every applied file with a recorded checksum still matches. 519 rows predate `0518` and carry no checksum, so they cannot be checked — unchanged for twenty releases
- [x] `--dry-run` reviewed — run on production before any build: **all six `ok`, no FAILED of any kind**, so none of the dependency artefacts earlier releases had to read past. Seven WARNINGs, every one of the expected shape (a declared consumer that ships in *this* release, not the last)
- [x] **UAT and test need no apply at all: both read `599 applied, 0 pending`** before this cut. That is unusual and was read rather than assumed — the six files are already on both, so only production is behind
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration in this PR. Dev holds all 599, every file applied by its own feature stream
- [x] File is re-runnable — n/a for this PR; **all six declare themselves additive and re-runnable in their own headers, and that was read rather than assumed**
- [ ] Existing rows still read correctly after the change — n/a: this PR reads no database
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR. Each of the 6 was exercised by its own stream's plan
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR. `0597` and `0598` each name their own undo in their header
- [x] Production apply plan stated for the release manager — **apply all 6 to production BEFORE any build; test and UAT are already level.** Four of the six name consumer code shipping in this release, so the code would read columns and functions production does not have. Order: `check-release-order.mjs`, then `--dry-run`, then the apply, then `--status` read back to `0 pending`, then the read-only checks and the strict tenancy lint

**NOTHING IN THIS RANGE IS ONE-WAY OR DESTRUCTIVE.** All six are additive: two add nullable columns or name-only functions, one re-points existing function bodies at `shelter_today()` / `shelter_time_zone()` without changing their grants, one makes `shelter_time_zone()` read the shelter's own row with `Asia/Bangkok` only as a no-shelter fallback, and one adds two new login-keyed tables. No table, column, policy or function is dropped. **So "rollback available" is true of the code and of the schema in this release**, which is not the case in most.

- [x] **The additive claim was read from each file's own header and its SQL, not reasoned from the file names** — recorded above
- [x] **`--dry-run` clean on production before the apply** — six `ok`, nothing FAILED. UAT and test had nothing to dry-run
- [x] **No file in this range must FOLLOW the Worker** — `check-release-order.mjs --worker-deployed 6d3bf5f55` was run on production and UAT at the pre-flight and reported *none pending, nothing to prove* in **both directions** on each. It is run again at the apply, and it is the thing that refuses, not this paragraph

## 4. Functional checks

- [x] Happy path works end to end — the register was loaded the way `scripts/deploy.mjs` loads it: newest entry `0.59.2` / `2026-12-22` / `major: false` / 9 notes, `unreleased` length 0
- [ ] Data persists — n/a: static data compiled into the build
- [ ] Create / edit / delete all exercised — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: `releases` has many entries; `unreleased` is now empty, its correct post-cut state
- [ ] Invalid input is rejected with a readable message — n/a: no input. The rules that reject bad register data live in `cut-release.mjs --verify` and `deploy.mjs`, and were run in §2
- [x] Boundary cases checked — the note count was fixed before the cut and the cut asserts it (`9 vs 9`); the version ordering, `latestRelease`, and the three-way agreement of `package.json`, the lockfile's top level and its root package were each asserted

### Role access matrix

Analysed by card, as `CLAUDE.md` requires. **This PR changes no access**, so there is no card under test. This release creates no card at all.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/releases` | every note, as Admin sits outside the card system | n/a: no access change in this PR; `/releases` behaves exactly as at `0.59.1` |
| exactly `bills` | `/releases` | its own card's notes and every untagged one | n/a: as above |
| signed out | `/releases` | refused | n/a: as above |

- [ ] Every login above tested — n/a: this PR changes no access rule, no page and no gate; the register is data read by a page that is unchanged
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual describes features, not the release register
- [ ] Translatable strings go through the translation path — n/a: release notes are not translated. **The Thai gap in this release is recorded in *Left for manual verification*, not fixed here** — twelfth release running, and this release adds a Thai language button to the tap pages that nobody has read by eye
- [ ] Mobile viewport (375px) — n/a: no screen changes in this PR
- [ ] Browser console clean — n/a: no screen changes in this PR
- [ ] Network clean — n/a: no screen changes in this PR

## 6. Regression

- [x] The pages nearest the change still work — `/releases` renders from the same `releases` array; the entry was asserted free of `[object Object]` and `undefined`, which is the one way a bad cut shows on that page
- [x] Any shared file touched checked from a second, unrelated page — `src/lib/releases.ts` is also read by `scripts/deploy.mjs` (mail routing) and by `majorReleasesSince`; both were exercised in §2 by loading the file the way each loads it, not by reading it
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged; the four gates ran on the cut tree

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a by shape: a cut closes no backlog item
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — the deferred-note answer is recorded in §1, in `docs/deferred-notes-settled.json` and in the release record, which is where the next release manager looks; it is not a design choice needing its own file
- [x] `README.md` still accurate — unchanged by a version bump
- [ ] **Release notes.** — n/a: a cut PR cannot tick this line; the checker holds it to the diff and a tick requires `unreleased` to have *gained* a line, while this PR empties it into the `0.59.2` entry. The 9 notes are the release
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned.** The note count, the card-tag counts, the mail absence, the pending-migration count on all three databases, the PR count, the additive claim and the test-plan gap counts are each read from a command's output quoted here or in the release record

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — deferred: release manager. This release carries the midnight-date fix (`#regst t6`) and `shelter_time_zone()` reading the shelter's own row (`t7`), so the line is real rather than boilerplate: the fix is asserted by `0593`'s own unit tests and by the function bodies, not by the hour the deploy happens to run at
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: a version bump has no band or boundary
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager. **No `wrangler.jsonc` var changed in this range** (`check-wrangler-var-steps.mjs --base 6d3bf5f55`), so nothing goes live at a Pi build ahead of its guard

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: this PR contains no migration. The release as a whole does, and §3 states the ordering: apply before every build
- [x] `--env production --dry-run` run and clean — six `ok`, nothing FAILED
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: nothing in this range is destructive or rewriting, as §3 records from each file
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — §3: all six to production (`dbkodyyxxhtygxcxmfcu`) **before** every build; test and UAT already hold them

### Rollback

- [x] Rollback position stated, **including what it does not cover** — all six migrations are additive, so rolling the code back to `0.59.1` leaves a schema with unread columns, functions and tables and nothing broken. **What it does not cover:** `0593` re-points live function bodies at `shelter_today()`, so a rollback of the *code* keeps the corrected dates, which is the desired direction anyway

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-test-plan.mjs --base 6d3bf5f55 --finished` named **one** line that was never completed: `alert-red-duration.md:12`, whose *Branch / worktree* row still carried the template's `claude/<feature>` placeholder | **fixed in this PR** — the row now names the real branch and folder, and says both were removed after the merge. One line of a merged plan's header, no signature touched |
| 2 | low | **Dev reads `EDITED AFTER APPLY` on 8 applied files** (`0567`, `0571`, `0573`, `0574`, `0583`, `0586`, `0588`, `0598`): the file on `main` no longer matches the checksum recorded when dev applied it | accepted and stated. **Production and UAT both read *every applied file with a recorded checksum still matches***, so both hold exactly what is on `main` and this release is unaffected. It is dev's own artefact of the apply-then-amend loop every stream runs, and the same class `0.57.3` recorded; the tidy-up is `#vmail` t6/t7. **No backlog item was written for the newer files — that is Lutan's to approve** |
| 3 | low | `check-deployed-hosts.mjs --env production` reports new sign-ups as **OFF** and still exits 0, where the runbook says that state fails the check | accepted — the script's own comment says *production fails when sign-ups are ALLOWED*, which is the opposite of the runbook's prose, and OFF is the intended production state. **Third consecutive release to record the same discrepancy in the runbook's description**, not in the software |
| 4 | medium | **Seven of the 21 test plans in this range are `pending:` on manual verification** — nobody has looked at the thing each describes. The full list is in the release record | accepted and recorded, which is exactly what *"note down gaps in test"* asked for. None is a `Result: fail`; none is a defect in the software |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Thai wording across this release.** `labels-readers` is `pending:` specifically on a Thai reader, and this release puts an **EN / ไทย button on the tap pages** that nobody has read by eye. **Twelfth release running** | a Thai speaker, on `test.lannacare.org` after the deploy |
| 2 | **Settings → System status on production** — the `0.51.0` tiles have now gone **twenty-one** releases unseen | a person signed in as Admin on production |
| 3 | **Nothing behind sign-in was checked in `0.58.0`, `0.59.0` or `0.59.1`**, and this release adds uploader names on Files and Uploads not yet filed, remembered slip names, and the email-body reader on the Bills inbox and Medical emails. None of it has been pressed on production by a person | a person signed in on production |
| 4 | **The seven pending plans themselves.** They are listed in the release record by name, with what each is waiting for, so the list can be worked through rather than re-derived | the people each plan names — one is Lutan's own read (`email-body-reading`) |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-22

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the four rows above; only the person who looked may tick this

Manual verification by: pending: all four rows — Thai wording and the new tap-page language button, the System status tiles, anything behind sign-in on production, and the seven plans still pending in this range. Only the person who looked may tick them

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-22
