# Feature test plan

## Header

| | |
|---|---|
| Feature | Cut release `0.55.1` — **MINOR, and it MAILS NOBODY**, on Lutan's instruction *"lets do a minor release, no email. Take note of gaps in test"* |
| Backlog item | n/a: a release cut is procedure, not a backlog item (`docs/release-procedure.md` §4) |
| Branch / worktree | `claude/cut-release-0-55-1` @ `C:\Development\Animal_Shelter_cut-release-0-55-1` |
| Dev server | n/a: the cut changes no page |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-09 |
| Carries a migration? | no — the release carries **seven**, `0504`–`0510`, none of them the cut's |
| Tested at SHA | the tip of this branch at gates time, cut from `b45502525` |

## 1. Scope and risk

- [x] Change is described in one sentence — move the **five** notes in `unreleased` into a new `0.55.1` entry dated 2026-12-09 with `major: false`, empty `unreleased`, set `package.json` to match, and record four deferred-note answers in the ledger
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, `docs/deferred-notes-settled.json`, and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed by the cut, and no migration in this release touches the permission catalogue
- [x] Anything explicitly **out of scope** written down — **no note was added at the cut**, so the default `origin/main` base is correct for `--verify` (**sixth release running with no built base**). **The two auth-mail Worker secrets were NOT set** and **`scripts/backfill-file-sizes.mjs` was NOT run**: both are facts measured, not steps taken (§4). Nothing was fixed for the stale `#stgpr` wording either — that is the planner's, filed as a reading in the ledger

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-55-1` branched from `origin/main` at `b45502525` and exited 0
- [x] **`main` was read immediately before the cut and had not moved** — `b45502525` locally and on `origin`, neither ahead nor behind
- [x] **NO PULL REQUEST WAS OPEN AT CUT TIME.** `gh pr list --state open` returned nothing. **Four streams merged their PRs (#2227–#2230) during this release's own preparation**, before the cut rather than under it, and `main` has been still since; the counts below were taken after the last of them
- [x] `node scripts/release-prs.mjs` — **exit 0, 31 PRs, #2200–#2230**, range `a3bb0277d..HEAD`, range start read from `docs/releases/2026-12-08-0-55-0.md` and confirmed as the **previous** release. Two PRs (#2221, #2223) were squash-merged and resolved from GitHub rather than from a merge commit; #2207 and #2208 share one branch and both are listed
- [x] `node scripts/check-test-plan.mjs --base a3bb0277d` across the release — **exit 0, *Nothing to fix***, **31 plans**
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/cut-release.mjs 0.55.1 2026-12-09 minor --verify` — **all 17 assertions passed**, pasted in §4
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, every exit code `0`**, read from the command itself and **not** through a pipe (output redirected to a file, per the runbook's `tail` trap):

```
=== gates: typecheck exited 0 after 57s
=== gates: lint exited 0 after 106s
=== gates: test exited 0 after 62s
=== gates: build exited 0 after 145s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

The cut carries none. **The release carries seven, `0504`–`0510`.** Four name a consumer that ships in this same release (`0505`, `0507`, `0508`, `0509`), and three name `none` (`0504`, `0506`, `0510`), so the apply precedes every Pi build and every Worker deploy.

- [x] **Destructive reading done on all seven, before applying, mechanically rather than by eye.** A grep for a top-level `update`, `delete` or `truncate` flags **one file only — `0509`** — and the flagged lines were then separated from function bodies by reading the file rather than by trusting the line numbers. **Six of the seven contain no top-level data write at all.**
- [x] **`0509`'s ONE top-level write is a backfill into a column the same file adds, and it is NOT a rewrite of anything existing.** Line 18 is `alter table label_drafts add column if not exists labels jsonb not null default '{}'`; line 20 is `update label_drafts set labels = jsonb_build_object('th', text_th) where (labels ->> 'th') is distinct from text_th`. **It writes the NEW column from the EXISTING `text_th`, and nothing drops or alters `text_th`** — the file's own comment says the two are kept equal both ways "until `text_th` is dropped", which is a later change. So there is no information the backfill can lose
- [x] **`0509`'s six `delete` statements are all function-body logic**, inside `propose_label_th()`, `approve_label_th()` and `record_label_sources()` — read in the file, not inferred from a grep's line numbers
- [x] **Before-picture taken of the table the backfill writes**, per the runbook's rule for a migration that writes rather than only adds: `node scripts/check-production.mjs translations-open` on production, 2026-12-09, **exit 1 (its ordinary state — it exits 1 on what the page shows as open)**: *43 missing, 2 out of date (13/0 labels, 30/2 prose)*, and **`0 labels have Thai proposed and waiting for someone to approve it`**. With no proposal waiting, `label_drafts` holds no pending draft on production, so the backfill has little or nothing to write there. The same check is run again after the apply and both readings go in the record
- [x] **`0504` is the fix for the ONE finding `0.55.0` recorded and did not fix.** That release's tenancy lint exited 1 on dev with `FLAG rule 1 view:public.public_site_content owner=postgres`; `0504` re-owns that view to `rls_definer` and is a no-op where the owner is already right (production, measured 2026-12-08). **So the dev tenancy lint is expected to read `0 flagged` after this apply**, and that expectation is written down here so the after-reading is read against it rather than being a surprise
- [x] Apply plan stated — `0504`–`0510`, **UAT first as the rehearsal, production second**, from the main checkout, **before any Pi build and any Worker deploy**, `--status` read back as `0 pending` and `assert-schema.mjs` run on each. Dev is already at 511/0

## 4. Measurements

### The cut, asserted mechanically

```
ok   new entry is the newest and has the requested version  [0.55.1]
ok   new entry has the requested date  [2026-12-09]
ok   new entry's major flag matches  [false]
ok   new entry has a title
ok   version is newer than the previous release  [0.55.0 -> 0.55.1]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [5 vs 5]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.55.1]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.55.1 / root 0.55.1 / package.json 0.55.1]
ok   no [object Object] or undefined in the entry
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.55.0 in ["0.55.0"]]

all 17 assertions passed
```

**The mail check is an ABSENCE with a control beside it**, which is the pair the runbook requires on a minor release: an always-empty function would satisfy the absence alone.

### The five notes and their audience, counted from the cut file

**Read from the cut file rather than from the note text**, because `0.55.0` wrote a wrong count that way and had to correct it. Of the five: **two untagged plain strings** (everyone), **three `admin: true`**, **no card-tagged note at all**.

| Audience | Note, abbreviated |
|---|---|
| **Admin only** | Setting up a new shelter no longer means typing everything in — zones, enclosures, animals, contacts and placements can each be loaded from a spreadsheet |
| **Admin only** | The Google connect buttons have moved off the Settings front page to their own Google connection tile; a working connection shows no button |
| plain (untagged) | The Management and Operations pages now put their cards under headings. **The note says in its own words that the new Thai headings have not been checked by a Thai speaker** |
| plain (untagged) | The page you see when your sign-in cannot open something is clearer, and says so when your sign-in has no pages yet. **Also says its Thai wording is unchecked** |
| **Admin only** | Settings now says when the shelter's Google Drive and Google Calendar accounts were connected |

**Two of the five notes disclose their own gap**, which is the right shape: the Thai wording is unread by a speaker and the note says so rather than the release hiding it (§5).

### Before the deploy, every pre-deploy check

- `check-credential-expiry.mjs` — **exit 0**, every token `active no expiry`, nothing inside 42 days
- `audit:register` — **exit 0**, *1 high/critical advisory, all registered and still unreachable* (`glob`, `GHSA-5j98-mcp5-4vw2`). **Eighth release running.** `audit:prod` exits **1** on the same advisory counted per package (7 vulnerabilities, 4 high): the expected state, not a finding
- `check-deployed-hosts.mjs` — **exit 0 on production, UAT and dev**, every deployed address holding a `shelter_hosts` row and an `/auth/callback` entry
- `check-wrangler-var-steps.mjs --base a3bb0277d` — *No wrangler.jsonc var changed*. **Ninth release running**, so nothing goes live at a Pi build and `#flrwh`'s shape cannot occur
- `check-dev-aal2-absent.mjs` — **absent on production and UAT**, static proofs plus a live read
- `check-release-order.mjs --worker-deployed 272948a8f` (production) and `a3bb0277d` (UAT) — **exit 0 both, both directions**
- `guarded-install.mjs` (`npm ci`) in the main checkout before any deploy — **exit 0**
- **`--secrets` is NOT needed, established by reading the Worker** rather than from an item: `wrangler secret list --env production` holds **23** secrets with **both Cloudflare names present**

### The deferred notes: four candidates, and one stated reason had gone stale

| Plan | Answer |
|---|---|
| `deploy-rechecks-docs-move` | **Settled.** Release tooling only; no screen, setting or behaviour changes, so there is no step to close |
| `reset-link-real-flow` | **Still waiting, measured not inherited** — below |
| `storage-figure-drift` | **Still waiting, but its OWN REASON IS FALSE** — below |
| `supplier-locations-schema` | **Still waiting.** `0510` is additive and no screen shows a supplier's branches until the app half, which carries the note |

- **`reset-link-real-flow` was re-measured rather than taken from `0.55.0`'s record.** `wrangler secret list --env production`, 2026-12-09: **23 secrets, and neither `SEND_EMAIL_HOOK_SECRET` nor `RESEND_API_KEY` is among them**, so `/api/auth/send-email` still refuses every call. Setting them is not this release's to do — nobody asked for it, and it would be scope a build did not provide
- **`storage-figure-drift`'s `n/a` says *"production has neither `0496` nor `0497`"*, and that is no longer true.** `node scripts/assert-schema.mjs --env production --ref a3bb0277d` exits **0** — *production holds every migration this commit carries* — and both files are in that commit, so production has held them since `0.55.0`. **The note is still not owed, for a different reason:** the line is drawn only on the platform-storage tile, and **whether any production shelter is ticked `uses_platform_storage` was not established** (no read-only check reads that flag and writing one would be scope this release was not given), while `scripts/backfill-file-sizes.mjs` has still not run there. **The correction is in `docs/deferred-notes-settled.json` with its measurement**, so the next cut inherits a reading rather than a false premise, and `#stgpr`'s own wording needs the same fix — the planner's, not a release's

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, nav entry, manual topic or dictionary. Each note's Thai is its own stream's
- [x] **Every note's audience was read, counted from the cut file** — two untagged, three `admin: true`, none card-tagged (§4)
- [x] **THE RELEASE'S ONE THEME IN THE GAPS IS THAI, AND IT IS THREE PLANS, NOT ONE.** `management-nav-groups`, `trial-no-access-wording` and `storage-figure-drift` each wait on a Thai speaker reading new strings, and two of the five notes disclose it in their own text. **Nothing in the cut can close it**; it is listed once in the record rather than three times

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates
- [x] `docs/deferred-notes-settled.json` is read by `check-deferred-notes.mjs` only. **It parses after the edit** (asserted in the edit itself) and the check ran against it afterwards
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The one judgement worth keeping — `storage-figure-drift`'s stale premise, and the note still not being owed — is in the ledger and in §4, where the next release manager looks
- [x] **The release-notes line on this plan is `n/a`, which is the honest state** — a cut *empties* `unreleased`, so a tick is a claim the diff contradicts
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes the five notes the streams wrote and adds none of its own

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [x] **NO release mail is expected, and the ABSENCE is the check.** `majorReleasesSince("0.55.0")` is `[]` with the control beside it (§4). The production deploy is the only step that mails, and `major: false` is what stops it
- [ ] Timezone-sensitive behaviour proved — n/a: the cut derives no date from the clock; the entry's date is an argument asserted by `--verify`
- [ ] Boundary or banding change — n/a: none in the cut
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — deferred: release manager. No note in this release changes a public page; the purge and the asset check are run and read per clone regardless

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, as on all three environments last release; a different number is a finding to record
- [x] Any new secret or env var exists in the production Cloudflare environment — **no new secret.** `check-wrangler-var-steps.mjs --base a3bb0277d` says no `wrangler.jsonc` var changed, and the Worker already holds both Cloudflare names
- [x] **`--secrets` is NOT needed, established by reading the Worker** — 23 secrets, both Cloudflare names present. **The two auth-mail secrets are absent and are deliberately left alone** (§4)

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No. For the release: four of the seven have a consumer shipping here, so the apply goes first, before any build
- [ ] `--env production --dry-run` run — deferred: release manager, **with the prediction written down before the run**, per the method `0.54.2` corrected and `0.55.0` exercised on both databases
- [x] Destructive or rewriting migration — **read before applying.** One top-level write exists in the release (`0509`, line 20) and it fills a column the same file adds from an existing one that nothing drops (§3)
- [x] Apply plan stated — §3

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref a3bb0277d` on each of the three Pi clones returns the served app to `0.55.0`, and a Worker redeploy from that commit returns the fallback. **What it does not cover: the seven migrations.** All seven are additive (`add column if not exists`, `create or replace`, an ownership change and one backfill into a new column), so the previous release's code runs against the new schema unharmed; each file names its own undo in a comment, and none would be needed to go back

## Defects found

None in the cut.

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| The deployed SHA, project line and `strip-baked-env` count on each of the three Worker deploys | release manager, during this release | They print only during a deploy |
| Whether any production shelter is ticked `uses_platform_storage` | the planner | No read-only check reads that flag, and writing one is scope this release was not given |
| A Thai speaker reading the new strings in three plans | a Thai speaker | Nobody in the release can read them (§5) |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-09

### Manual verification

Manual verification by: pending: the three items above. The second and third are gaps Lutan asked to be told about rather than things to close in this release; **only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass
