# Feature test plan — cut-release-0-59-3

## Header

| | |
|---|---|
| Feature | Cut release `0.59.3`, **minor, and it mails nobody**: move the 4 `unreleased` notes into a new register entry and bump `package.json` to match |
| Backlog item | `docs/backlog.md` → none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-59-3` @ `C:\Development\Animal_Shelter_cut-release-0-59-3` |
| Dev server | not started — this PR changes register data, not the app |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-22 |
| Carries a migration? | no — but **5 migrations** (`0599`–`0603`) sit between the deployed build and `main`, on production **and on UAT**. See §3 |
| Tested at SHA | `f1e3c9e14` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — three files: a `0.59.3` entry holding 4 notes, and `package.json`/`package-lock.json`'s version. No note was owed and added, so `unreleased` was moved across untouched
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json` (version fields), this plan. No `src/app/`, no `worker/`, no migrations, and **no edit to any merged stream's plan** (unlike `0.59.2`, where one unfilled header field had to be filled)
- [x] Cards affected identified — **none changes behaviour.** Of the 4 notes, **2 are card-tagged** (`residents`; `correct_bills`), **1 is `admin: true`** and **1 is plain**. Who holds which card today is transient context and is not analysed here. The signed-out public sees one of the four (the animal media page), which was already live behaviour from its own stream
- [x] Anything explicitly **out of scope** written down — (a) the production Worker deploy, Lutan's one job; (b) the release record and handover, written after the deploy in this same worktree; (c) applying `0599`–`0603`, which is a release step and not this PR's (§3); (d) every deferred note still waiting on a step, listed in `docs/deferred-notes-settled.json`

**His instruction, in his words, 2026-12-22:** *"lets do a minor release, no email, take note of gaps in test"* — the same three clauses as `0.59.0`, `0.59.1` and `0.59.2`, settled in his first message. **The runbook says to derive the version and the flag from the EMAIL answer rather than from the words "major" and "minor"**, which mean different things on the two sides of the conversation. *No email* is unambiguous, so `major: false` and the last-number bump `0.59.2 → 0.59.3` follow mechanically, and the mail **absence** check in §2 is the one that matters. The third clause is answered in *Left for manual verification*, in *Defects found*, and at greater length in the release record. **Fourth release running that he has asked for the gaps by name**, which the `0.59.1` handover said to treat as a standing expectation rather than a one-off.

**NO NOTE WAS OWED AND ADDED AT THIS CUT**, so `--verify` ran against the plain `origin/main` base and needed no hand-built one. Three candidates were raised in this range and each was answered rather than waved through, in `--deferred-reviewed`:

| plan | answer |
|---|---|
| `drop-th-columns` | **Its step IS closed by this release** — `0600` goes on production here — **and no note is owed even so.** Its own reason says nothing visible changes once it is applied: the labels the `_th` columns fed have been live for several releases, and `labels-readers-rest` in this same range records Thai and English display as unchanged for every user |
| `time-zone-step-4` | **Its step IS closed by this release** — `0599` goes on production here — **and no note is owed.** Every shelter is `Asia/Bangkok` today and the setting is not editable on any screen, so nothing a user sees changes |
| `uat-drive-placeholder-unique` | **Step not closed, and no note is owed in any case.** It fixes an operator copy into UAT; nothing on production changes for a shelter user, Admin or product administrator. Its own waiting step — a refresh running past `memes` to 129 of 129 — needs the production Worker deploy that *this* release performs, so the proof becomes possible after it, not during it |

**Carried from earlier releases, unanswered: none** — the third consecutive cut to read that line. The twenty still waiting on a step are recorded as `waiting` and were re-read, not re-copied.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a by shape: the worktree was cut from `origin/main` at `f1e3c9e14` minutes earlier and nothing merged in between
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 77s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 133s
=== gates: test — npm test
=== gates: test exited 0 after 86s
=== gates: build — npm run build
=== gates: build exited 0 after 213s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit
- [x] **`node scripts/cut-release.mjs 0.59.3 2026-12-22 minor --verify` — all 17 assertions passed**, including *every note carried across character-identical, with its role tags, same order* and *nothing invented (note count equal) [4 vs 4]*
- [x] **The `--verify` base is plain `origin/main`, and that is correct here.** The hand-built base the runbook describes is needed only when the cut itself adds an owed note; this one added none, so `origin/main:src/lib/releases.ts` **is** the pre-cut state
- [x] **Mail ABSENCE asserted, not inferred from `major: false`** — `majorReleasesSince("0.59.2")` is exactly `[]`, and the control from further back still finds `0.59.0`. This is the assertion that stands between *"no email"* and an email
- [x] `node scripts/check-release-guards.mjs` — exit 0, all twelve guards
- [x] `node scripts/check-deferred-notes.mjs` — **`Carried from earlier releases, unanswered: none`**. The 3 raised in this range are answered in §1 and in `--deferred-reviewed`
- [x] `node scripts/check-test-plan.mjs --base origin/main` run the way CI runs it
- [x] `node scripts/check-test-plan.mjs --base a44c489a665d --finished --except docs/test-plans/cut-release-0-59-3.md` — **exit 0 with nothing to fix**, first time in two releases that no merged plan was left half-written
- [x] The release-notes line below is `n/a`, which is the only honest state on a cut — a tick requires `unreleased` to have *gained* a line and a cut's purpose is to empty it
- [x] **`npm run audit:register` — exit 0**, one high advisory, registered and still assessed unreachable. `npm run audit:prod` exits 1 on the same advisory by design, because it fails on *any* high
- [x] **The severity was read from the JSON, never from `npm audit`'s grouped heading** — the handover's own warning, which this session's predecessor got wrong. The text output says *8 vulnerabilities (4 moderate, 4 high)*, which counts **packages**; the JSON gives **one high advisory** (`GHSA-5j98-mcp5-4vw2`, `glob`) and six moderates
- [x] **The strict tenancy lint reads `0 flagged`** — the `0.59.2` handover's headline finding (`shelter_time_zone()` left owned by `postgres`) is closed by `0599` in this very range. Re-measured here, not inherited: `0 flagged (0 views, 0 functions, 0 tables missing definer_all), 44 allowed by name, 0 stale`

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status --env production` reviewed before applying — **599 applied, 5 pending** (`0599`–`0603`); *Applied here, no file on `origin/main`: 0*; every applied file with a recorded checksum still matches. 519 rows predate `0518` and carry no checksum, so they cannot be checked — unchanged for twenty-one releases
- [x] **UAT is behind by the same five, which is NOT the usual shape** — `599 applied, 5 pending` on UAT too. Last release it was production alone; the release before, production as always. **Read on all three rather than assumed**: dev (which the test site serves) reads `604 applied, 0 pending`
- [ ] `--dry-run` reviewed — pending: run on production and UAT at the apply step, before any build
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration in this PR. Dev holds all 604, every file applied by its own feature stream
- [ ] File is re-runnable — n/a: no migration in this PR; each of the five pending files declares itself additive and re-runnable in its own header, read rather than assumed
- [ ] Existing rows still read correctly after the change — n/a: this PR reads no database
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR. Each of the 5 was exercised by its own stream's plan
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [x] Production **and UAT** apply plan stated for the release manager — **apply all 5 to production and to UAT BEFORE any build.** `0601` and `0603` both name consumer code shipping in this release, so the code would read columns and functions those databases do not have. Order per environment: `check-release-order.mjs`, then `--dry-run`, then the apply, then `--status` read back to `0 pending`

**ONE FILE IN THIS RANGE IS NOT PURELY ADDITIVE, AND IT IS THE ONE TO READ.** `0600_drop_th_columns.sql` **drops columns** — that is its purpose. Rolling the code back to `0.59.2` is still safe, because every reader moved onto labels in `0.59.2`'s own range and in `labels-readers-rest` here; but **the schema change itself is one-way**, which was not true of the previous release. `0599` re-owns a function, `0601` merges two boolean flags, `0602` adds tables, `0603` relaxes a lock. **So "rollback available" is true of the code and NOT of the schema in this release**, and that is the opposite of what the `0.59.2` record could say.

- [x] **The additive-or-not claim was read from each file's own SQL, not reasoned from the file names** — recorded above
- [ ] **`--dry-run` clean on production and UAT before the apply** — pending: the apply step
- [ ] **No file in this range must FOLLOW the Worker** — pending: `check-release-order.mjs --worker-deployed a44c489a665d` is run on production and UAT at the apply, and it is the thing that refuses, not this paragraph

## 4. Functional checks

- [x] Happy path works end to end — the register was loaded the way `scripts/deploy.mjs` loads it: newest entry `0.59.3` / `2026-12-22` / `major: false` / 4 notes, `unreleased` length 0
- [ ] Data persists — n/a: static data compiled into the build
- [ ] Create / edit / delete all exercised — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: `releases` has many entries; `unreleased` is now empty, its correct post-cut state
- [ ] Invalid input is rejected with a readable message — n/a: no input. The rules that reject bad register data live in `cut-release.mjs --verify` and `deploy.mjs`, and were run in §2
- [x] Boundary cases checked — the note count was fixed before the cut and the cut asserts it (`4 vs 4`); the version ordering, `latestRelease`, and the three-way agreement of `package.json`, the lockfile's top level and its root package were each asserted

### Role access matrix

Analysed by card, as `CLAUDE.md` requires. **This PR changes no access**, so there is no card under test. This release creates no card at all.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/releases` | every note, as Admin sits outside the card system | n/a: no access change in this PR; `/releases` behaves exactly as at `0.59.2` |
| exactly `residents` | `/releases` | its own card's notes and every untagged one | n/a: as above |
| signed out | `/releases` | refused | n/a: as above |

- [ ] Every login above tested — n/a: this PR changes no access rule, no page and no gate; the register is data read by a page that is unchanged
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual describes features, not the release register
- [ ] Translatable strings go through the translation path — n/a: release notes are not translated. **The Thai gap is recorded in *Left for manual verification*, not fixed here** — thirteenth release running
- [ ] Mobile viewport (375px) — n/a: no screen changes in this PR
- [ ] Browser console clean — n/a: no screen changes in this PR
- [ ] Network clean — n/a: no screen changes in this PR

## 6. Regression

- [x] The pages nearest the change still work — `/releases` renders from the same `releases` array; the entry was asserted free of `[object Object]` and `undefined`, which is the one way a bad cut shows on that page
- [x] Any shared file touched checked from a second, unrelated page — `src/lib/releases.ts` is also read by `scripts/deploy.mjs` (mail routing) and by `majorReleasesSince`; both were exercised in §2 by loading the file the way each loads it, not by reading it
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged; the four gates ran on the cut tree

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a by shape: a cut closes no backlog item
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — the three deferred-note answers are recorded in §1 and in the release record, which is where the next release manager looks; none is a design choice needing its own file
- [x] `README.md` still accurate — unchanged by a version bump
- [ ] **Release notes.** — n/a: a cut PR cannot tick this line; the checker holds it to the diff and a tick requires `unreleased` to have *gained* a line, while this PR empties it into the `0.59.3` entry. The 4 notes are the release
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned.** The note count, the card-tag counts, the mail absence, the pending-migration count on all three databases, the PR count, the one-way claim about `0600`, the advisory severities and the test-plan gap counts are each read from a command's output quoted here or in the release record

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — deferred: release manager. This release completes the shelter-time-zone work (`#regst` t8 and t9: the app, the once-a-day jobs and the scripts all read the shelter's own zone), so the line is real rather than boilerplate — and `0599` re-owns `shelter_time_zone()`, whose failure mode is a **silent** `Asia/Bangkok` fallback that every shelter's current value would mask
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: a version bump has no band or boundary
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager. **No `wrangler.jsonc` var changed in this range** (`check-wrangler-var-steps.mjs --base a44c489a665d`: *No wrangler.jsonc var changed*), so nothing goes live at a Pi build ahead of its guard

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: this PR contains no migration. The release as a whole does, and §3 states the ordering: apply to production and UAT before every build
- [ ] `--env production --dry-run` run and clean — pending: the apply step
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — pending: `0600` drops columns, so this one is real. Checked at the apply step before the dry-run
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — §3: all five to production (`dbkodyyxxhtygxcxmfcu`) **and to UAT** (`fsjagxmxjosauwmxwype`) **before** every build; dev already holds them

### Rollback

- [x] Rollback position stated, **including what it does not cover** — rolling the code back to `0.59.2` is safe: every reader of the dropped `_th` columns moved onto labels in `0.59.2`'s range and in this one. **What it does not cover:** `0600` drops columns, so the *schema* cannot be rolled back — the columns would have to be re-created and refilled from the labels that replaced them. `0603` also relaxes the deceased-visit lock, and a code rollback re-tightens it while leaving any visit already recorded under the relaxed rule in place

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | **Eight of the 25 test plans in this range are `pending:` on manual verification** — nobody has looked at the thing each describes, and one of the eight is `record-0-59-2`, the *previous* release's own record. The full list is in the release record | accepted and recorded, which is exactly what *"take note of gaps in test"* asked for. None is a `Result: fail`; none is a defect in the software. **The manual gap is now two releases deep** |
| 2 | low | **Dev reads `EDITED AFTER APPLY` on applied files** — the file on `main` no longer matches the checksum recorded when dev applied it | accepted and stated. **Production reads *every applied file with a recorded checksum still matches*.** It is dev's own artefact of the apply-then-amend loop every stream runs; the tidy-up is `#vmail` t6/t7. Re-measured at the apply step rather than copied from `0.59.2` |
| 3 | low | `check-deployed-hosts.mjs --env production` reports new sign-ups as **OFF** and still exits 0, where the runbook says that state fails the check | accepted — the script's own comment says *production fails when sign-ups are ALLOWED*, which is the opposite of the runbook's prose, and OFF is the intended production state. **Fourth consecutive release to record the same discrepancy in the runbook's description**, not in the software. The runbook prose is what should change |
| 4 | low | `npm run audit:prod` exits **1**, and its text output reads *4 high* | accepted, and it is not four. The JSON gives **one** high advisory (`GHSA-5j98-mcp5-4vw2`, `glob`), registered with a decision file and assessed unreachable; `npm audit`'s heading counts packages, not advisories. `npm run audit:register` — the check that knows about the register — exits **0** |
| 5 | low | **The first CI run went red on `test-plan`, and it was this plan's own line 72**: `— n/a for this PR` with no colon, where the checker requires the reason to follow `n/a:` immediately. **The local run had been misread**: `node scripts/check-test-plan.mjs … \| tail -10; echo exit=$?` reports `tail`'s status, not the script's, so a genuine exit 1 printed as 0 and its closing *every line is ticked* line printed regardless | **fixed in this PR**, and every other pre-flight check was then re-run writing to a file so its own exit code could be read — all ten are genuinely 0. The lesson is the pipe, not the colon: a check read through `\| tail` has not been read |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Thai wording across this release.** `labels-readers-rest` is `pending:` specifically on *Thai on public pages and resident edit*, and `drop-th-columns` is `pending:` on *the website settings save with a Thai field, pressed and read back* — and this release **drops the `_th` columns those screens used to read**. That pairing is the one worth a person's eye. **Thirteenth release running** | a Thai speaker, on `test.lannacare.org` after the deploy |
| 2 | **Settings → System status on production** — the `0.51.0` tiles have now gone **twenty-two** releases unseen | a person signed in as Admin on production |
| 3 | **Nothing behind sign-in was checked in `0.58.0`, `0.59.0`, `0.59.1` or `0.59.2`** — five releases stacked with this one. This release adds the Animal names tab on Remembered names, the Add a bill page, Settings' Pinned and Recently used sections, and an animal's media page on the public website | a person signed in on production |
| 4 | **The eight pending plans themselves.** They are listed in the release record by name, with what each is waiting for, so the list can be worked through rather than re-derived | the people each plan names |
| 5 | **A UAT refresh running past `memes` to 129 of 129.** `uat-drive-placeholder-unique` waits on exactly this, and the fix only reaches the Worker that runs it at **this release's production deploy** — so the proof is possible from now on, and was not before | the release manager or Lutan, on the UAT console after this deploy |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-22

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the five rows above; only the person who looked may tick this

Manual verification by: pending: all five rows — Thai wording where this release drops the `_th` columns, the System status tiles, anything behind sign-in on production, the eight plans still pending in this range, and a UAT refresh reaching 129 of 129. Only the person who looked may tick them

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-22
