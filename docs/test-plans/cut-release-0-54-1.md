# Feature test plan

## Header

| | |
|---|---|
| Feature | Cut release `0.54.1` — **minor, and it does NOT mail**, on Lutan's instruction *"Let's do a minor release, no email take note of gaps in test"* |
| Backlog item | n/a: a release cut is procedure, not a backlog item (`docs/release-procedure.md` §4) |
| Branch / worktree | `claude/cut-release-0-54-1` @ `C:\Development\Animal_Shelter_cut-release-0-54-1` |
| Dev server | n/a: the cut changes no page, so there is nothing to look at on a port |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-07 |
| Carries a migration? | no — the release carries four, `0492`–`0495`, which are the release manager's apply |
| Tested at SHA | the tip of this branch at gates time |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked — move the five notes in `unreleased` into a new `0.54.1` entry dated 2026-12-07 with `major: false`, empty `unreleased`, set `package.json` to match
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed **by the cut**. Of the five notes, three are card-tagged (`enclosures`, `browse_files`, `view_health_schedule`) and two are plain strings, counted from the cut file rather than from the note texts. Two of the notes are *about* new card-gated screens, but the cut neither creates nor grants anything
- [x] Anything explicitly **out of scope** written down — **no note was added to `unreleased` before this cut**, so the five are exactly what the streams wrote, and the default `origin/main` base was therefore the correct one for `--verify`. **No repair, tidy-up or owed item was built here** (`0.41.1`'s rule: a release ships the commits already on `main` and writes none). Three things were found and deliberately left, each in *Defects found*: **`main` moved under the pre-deploy checks** and the PR list had to be recounted; **`npm audit` reports four high entries while the register check reports one**, and the difference is worth knowing rather than reconciling by hand; and **two plans still name a migration file that does not exist**, carried from `0.54.0`

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-54-1` branched from `origin/main` at `d1655dd6e` and exited 0
- [x] **`main` DID move while the pre-deploy checks ran, and this is how it was resolved rather than absorbed.** #2152 (`claude/shelter-trial-demo`) read `OPEN` when the PR list was built and `MERGED` twenty minutes later. The worktree had branched from `origin/main` *after* that merge, so the cut already contained #2152 while the release range did not. The main checkout was pulled, `release-prs.mjs` re-run (**28 PRs → 29**, `#2125`–`#2153`, no gaps, exit 0), the test-plan sweep re-run (**28 → 29**), and #2152's deferred-note candidate answered in section 4. **No `sync` was needed**: the cut branch was already at `d1655dd6e`, which is `origin/main`
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, every exit code `0`.** Written to a file and read back, never piped through `tail`:

```
=== gates: typecheck exited 0 after 61s
=== gates: lint exited 0 after 107s
=== gates: test exited 0 after 72s
=== gates: build exited 0 after 152s
gates: typecheck=0 lint=0 test=0 build=0
```

- [x] `node scripts/check-release-guards.mjs` — **exit 0, every assertion `ok`**, including that a pending migration is refused and that *could not ask* is a refusal for `assert-schema` rather than a warning
- [x] `node scripts/cut-release.mjs 0.54.1 2026-12-07 minor --verify` — **all 17 assertions passed**, pasted in section 4
- [x] `node scripts/check-test-plan.mjs --base 107732be6` across the whole release — **exit 0, *Nothing to fix***
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real on this PR because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: **this PR carries no migration.** The release carries four, `0492`–`0495`, and they are the release manager's apply. Their consumer headers were **read rather than assumed**, and all four name app code that ships in this release:
  - `0492_resident_codes_per_shelter.sql` → `src/lib/residents/card.ts`, `code-search.ts`, `export.ts`, `src/lib/tags/links.ts`, `origin.ts`
  - `0493_approved_translations_per_language.sql` → `src/lib/translations/localize.ts`, `src/lib/site/product-content.ts`, `src/app/enclosures/page.tsx`
  - `0494_files_browser.sql` → `src/app/management/files/page.tsx`
  - `0495_shelter_leave_export.sql` → `src/app/platform/actions.ts`, `ProductAdminPanel.tsx`, `scripts/pi/shelter-export-job.mjs`, `scripts/shelter-export.mjs`
- [x] **So all four have code in this release that reads them, and all four must be applied BEFORE any deploy.** Production reads `4 pending` and the pending list is exactly `0492`–`0495`, with nothing applied there that has no file on `origin/main`
- [x] `node scripts/check-release-order.mjs --worker-deployed 107732be6` — **`ok, both directions checked`** on **production, UAT and test**: nothing must follow the Worker and nothing must precede it

## 4. Functional checks

- [x] **The absence of mail is asserted as an ABSENCE WITH A CONTROL, not inferred from `major: false`.** This is the half of his instruction that cannot be taken back once the production deploy runs, so it is proved the way `0.53.1` proved it — a function that answered *nothing* would satisfy the absence on its own:

```
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.54.0 in ["0.54.0"]]
```

- [x] **"minor, no email" was read against this repository's meaning, not semver's.** Here `major` means *worth an email*, so *no email* is the **last-number** bump: `0.54.0 → 0.54.1`, `major: false`. The runbook's standing trap is that "minor" fits both a mailing and a non-mailing release; **he removed the ambiguity himself by saying "no email" in the same sentence**, so there was nothing to put back to him and nothing was
- [x] **All 17 `--verify` assertions passed**, unedited:

```
ok   new entry is the newest and has the requested version  [0.54.1]
ok   new entry has the requested date  [2026-12-07]
ok   new entry's major flag matches  [false]
ok   new entry has a title
ok   version is newer than the previous release  [0.54.0 -> 0.54.1]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [5 vs 5]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.54.1]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.54.1 / root 0.54.1 / package.json 0.54.1]
ok   no [object Object] or undefined in the entry
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.54.0 in ["0.54.0"]]

all 17 assertions passed
```

- [x] **Nine deferred-note candidates were each answered, and the durable answers are here because `--deferred-reviewed` is a gate on writing rather than a record.** `check-deferred-notes.mjs` named eight from the release range and nine from the cut worktree's wider default range; the ninth is #2152's, which arrived mid-check:
  1. `adopter-invitation-registry` — **no note owed**: a registry record. The user-facing invitation note *is* this release's own fourth note, from #2137
  2. `deploy-build-window` — **no note owed**: a guard inside a deploy script run from a terminal; no screen, behaviour or wording a user meets
  3. `drift-guard-evidence` — **no note owed**: operator tooling; the migration runner has no user surface
  4. `record-0-54-0` — **no note owed**: internal release record and handover; `0.54.0`'s eleven notes shipped in that cut
  5. `resident-codes-per-shelter` — **no note owed**: a correctness fix to a code nobody reaches until a shelter's ten-thousandth animal. `0492` ships here, but there is nothing for a user to notice
  6. `shelter-leave-export-schema` and 7. `shelter-leave-export` — **NO note, and this is the one that needed a real decision.** The `n/a` reasons name *"0495 on production and the Pi update are still outstanding"*, and **this release does both**, so on the face of it the step closes here. It does not: `docs/decisions/2026-12-07-shelter-leave-export.md` records under *Not proved* that **no real export has ever succeeded** (dev refuses every shelter on 353 shelterless `translations` rows; whether production has such rows was never checked) and that **the console buttons were never pressed**. Under the release-note truth rule (`docs/decisions/2026-10-11-release-note-truth-rule.md`) a note may not promise a product administrator something nobody has seen work, so the note belongs to the change that can say it works
  8. `third-language-read-path` — **no note owed**: the read path catching up with `0490`'s schema; no language is added, so nothing is visible until one is
  9. `shelter-trial-demo` (#2152, merged mid-check) — **no note owed, and the step does NOT close here.** Its reason is *"no visitor can reach it until the production shelter is seeded, its address added and the app deployed"*. This release deploys the app, but **the seeding is a script somebody runs** (`scripts/demo-shelter.mjs` — the PR carries no migration that seeds anything) **and the address is a `shelter_hosts` row and a DNS name**, neither of which is in this release. Two of the three conditions are untouched
- [x] **The release-notes line on this plan is `n/a`, and that is the honest state** — a cut's purpose is to *empty* `unreleased`, so a tick is a claim the diff contradicts
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes five notes the streams wrote and adds none of its own; `unreleased` is emptied, not gained

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, no nav entry, no manual topic and no dictionary. The five notes' own Thai is each stream's, not the cut's
- [x] **Note audiences were read, because a wrong tag hides a note from the people it is for** — **`cards: ["enclosures"]`** (the kennel-tag QR download), **`cards: ["browse_files"]`** (the new Files screen), **`cards: ["view_health_schedule"]`** (the health schedule report), and **two plain strings** (several files at once; the adopter and foster-carer website invitation). Counted by reading the cut file rather than the note texts: 3 + 2 = 5, which matches `--verify`. **No note is `admin: true`** in this release, and none is tagged `roles`, which is closed to new notes

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates. **On a non-mailing release the mail path stays dormant**, which is exactly what the absence assertion and its control prove
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2 — one worktree and one PR per release)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The nine deferred-note decisions are in section 4 and carry into the release record, which is where the next release manager looks

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line

### On the deployed build

- [ ] Deployed to test — deferred: release manager, `deploy.mjs --env test`
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager, `/api/version` and `/api/releases/current`
- [x] **No release mail is expected, and that is the point of the release** — `majorReleasesSince("0.54.0")` is empty, so there is nothing to wait for in a mailbox. **A mail arriving would be the defect**
- [ ] Timezone-sensitive behaviour proved — n/a: a release cut derives no date from the clock; the entry's date is an argument passed to the script and asserted by `--verify`
- [ ] Boundary or banding change — n/a: no threshold, band or rounding rule here. The one boundary is the version bump, asserted in section 4
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the assertion block and the gates block are verbatim
- [ ] Public pages re-checked after a cache purge — deferred: release manager, after the Pi builds and `purge-cache.mjs`. **None of this release's five notes is about a public page**, so unlike `0.54.0` a signed-out visitor is not the audience for any of them

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, unchanged since `0.49.1`; a different figure means a secret has started reaching the Worker bundle
- [x] Any new secret/env var exists in the production Cloudflare environment — **no new secret in this release.** `check-wrangler-var-steps.mjs --base 107732be6` prints *No wrangler.jsonc var changed since 107732be6*, so **nothing in this release goes live at a Pi build** and `0.49.2`'s `#flrwh` shape cannot occur — **sixth release running with no var change.** `check-credential-expiry.mjs` exits 0 across all three environment files, every token `active no expiry`, nothing lapsing inside 42 days

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No — this PR carries no migration. For the release: **all four have a consumer shipped in this release** (section 3), so **the apply must precede every deploy**. `check-release-order.mjs --worker-deployed 107732be6` prints *ok, both directions* for production, UAT and test
- [ ] `--env production --dry-run` run and clean — deferred: release manager, immediately before the apply. **A dry-run failure on a file that depends on an earlier *pending* file is expected and is not a fault** — each file is dry-run in its own `begin … rollback`, which is how `0.54.0`'s `0486` failed on a column `0484` adds. **The prediction here is stated so it can be wrong in writing:** `0492`–`0495` were read for cross-file *identifiers*, columns included — the category `0.54.0`'s method skipped — and none of the four references a table, view, function or column that another of the four creates, so **zero dry-run failures are expected**. Any failure is a real finding until both files have been read
- [x] Destructive or rewriting migration — **read today: none of the four rewrites or deletes an existing row at apply time.** `0493` is additive. `0494` and `0495` add columns, functions and indexes and drop-and-recreate their own views (`file_index`, `file_index_groups`). **`0492` deserved the closest reading and is safe**: its `update shelters` writes only the new `next_resident_number` column and uses `greatest(...)`, so it is monotone and re-runnable, and **no `residents` row is touched**; the `alter column resident_code drop default` plus the new `residents_assign_code` trigger is the intended swap, and both new functions are revoked from `public`, `anon` and `authenticated`
- [x] Apply plan stated — `0492`–`0495`, to **UAT first as the rehearsal and production second**, from the main checkout, **before any Pi build and before any Worker deploy**, then `--status` read back as `0 pending` and `assert-schema.mjs` printing `holds every migration` on each

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref 107732be6` on each of the three Pi clones rebuilds `0.54.0`; `npx wrangler rollback --env production` reverts only the Worker fallback. **Neither reverts a migration**, and none of the four needs reverting: all are additive, and `0492`'s only data write is to its own new column. **Nothing in this release is irreversible** — which is precisely what *no email* buys, and it is why this release costs Lutan one touch rather than two

## Defects found

1. **`main` moved under the pre-deploy checks.** #2152 read `OPEN` when the PR list was built and `MERGED` twenty minutes later, while the cut worktree had already branched past it. **Found by a listing that disagreed with itself**: `check-deferred-notes.mjs` named nine candidates in the worktree and eight in the main checkout, and chasing the extra one was what surfaced it. The runbook names this as a thing to expect on a release that runs long rather than a fault of its own; it is recorded because **the PR count, the plan count and one deferred-note answer were all wrong for twenty minutes**, and a cut that had not re-read them would have shipped a release record that undercounted itself by one PR.
2. **`npm audit --omit=dev` reports four `high` entries; `audit:register` reports one.** Both are right and the difference is not a discrepancy to reconcile by hand: npm counts each *package* in the chain (`glob`, `@node-minify/core`, `@opennextjs/aws`, `@opennextjs/cloudflare`), and all four trace to the single advisory `GHSA-5j98-mcp5-4vw2` on `glob`, which is registered in `docs/advisory-register.json` as unreachable. `audit:register` exits 0 with *1 high/critical advisory, all registered and still unreachable*. **The register check is the authority**, and `npm run audit:prod` exiting 1 on this release is the expected state, not a finding.
3. **Two plans still name a migration file that does not exist**, carried unchanged from `0.54.0`: `cut-release-0-54-0.md` and `record-0-54-0.md` both cite a file named `0482_shelter_own_words` (written there with a `.sql` suffix). The checker warns rather than failing. Harmless to what shipped — it means those plans' migration references cannot be followed from the record. Not fixed here, because this release does not rewrite `0.54.0`'s paperwork.

## Left for manual verification

| # | What | Who |
|---|---|---|
| 1 | **The release notes have never been read on `/releases`** — now `0.50.0`'s 8, `0.51.0`'s 14, `0.52.0`'s 10, `0.52.1`'s 6, `0.53.0`'s 12, `0.53.1`'s 7, `0.54.0`'s 11 and this release's 5: **73 notes, eight releases, last read at `0.49.3`.** And unlike `0.54.0`, **this release does not mail, so there is no delivered message to read them in** | a person at a screen |
| 2 | **The five notes themselves**, each needing somebody to use the thing it describes: the kennel-tag QR download, the new Files screen, several files added at once, the adopter invitation email, and the health schedule report | a person at a screen |
| 3 | **Fifteen of the release's 29 plans end `pending:` on their manual-verification line** (sixteen of thirty counting this one) — the test gaps Lutan asked for by name, listed in full in the release record | per that record |
| 4 | **The four System status tiles added at `0.51.0` have still not been seen on production** — seventh release running | a person at a screen |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-07

### Manual verification

Manual verification by: pending: the four items above. Item 1 is the oldest gap in the pile and this release **cannot** narrow it, because a non-mailing release delivers no message to read the notes in — `0.54.0` could and the reading was not done. Item 2 is this release's own five notes. Item 3 is the fifteen gaps, which he asked for and which are therefore noted rather than blocking. Item 4 is carried. **Only the person who looked may tick this line**

### Result

Result: pass
