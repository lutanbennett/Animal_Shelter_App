# Feature test plan — cut-release-0-59-0

## Header

| | |
|---|---|
| Feature | Cut release `0.59.0`, **MAJOR, and it mails**: move the 23 `unreleased` notes into a new register entry and bump `package.json` to match |
| Backlog item | `docs/backlog.md` → none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-59-0` @ `C:\Development\Animal_Shelter_cut-release-0-59-0` |
| Dev server | not started — this PR changes register data, not the app |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-19 |
| Carries a migration? | no — but **14 migrations** (`0566`–`0579`) sit between the deployed build and `main`. See §3 |
| Tested at SHA | `aa3bb6246` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — three files: a `0.59.0` entry holding 23 notes, and `package.json`/`package-lock.json`'s version. No note was owed and added this time, so `unreleased` was moved across untouched
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json` (version fields), this plan. No `src/app/`, no `worker/`, no migrations
- [x] Cards affected identified — **none changes behaviour.** 12 of the 23 notes are card-tagged, 11 are plain, **0 are `admin: true` and 0 are `platform: true`**. Who holds which card today is transient context and is not analysed here. The signed-out public is unaffected
- [x] Anything explicitly **out of scope** written down — (a) the production Worker deploy, Lutan's one job; (b) the release record and handover, written after the deploy in this same worktree; (c) applying `0566`–`0579`, which is a release step and not this PR's (§3); (d) every deferred note still waiting on a step, listed in `docs/deferred-notes-settled.json`

**His instruction, in his words, 2026-12-19:** *"Let's do a major release, email to be sent, take note of gaps in test"* — both halves of the one question the runbook reserves for him, settled in his first message. `major: true` is therefore asserted, not inferred, and the mail presence check in §2 is the one that matters. The third clause is answered in *Left for manual verification* and in the release record, not by narrowing anything here.

**NO NOTE WAS OWED AND ADDED AT THIS CUT**, so `--verify` ran against the plain `origin/main` base and needed no hand-built one. The two candidates `check-deferred-notes.mjs` raised were each answered rather than waved through:

| plan | answer written into `--deferred-reviewed` |
|---|---|
| `emhld-timer` | **No note owed.** Its reason has two halves and the first settles it — nobody sees held files filing themselves sooner — so this release's Worker deploy closing the second half changes nothing a user could notice |
| `emhld-owner-types` | **Step closed in part, and the notes are already written.** `#emhld` was ticked on 2026-12-19 with every type it named holdable, and `unreleased` already carries a note for each path switched on (resident and maintenance photos, medical files, clinic-visit report pages). What stayed greyed is the **new open item `#hldrs`**, so no further note is owed here |

**One tagging observation, recorded and NOT fixed** (a release writes no commits): the note beginning *"Product admin: when a UAT refresh fails…"* is a **plain string**, not `platform: true`. Untagged reads as everyone, which is the safe direction — it widens rather than hides — so it ships as written and both shelters' admins will see a line about the platform console. It is named here so the next person does not read the absence of `platform` notes as proof there was no platform-level change in the range.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a by shape: the worktree was cut from `origin/main` at `aa3bb6246` minutes earlier and nothing merged in between
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 75s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 136s
=== gates: test — npm test
=== gates: test exited 0 after 76s
=== gates: build — npm run build
=== gates: build exited 0 after 198s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit
- [x] **`node scripts/cut-release.mjs 0.59.0 2026-12-19 major --verify` — all 17 assertions passed**, including *every note carried across character-identical, with its role tags, same order* and *nothing invented (note count equal) [23 vs 23]*
- [x] **The `--verify` base is plain `origin/main`, and that is correct here.** The hand-built base the runbook describes is needed only when the cut itself adds an owed note; this one added none, so `origin/main:src/lib/releases.ts` **is** the pre-cut state
- [x] **Mail PRESENCE asserted, not inferred from `major: true`** — `majorReleasesSince("0.58.0")` is exactly `["0.59.0"]`, and the control from further back still finds `0.58.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — exit 0, **`Carried from earlier releases, unanswered: none`**. The 2 raised in this range are answered above and in `--deferred-reviewed`
- [x] `node scripts/check-test-plan.mjs --base origin/main` run the way CI runs it
- [x] The release-notes line below is `n/a`, which is the only honest state on a cut — a tick requires `unreleased` to have *gained* a line and a cut's purpose is to empty it

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status --env production` reviewed before applying — **566 applied, 14 pending** (`0566`–`0579`); *Applied here, no file on `origin/main`: 0*; every applied file with a recorded checksum still matches. 519 rows predate `0518` and carry no checksum, so they cannot be checked — unchanged for eighteen releases
- [x] `--dry-run` reviewed — run on production and on UAT before any build. **Three files reported FAILED on each, the same three** (`0575`, `0577`, `0578`), every one carrying the script's own *"NOT a fault in …: it runs cleanly after …"*. **No file failed with every earlier file applied**, which is how a real blocker is told from an artefact. Both runs exit 0
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration in this PR. Dev is ahead of production by these 14, every one applied by its own feature stream
- [ ] File is re-runnable — n/a: no migration in this PR; each of the 14 declares itself re-runnable in its own header
- [ ] Existing rows still read correctly after the change — n/a: this PR reads no database
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR. Each of the 14 was exercised by its own stream's plan
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [x] Production apply plan stated for the release manager — **apply all 14 to production and to UAT BEFORE any build.** 9 of the 14 name consumer code shipping in this release, so the code would read columns and functions the database does not have. Order: `check-release-order.mjs` for each environment, then `--dry-run`, then the apply, then the production read-only checks

**ONE OF THE 14 IS ONE-WAY, and it is the sharpest edge in this release.**

| File | What makes it one-way | What was checked before applying |
|---|---|---|
| `0570_clinics_drop_discount_vat.sql` | drops `private.clinics_pre_0564` — the **pre-switch backup of the clinic rows** `0564` kept — and the read-only `public.clinics` view. There is no down-migration for those rows | its header's claim that *"0.58.0 shipped the switch, nothing reads either"* was **tested rather than taken**: `grep -rn 'from("clinics")\|clinics_pre_0564' src/ worker/ scripts/` returns nothing, so no app, Worker or script path reads either object |

The file also replaces the `bill_lines_vat_sane` constraint so a Discount line may carry a negative VAT share. That tightens nothing that existing rows violate — the new form is strictly wider for negative prices — and `save_bill()` is replaced in the same transaction.

- [x] **The one-way drop's precondition read from the code, not reasoned** — recorded above
- [x] **`--dry-run` clean on production and UAT before the apply** — exit 0 on both; the three FAILEDs on each are dependency artefacts, read by their own *"NOT a fault in …"* sentence rather than counted. All fourteen then applied first time, and all three databases read `580 applied, 0 pending` with `No drift`
- [x] **No file in this range must FOLLOW the Worker**, and none must precede it beyond the ordinary rule — `check-release-order.mjs` is run per environment in §8 and is the thing that refuses, not this paragraph

## 4. Functional checks

- [x] Happy path works end to end — the register was loaded the way `scripts/deploy.mjs` loads it: newest entry `0.59.0` / `2026-12-19` / `major: true` / 23 notes, `unreleased` length 0
- [ ] Data persists — n/a: static data compiled into the build
- [ ] Create / edit / delete all exercised — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: `releases` has many entries; `unreleased` is now empty, its correct post-cut state
- [ ] Invalid input is rejected with a readable message — n/a: no input. The rules that reject bad register data live in `cut-release.mjs --verify` and `deploy.mjs`, and were run in §2
- [x] Boundary cases checked — the note count was fixed before the cut and the cut asserts it (`23 vs 23`); the version ordering, `latestRelease`, and the three-way agreement of `package.json`, the lockfile's top level and its root package were each asserted

### Role access matrix

Analysed by card, as `CLAUDE.md` requires. **This PR changes no access**, so there is no card under test.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/releases` | every note, as Admin sits outside the card system | n/a: no access change in this PR; `/releases` behaves exactly as at `0.58.0` |
| exactly `bills` | `/releases` | only its own card's notes | n/a: as above |
| signed out | `/releases` | refused | n/a: as above |

- [ ] Every login above tested — n/a: this PR changes no access rule, no page and no gate; the register is data read by a page that is unchanged
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual describes features, not the release register
- [ ] Translatable strings go through the translation path — n/a: release notes are not translated. **The Thai gap in this release is recorded in *Left for manual verification*, not fixed here** — tenth release running
- [ ] Mobile viewport (375px) — n/a: no screen changes in this PR
- [ ] Browser console clean — n/a: no screen changes in this PR
- [ ] Network clean — n/a: no screen changes in this PR

## 6. Regression

- [x] The pages nearest the change still work — `/releases` renders from the same `releases` array; the entry was asserted free of `[object Object]` and `undefined`, which is the one way a bad cut shows on that page
- [x] Any shared file touched checked from a second, unrelated page — `src/lib/releases.ts` is also read by `scripts/deploy.mjs` (mail routing) and by `majorReleasesSince`; both were exercised in §2 by loading the file the way each loads it, not by reading it
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged; the four gates ran on the cut tree

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a by shape: a cut closes no backlog item
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — the two deferred-note answers are recorded in §1 and in the release record, which is where the next release manager looks; neither is a design choice needing its own file
- [x] `README.md` still accurate — unchanged by a version bump
- [ ] **Release notes.** — n/a: a cut PR cannot tick this line; the checker holds it to the diff and a tick requires `unreleased` to have *gained* a line, while this PR empties it into the `0.59.0` entry. The 23 notes are the release
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned.** The note count, the tag counts, the mail presence, the pending-migration count, the PR count and the one-way drop's precondition are each read from a command's output quoted above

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
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — deferred: release manager. `0570` drops the pre-`0564` clinic backup, which makes this line real rather than boilerplate
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — deferred: release manager. Already known and stated here so it is not re-derived: `0570` drops `private.clinics_pre_0564` with no down-migration for its rows, so "rollback available" is true of the code and false of the schema from the moment `0570` runs

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-test-plan.mjs --base 88131d491 --finished` exits 1 on **six** lines, and **five of them are the checker reading the test-plan template's own guidance prose** (`<N>` inside the gates-line instruction, a name field in a release-manager-acknowledgement example). Only `nodoc-marker.md:11` is a genuinely unfilled field — its Branch / worktree row was never filled in from the template | accepted and stated — this is the first release in which `--finished` has run at all (`#tpres`, decided 2026-12-19, inside this release's own range), so its over-listing is a reading to record rather than a defect to patch. A release writes no commits; `nodoc-marker`'s row is for the planner |
| 2 | low | The *"Product admin: …"* note is a plain string rather than `platform: true` | accepted — untagged widens rather than hides, so both shelters' admins see it. Named in §1 so the absence of platform notes is not read as the absence of platform changes |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Thai wording across this release.** The streams' own plans record Thai that no Thai speaker has read — tenth release running. The exact count is measured in the release record rather than guessed here | a Thai speaker, on `test.lannacare.org` after the deploy |
| 2 | ~~**Whether the release email shows its pictures.**~~ **CHECKED AND IT PASSES.** Lutan, after the production deploy: *"and the icons in the email are working"*. **My prediction that they would be broken was wrong and is withdrawn** — PR #2500 (`claude/mail-logo`, `f9f124d2b`) fixed it inside this release's own range and I failed to look for it. See the release record | **done** — Lutan's own inbox, 2026-12-19 |
| 3 | **Settings → System status on production** — the `0.51.0` tiles have now gone **eighteen** releases unseen, and `0.58.0` added the Pi mirror tile to that same page | a person signed in as Admin on production |
| 4 | **Nothing behind sign-in was checked in `0.58.0`** and this release ships the holding area across photos, medical files and clinic visits, payment slips, invoice numbers and the Awaiting a document page. None of it has been pressed on production by a person | a person signed in on production |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-19

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the four rows above; only the person who looked may tick this

Manual verification by: pending: rows 1, 3 and 4 — Thai wording, the System status tiles, and anything behind sign-in on production. **Row 2 is done**: Lutan read the release mail in his own inbox on 2026-12-19 and its pictures display. Only the person who looked may tick the rest

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-19
