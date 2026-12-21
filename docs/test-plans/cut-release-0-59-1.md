# Feature test plan — cut-release-0-59-1

## Header

| | |
|---|---|
| Feature | Cut release `0.59.1`, **minor, and it mails nobody**: move the 25 `unreleased` notes into a new register entry and bump `package.json` to match |
| Backlog item | `docs/backlog.md` → none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-59-1` @ `C:\Development\Animal_Shelter_Cut-release-0-59-1` |
| Dev server | not started — this PR changes register data, not the app |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-21 |
| Carries a migration? | no — but **13 migrations** (`0580`–`0592`) sit between the deployed build and `main`. See §3 |
| Tested at SHA | `262ec75bc` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — four files: a `0.59.1` entry holding 25 notes, `package.json`/`package-lock.json`'s version, and four answers written into `docs/deferred-notes-settled.json`. No note was owed and added, so `unreleased` was moved across untouched
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json` (version fields), `docs/deferred-notes-settled.json` (four answers), this plan. No `src/app/`, no `worker/`, no migrations
- [x] Cards affected identified — **none changes behaviour.** Of the 25 notes, **19 are card-tagged, 4 plain, 1 `admin: true` and 1 `platform: true`**. Who holds which card today is transient context and is not analysed here. The signed-out public is unaffected
- [x] Anything explicitly **out of scope** written down — (a) the production Worker deploy, Lutan's one job; (b) the release record and handover, written after the deploy in this same worktree; (c) applying `0580`–`0592`, which is a release step and not this PR's (§3); (d) every deferred note still waiting on a step, listed in `docs/deferred-notes-settled.json`

**His instruction, in his words, 2026-12-21:** *"Let's do a minor release, no email take not of gaps in test"* — both halves of the one question the runbook reserves for him, settled in his first message. **The runbook says to derive the version and the flag from the EMAIL answer rather than from the words "major" and "minor"**, which mean different things on the two sides of the conversation. *No email* is unambiguous, so `major: false` and the last-number bump `0.59.0 → 0.59.1` follow mechanically, and the mail **absence** check in §2 is the one that matters. The third clause is answered in *Left for manual verification*, in *Defects found*, and at greater length in the release record — not by narrowing anything here.

**This is by a wide margin the largest release that will mail nobody.** 25 notes against a previous no-email high of 7 (`0.55.2`), on 50 PRs and 366 commits. Every one of the last fourteen releases has had middle-number bump ⟺ mails and last-number bump ⟺ does not, and that convention is kept here. **It is his call and it was made in his own first message**; it is recorded because the size of the range is the kind of thing a later reader will want to know was seen rather than missed.

**NO NOTE WAS OWED AND ADDED AT THIS CUT**, so `--verify` ran against the plain `origin/main` base and needed no hand-built one. Four candidates were raised and each was answered rather than waved through — **two in this range, through `--deferred-reviewed`, and two carried from earlier releases, which are now written into `docs/deferred-notes-settled.json` so they stop recurring at every cut**:

| plan | answer |
|---|---|
| `fold-deposits` (in range) | **Still open, no note owed.** An operator script whose production load has not been run; its own plan is `pending:` on Lutan reading what folded and what did not. Recorded as `waiting` |
| `slip-duplicates-doors` (in range) | **Never owed.** It fixes the still-unreleased slip transaction ID from #2598, **whose own note ships in this very release**, so that note covers the fix. Recorded as `settled` |
| `emhld-owner-types` (carried) | **Partly closed, and its notes are already written.** Every path this release switches on — a photo with no resident, a bill photo on the delivery forms, the blood test / procedure / maintenance forms — carries its own note here. What stays greyed is `#hldrs`, still open. Recorded as `waiting` |
| `emhld-timer` (carried) | **Never owed.** Its reason has two halves and the first settles it: nobody sees held files filing themselves sooner. The Worker deploy that closed the second half shipped in `0.59.0`. Recorded as `settled` |

**Why the last two were raised again at all, and why writing them down was the fix:** both were answered at the `0.59.0` cut through `--deferred-reviewed` only. That flag is a gate on *writing*, not a record, so the answers vanished with the command and the same two questions came back. The runbook says the durable answer belongs in the settled file or the plan; this cut put them in the file.

**One audience observation, recorded and NOT fixed** (a release writes no commits): this release carries a `platform: true` note — the console's per-shelter waiting cards — and **a minor release mails nobody**, so the product administrators will not be emailed about it. It appears on the platform console and nowhere else. That is the correct behaviour of a no-email release and not a fault; it is named here because `0.59.0`'s record flagged the opposite shape (a platform-level change written as a plain string) and the next reader should not confuse the two.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a by shape: the worktree was cut from `origin/main` at `262ec75bc` minutes earlier and nothing merged in between
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 8s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 101s
=== gates: test — npm test
=== gates: test exited 0 after 67s
=== gates: build — npm run build
=== gates: build exited 0 after 50s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit
- [x] **`node scripts/cut-release.mjs 0.59.1 2026-12-21 minor --verify` — all 17 assertions passed**, including *every note carried across character-identical, with its role tags, same order* and *nothing invented (note count equal) [25 vs 25]*
- [x] **The `--verify` base is plain `origin/main`, and that is correct here.** The hand-built base the runbook describes is needed only when the cut itself adds an owed note; this one added none, so `origin/main:src/lib/releases.ts` **is** the pre-cut state
- [x] **Mail ABSENCE asserted, not inferred from `major: false`** — `majorReleasesSince("0.59.0")` is exactly `[]`, and the control from further back still finds `0.59.0`. This is the assertion that stands between *"no email"* and an email
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — **`Carried from earlier releases, unanswered: none`** after the four answers above were written. The 2 raised in this range are answered in §1 and in `--deferred-reviewed`
- [x] `node scripts/check-test-plan.mjs --base origin/main` run the way CI runs it
- [x] The release-notes line below is `n/a`, which is the only honest state on a cut — a tick requires `unreleased` to have *gained* a line and a cut's purpose is to empty it

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status --env production` reviewed before applying — **580 applied, 13 pending** (`0580`–`0592`); *Applied here, no file on `origin/main`: 0*; every applied file with a recorded checksum still matches. 519 rows predate `0518` and carry no checksum, so they cannot be checked — unchanged for nineteen releases
- [x] `--dry-run` reviewed — run on production and on UAT before any build. **Two files reported FAILED on each, the same two** (`0586`, `0588`), every one carrying the script's own *"NOT a fault in …: it runs cleanly after …"*. **No file failed with every earlier file applied**, which is how a real blocker is told from an artefact: `0586` reads `bills.no_invoice_reason` which `0580` adds, and `0588` calls `private.waiting_counts_for()` which `0585` creates, and the dry run rolls each file back before the next
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration in this PR. Dev is ahead of production by these 13, every one applied by its own feature stream
- [x] File is re-runnable — n/a for this PR; **all thirteen declare themselves re-runnable in their own headers, and that was read rather than assumed**
- [ ] Existing rows still read correctly after the change — n/a: this PR reads no database
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR. Each of the 13 was exercised by its own stream's plan
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [x] Production apply plan stated for the release manager — **apply all 13 to production, test and UAT BEFORE any build.** Twelve of the thirteen name consumer code shipping in this release, so the code would read columns and functions the database does not have. Order: `check-release-order.mjs` for each environment, then `--dry-run`, then the apply, then the read-only checks and the tenancy lint

**ONE OF THE 13 IS ONE-WAY, and one makes a data change worth naming.**

| File | What makes it one-way | What was checked before applying |
|---|---|---|
| `0581_drop_clinic_id_map.sql` | drops `public.clinic_id_map`, the one-off clinic-to-supplier pairing table `0564` created and read. There is no down-migration for its rows | its header's claim that nothing reads it was checked on dev before the file was written (`pg_depend`, foreign keys, function bodies and views all empty), and it carries **explicit rebuild SQL** in its own header for the only case that would need it. `0581` takes no cascade, so an unknown dependant fails loudly rather than silently |

| File | The data change | Why it is right |
|---|---|---|
| `0585_review_hub_counts.sql` | creates the card **"What is waiting"** (`review_hub`, activity `hub.waiting`) and **gives it once to every existing role that is not Admin** | this is the card system working as `CLAUDE.md` requires: a new activity gets a new card, and the card applies the access that lets the activity be performed. The grant is made **only the first time** (when `review_hub` has no grant yet), so a re-run never gives it back to a role it has since been removed from, and a role created later gets it only when somebody assigns it. Admin needs no grant and gets none |

**AND THE `0564` REFUSAL IS STILL ARMED FOR A FRESH REPLAY, which `0581` does not change.** `0564` raises until `clinic_id_map` has an entry per clinic, and `0581` drops the table straight after `0564` creates it, so a replay stays sound **only once the pairing file exists**. An incremental apply to production, test or UAT is unaffected — `0564` is long applied on all three and the runner skips it. A rebuilt environment, a new shelter's project, or a UAT refresh that *replays* rather than copies still stops, and the file it needs is a person's to supply. **Nothing in this release is to "tidy" that by editing `0564`.**

- [x] **The one-way drop's precondition read from the file and its own checks, not reasoned** — recorded above
- [x] **`--dry-run` clean on production and UAT before the apply** — run on both before the PR was opened; the two FAILEDs on each are dependency artefacts, read by their own *"NOT a fault in …"* sentence rather than counted. UAT also prints one WARNING, that `0587`'s declared consumer differs from release `0.59.0` — which is expected, because that consumer ships in **this** release and not the last one
- [x] **No file in this range must FOLLOW the Worker** — `check-release-order.mjs` was run on production and UAT at the pre-flight and reported *none pending, nothing to prove* in **both directions**. It is run again per environment at the apply, and it is the thing that refuses, not this paragraph

## 4. Functional checks

- [x] Happy path works end to end — the register was loaded the way `scripts/deploy.mjs` loads it: newest entry `0.59.1` / `2026-12-21` / `major: false` / 25 notes, `unreleased` length 0
- [ ] Data persists — n/a: static data compiled into the build
- [ ] Create / edit / delete all exercised — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: `releases` has many entries; `unreleased` is now empty, its correct post-cut state
- [ ] Invalid input is rejected with a readable message — n/a: no input. The rules that reject bad register data live in `cut-release.mjs --verify` and `deploy.mjs`, and were run in §2
- [x] Boundary cases checked — the note count was fixed before the cut and the cut asserts it (`25 vs 25`); the version ordering, `latestRelease`, and the three-way agreement of `package.json`, the lockfile's top level and its root package were each asserted

### Role access matrix

Analysed by card, as `CLAUDE.md` requires. **This PR changes no access**, so there is no card under test. The one card this release creates is created by `0585`, not by this PR, and is covered in §3.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/releases` | every note, as Admin sits outside the card system | n/a: no access change in this PR; `/releases` behaves exactly as at `0.59.0` |
| exactly `bills` | `/releases` | only its own card's notes | n/a: as above |
| signed out | `/releases` | refused | n/a: as above |

- [ ] Every login above tested — n/a: this PR changes no access rule, no page and no gate; the register is data read by a page that is unchanged
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual describes features, not the release register
- [ ] Translatable strings go through the translation path — n/a: release notes are not translated. **The Thai gap in this release is recorded in *Left for manual verification*, not fixed here** — eleventh release running, and this time it is the largest single gap in the test record (§ *Defects found*)
- [ ] Mobile viewport (375px) — n/a: no screen changes in this PR
- [ ] Browser console clean — n/a: no screen changes in this PR
- [ ] Network clean — n/a: no screen changes in this PR

## 6. Regression

- [x] The pages nearest the change still work — `/releases` renders from the same `releases` array; the entry was asserted free of `[object Object]` and `undefined`, which is the one way a bad cut shows on that page
- [x] Any shared file touched checked from a second, unrelated page — `src/lib/releases.ts` is also read by `scripts/deploy.mjs` (mail routing) and by `majorReleasesSince`; both were exercised in §2 by loading the file the way each loads it, not by reading it
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged; the four gates ran on the cut tree

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a by shape: a cut closes no backlog item
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — the four deferred-note answers are recorded in §1, in `docs/deferred-notes-settled.json` and in the release record, which is where the next release manager looks; none is a design choice needing its own file
- [x] `README.md` still accurate — unchanged by a version bump
- [ ] **Release notes.** — n/a: a cut PR cannot tick this line; the checker holds it to the diff and a tick requires `unreleased` to have *gained* a line, while this PR empties it into the `0.59.1` entry. The 25 notes are the release
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned.** The note count, the four audience counts, the mail absence, the pending-migration count, the PR count, the one-way drop's precondition and the test-plan gap counts are each read from a command's output quoted here or in the release record

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — deferred: release manager. This release carries time-zone work (`#regst`), so the line is real rather than boilerplate: `0589` gives every existing shelter `Asia/Bangkok` and **nothing reads the column yet**
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: a version bump has no band or boundary
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager. **No `wrangler.jsonc` var changed in this range** (`check-wrangler-var-steps.mjs --base aa093bff6`), so nothing goes live at a Pi build ahead of its guard

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: this PR contains no migration. The release as a whole does, and §3 states the ordering: apply before every build
- [ ] `--env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — deferred: release manager. `0581` drops `clinic_id_map`, which makes this line real rather than boilerplate
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — deferred: release manager. Already known and stated here so it is not re-derived: `0581` drops `clinic_id_map` with no down-migration for its rows (rebuild SQL is in its header), so "rollback available" is true of the code and false of that table from the moment `0581` runs

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-test-plan.mjs --base aa093bff6 --finished` names **five** lines in plans that were never completed, and **four of them are the checker reading the test-plan template's own guidance prose** (the bare name placeholder inside the gates-line instruction, which this row deliberately does not quote, because quoting it makes the checker flag this plan too). Only `tax-and-currency.md:84` is a genuinely unfilled field — its Branch / worktree row still carries the template's own branch placeholder instead of the branch name | accepted and stated. The over-listing is the same reading `0.59.0` recorded in the first release where `--finished` ran at all (`#tpres`); a release writes no commits, so `tax-and-currency`'s row is for the planner |
| 2 | low | This release carries a `platform: true` note and **mails nobody**, so no product administrator is emailed about the console's new per-shelter waiting cards | accepted — that is what a no-email release does, and it is his call. Named in §1 so it is not later read as a routing fault |
| 3 | medium | **Twenty-four of the 51 test plans in this range are `pending:` on manual verification** — nobody has looked at the thing each describes. The full list is in the release record | accepted and recorded, which is exactly what *"take note of gaps in test"* asked for. None is a `Result: fail`; none is a defect in the software |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Thai wording across this release.** At least seven plans are `pending:` specifically on a Thai reader — the review hub, the waiting graphs, the adopter update page, the waiting lists and the slip wording among them. **Eleventh release running** | a Thai speaker, on `test.lannacare.org` after the deploy |
| 2 | **Settings → System status on production** — the `0.51.0` tiles have now gone **twenty** releases unseen, and this release adds the waiting graph to that same page | a person signed in as Admin on production |
| 3 | **Nothing behind sign-in was checked in `0.58.0` or `0.59.0`**, and this release ships What is waiting, the payment-slip work, the widened holding area, invoice numbers in Expenses and resident paging. None of it has been pressed on production by a person | a person signed in on production |
| 4 | **The twenty-four pending plans themselves.** They are listed in the release record by name, with what each is waiting for, so the list can be worked through rather than re-derived | the people each plan names — several are Lutan's own reads |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-21

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the four rows above; only the person who looked may tick this

Manual verification by: pending: all four rows — Thai wording, the System status tiles, anything behind sign-in on production, and the twenty-four plans still pending in this range. Only the person who looked may tick them

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-21
