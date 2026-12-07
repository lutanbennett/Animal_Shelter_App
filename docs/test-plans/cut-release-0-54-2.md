# Feature test plan

## Header

| | |
|---|---|
| Feature | Cut release `0.54.2` — **minor, and it does NOT mail**, on Lutan's instruction *"Let's do a minor release, no email take note of gaps in test"* |
| Backlog item | n/a: a release cut is procedure, not a backlog item (`docs/release-procedure.md` §4) |
| Branch / worktree | `claude/cut-release-0-54-2` @ `C:\Development\Animal_Shelter_cut-release-0-54-2` |
| Dev server | n/a: the cut changes no page |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-07 |
| Carries a migration? | no — the release carries two, `0496`–`0497`, and the PR that merged mid-release carries none |
| Tested at SHA | the tip of this branch at gates time |

## 1. Scope and risk

- [x] Change is described in one sentence — move the one note in `unreleased` into a new `0.54.2` entry dated 2026-12-07 with `major: false`, empty `unreleased`, set `package.json` to match
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed by the cut. **The release's one note is an untagged plain string**, which reads as everyone's
- [x] Anything explicitly **out of scope** written down — **no note was added at the cut**, so the default `origin/main` base was correct for `--verify`. **The production storage backfill was NOT run** (section 4), and **two carried items were settled or re-filed on the backlog rather than built here** (`#dfnrg`). This is the **second release of the day**; `0.54.1` shipped this morning and its record is in this release's range

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-54-2` branched from `origin/main` at `155218b63` and exited 0
- [x] **`main` MOVED AFTER THE CUT, AND THIS IS HOW IT WAS RESOLVED — the second time in one day.** `main` was re-read immediately before the cut and had not moved (`155218b63`). **PR #2160 (`claude/export-db-route`) was OPEN at that moment and was named in this plan as a live risk; it merged at `07:33:52Z`**, taking `main` to `24d0b76e2`. Its code is therefore NOT in the cut but WILL ship, because the deploys build from `main` after the cut merges. Resolved by measuring rather than assuming: **`release-prs.mjs` re-run (6 PRs → 7, #2155–#2161, no gaps, exit 0)**, the plan sweep re-run (**6 → 7**), `check-test-plan.mjs` re-run (**exit 0**), `check-deferred-notes.mjs` re-run (**still three candidates, all already answered**), **`check-wrangler-var-steps.mjs` re-run because #2160 edits `scripts/lib/runtime-config.mjs`, which is what maps a var to a machine** (*No wrangler.jsonc var changed*), and **the migration list re-read: still `0496`–`0497`, because #2160 carries none.** The worktree was then synced onto `24d0b76e2` and **the gates re-run on what actually ships**
- [x] **#2160 owes no note, read rather than taken from the checker's classification.** Its `n/a` reads *"product-administrator export only, and the Pi does not carry this code yet"* — and **this release's Pi builds DO close that second clause**, so it was examined properly. It changed **no file under `src/` or `worker/` at all** (only `scripts/`, `README.md`, `docs/`), so no screen, wording or behaviour a person meets changes; the export is a script and a Pi job. **`n/a` is correct**, and its own plan already waits on *the Pi run*
- [x] **`main` was re-read immediately before the cut and had NOT moved** — `155218b63` locally and on `origin`, 0 behind. This is checked rather than assumed because `0.54.1` was cut while a PR merged underneath it; **PR #2160 (`claude/export-db-route`) is OPEN behind a live session**, so if it merges before this release finishes the PR list is recounted rather than left to undercount
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, every exit code `0`**, written to a file and read back:

**Run TWICE, and the second run is the one that counts** — the first was on the pre-merge tree, the second after syncing onto `24d0b76e2`, which is what ships. **Both clean.**

After the sync, on what ships:

```
=== gates: typecheck exited 0 after 10s
=== gates: lint exited 0 after 79s
=== gates: test exited 0 after 41s
=== gates: build exited 0 after 51s
gates: typecheck=0 lint=0 test=0 build=0
```

Before it, on the tree as cut:

```
=== gates: typecheck exited 0 after 50s
=== gates: lint exited 0 after 83s
=== gates: test exited 0 after 46s
=== gates: build exited 0 after 146s
gates: typecheck=0 lint=0 test=0 build=0
```

  The second run is faster (`typecheck` 10s against 50s, `build` 51s against 146s) because `#gtsco` scopes to the change and the merge-base moved; **that is the scoping working, not a gate skipped** — every one of the four reports exit 0 rather than `SKIPPED`.

- [x] `node scripts/check-release-guards.mjs` — exit 0, every assertion `ok`
- [x] `node scripts/cut-release.mjs 0.54.2 2026-12-07 minor --verify` — **all 17 assertions passed**, pasted in section 4
- [x] `node scripts/check-test-plan.mjs --base e50a394e7` across the release — **exit 0, *Nothing to fix***
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: **this PR carries no migration.** The release carries two, and their consumer headers were **read**, not assumed:
  - `0496_storage_allocation.sql` → `src/app/admin/status/health-tiles.tsx`, `src/lib/storage/file-sizes.ts`, `src/app/platform/page.tsx`, `src/app/platform/actions.ts`, `scripts/backfill-file-sizes.mjs`
  - `0497_uses_platform_storage.sql` → `src/app/admin/status/health-tiles.tsx`, `src/app/platform/page.tsx`, `src/app/platform/actions.ts`, `scripts/backfill-file-sizes.mjs`
- [x] **Both have code in this release that reads them, so the apply must precede every deploy.** Production reads `496 applied, 2 pending`, and the pending pair is exactly `0496`–`0497` with nothing applied there that has no file on `origin/main`
- [x] `node scripts/check-release-order.mjs --worker-deployed e50a394e7` — **`ok, both directions checked`** on production, UAT and test
- [x] **Both migrations resolve their access through the card system**, read rather than assumed: `0496`'s read policy is `(select public.is_admin()) or (select public.has_permission('files.browse','read'))`, and every `security definer` function in both files calls `is_admin()` or `has_permission()`. **Nothing is keyed on a role name**

## 4. Functional checks

- [x] **The absence of mail is asserted as an ABSENCE WITH A CONTROL**, because a function answering *nothing* would satisfy the absence alone:

```
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.54.0 in ["0.54.0"]]
```

- [x] **"minor, no email" read against this repository's meaning, not semver's** — `major` here means *worth an email*, so this is the last-number bump, `0.54.1 → 0.54.2`. He said *no email* in the same sentence, so the runbook's ambiguity trap had nothing to bite on and nothing was put back to him
- [x] **All 17 `--verify` assertions passed**, unedited:

```
ok   new entry is the newest and has the requested version  [0.54.2]
ok   new entry has the requested date  [2026-12-07]
ok   new entry's major flag matches  [false]
ok   new entry has a title
ok   version is newer than the previous release  [0.54.1 -> 0.54.2]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [1 vs 1]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.54.2]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.54.2 / root 0.54.2 / package.json 0.54.2]
ok   no [object Object] or undefined in the entry
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.54.0 in ["0.54.0"]]

all 17 assertions passed
```

- [x] **THE DRY-RUN PREDICTION WAS WRITTEN BEFORE THE PRODUCTION RUN, AND IT HELD.** This matters because `0.54.0` called a prediction *"MEASURED"* when it was not, and `0.54.1` had **no cross-file dependency at all**, so the corrected method was never stressed. **This release has a real one, and it is a COLUMN — the exact category the old method skipped.** On UAT, `0497` failed the dry run with `column s.storage_allocation_bytes does not exist`, which **`0496` adds**; each file is dry-run in its own `begin … rollback`, so the dependency is invisible to it and the runner says so itself. **The prediction then made for production, in advance: `0496` ok, `0497` failing on that same column, both applying cleanly after.** Production answered exactly that. **One honest limit: no prediction was written before the UAT run**, so UAT is an instance of the shape, not a test of the method; production is the test
- [x] **Three deferred-note candidates were answered, and the durable answers are here because the flag is a gate on writing rather than a record:**
  1. `record-0-54-1` — **no note owed**: `0.54.1`'s record, handover and one runbook line are internal documents, and that release's five notes shipped in its own cut
  2. `files-storage-allocation` and 3. `storage-flag` — **NO note, and the step does NOT close here.** Both defer on *"the production backfill has not run, so the figure is not yet right on production"*. `scripts/backfill-file-sizes.mjs` is a production Drive walk of unknown duration that **nobody asked this release to run** (`0.41.1`'s rule), and the storage tile already **says in words** when there has been no full walk, so nothing misleads anybody. **Both are recorded on `#dfnrg`, because their plans sit in THIS release's range and so the next cut's check cannot see them** — the hole that item was filed for, happening again the same day
- [x] **AND ONE CARRIED NOTE WAS SETTLED RATHER THAN INHERITED A THIRD TIME.** The `0.54.0` and `0.54.1` handovers both said the next release manager owed `trial-host-actions`' note. **It is stale, and the reading is in its diff**: PR #2085 touched only `src/lib/site-hosts.ts` and its test — no page, no component, no wording, no manual, no dictionary. It is a host-matching rule so Server Actions are not rejected on a one-label subdomain of the product host. **That is an ordinary `n/a: nobody would notice`**, and it is closed on `#dfnrg` with that reasoning
- [x] **The release-notes line on this plan is `n/a`, which is the honest state** — a cut *empties* `unreleased`, so a tick is a claim the diff contradicts
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes one note the stream wrote and adds none of its own

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, nav entry, manual topic or dictionary. The note's own Thai is its stream's, not the cut's
- [x] **The note's audience was read**: one **untagged plain string**, which reads as everyone's. Counted from the cut file rather than the note text, and `--verify` asserts `[1 vs 1]`. **No note is `admin: true`, none is card-tagged, and none is tagged `roles`**, which is closed to new notes

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates. On a non-mailing release the mail path stays dormant, which the absence assertion and its control prove
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The two decisions worth keeping — the backfill not run, and `trial-host-actions` settled as stale — are in section 4 and on `#dfnrg`

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [x] **No release mail is expected, and that is the point** — `majorReleasesSince("0.54.1")` is empty. **A mail arriving would be the defect**
- [ ] Timezone-sensitive behaviour proved — n/a: the cut derives no date from the clock; the entry's date is an argument asserted by `--verify`
- [ ] Boundary or banding change — n/a: none here. **The release carries one** — `0496`'s default allowance of `53687091200` bytes (50 GiB) — and it is not the cut's
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — deferred: release manager. **The release's one note is a Settings screen behind a sign-in**, so a signed-out visitor is not its audience

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, as on all three environments this morning; a different figure means a secret has started reaching the Worker bundle
- [x] Any new secret/env var exists in the production Cloudflare environment — **no new secret.** `check-wrangler-var-steps.mjs --base e50a394e7` prints *No wrangler.jsonc var changed*, so nothing goes live at a Pi build and `#flrwh`'s shape cannot occur — **seventh release running.** `check-credential-expiry.mjs` exits 0, every token `active no expiry`
- [x] **`--secrets` is NOT needed and that was established this morning by reading the Worker**, not an item: `wrangler secret list --env production` holds **23** secrets including both Cloudflare names. Pushing unchanged secrets is how a good value gets overwritten with a stale one

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No. For the release: **both have a consumer shipped here**, so the apply precedes every deploy
- [x] `--env production --dry-run` run — **one failure, predicted in advance, and it is the documented per-file-transaction case rather than a fault.** See section 4. **A dry-run failure stays a real finding until both files have been read, and both were read**
- [x] Destructive or rewriting migration — **read today: neither rewrites or deletes an existing row.** `0496` adds a column with a default, a table, four functions and its policies. **`0497` deserved the closest reading and is safe**: its one `update public.shelters` writes **only its own new `uses_platform_storage` column**, for shelters whose live connection is the platform account, which is the one-time tick `docs/decisions/2026-12-07-platform-storage-is-ticked.md` describes. No other column is touched
- [x] Apply plan stated — `0496`–`0497`, **UAT first as the rehearsal and production second**, from the main checkout, **before any Pi build and any Worker deploy**, then `--status` read back as `0 pending` and `assert-schema.mjs` on each

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref e50a394e7` on each of the three Pi clones rebuilds `0.54.1`; `npx wrangler rollback --env production` reverts only the Worker fallback. **Neither reverts a migration**, and neither of the two needs reverting: both are additive and `0497`'s only data write is to its own new column. **Nothing in this release is irreversible**, which is what *no email* buys

## Defects found

1. **THE DEFERRED-NOTE HOLE RECURRED THE SAME DAY IT WAS FILED.** `#dfnrg` was filed this morning during `0.54.1` because a note deferred in one release is invisible to every later cut. **Two more plans entered it this afternoon** — `files-storage-allocation` and `storage-flag`, both deferring on the production backfill, both in this release's own range. **The item now has two live instances and one settled**, and it is still only a backlog item: nothing in the tooling has changed. **This is the strongest argument yet for option (a) on that item** (a ledger of answered plans), because the fault has now reproduced itself inside twenty-four hours.
2. **The auto-mode permission classifier failed on every Bash call for several minutes**, including read-only ones, between the cut being written to disk and its commit. **Nothing was lost** — the cut files were already on disk and were verified with the file-reading tools — but **the cut sat uncommitted**, which is the state `CLAUDE.md` warns about (*commit before you wait*). Reported to Lutan rather than retried in a loop, and committed on his word once the classifier answered. **Not a repository fault and nothing to fix here**; recorded because an uncommitted cut is the one moment in a release where a crash would cost real work.

## Left for manual verification

| # | What | Who |
|---|---|---|
| 1 | **The release notes have never been read on `/releases`** — now **74 notes across nine releases**, last read at `0.49.3`. This release adds one and, mailing nobody, offers no delivered message to read it in | a person at a screen |
| 2 | **The one note itself**: Settings no longer showing the long calendar code while the connection works. `calendar-name-on-settings`' own plan already waits on exactly this (*"Lutan opens Settings after release"*) | Lutan |
| 3 | **Five of the release's 7 plans end `pending:`** — listed in full in the release record | per that record |
| 4 | **The four System status tiles added at `0.51.0` have still not been seen on production** — **eighth** release running | a person at a screen |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-07

### Manual verification

Manual verification by: pending: the four items above. Item 2 is this release's one note and its own stream already named Lutan for it, so this release does not add a new ask. Item 1 grew again and **a non-mailing release cannot narrow it**. Items 3 and 4 are carried. **Only the person who looked may tick this line**

### Result

Result: pass
