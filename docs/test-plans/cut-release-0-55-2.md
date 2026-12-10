# Feature test plan

## Header

| | |
|---|---|
| Feature | Cut release `0.55.2` — **MINOR, and it MAILS NOBODY**, on Lutan's instruction *"lets do a minor release, nop email, take note of gaps in test"* |
| Backlog item | n/a: a release cut is procedure, not a backlog item (`docs/release-procedure.md` §4) |
| Branch / worktree | `claude/cut-release-0-55-2` @ `C:\Development\Animal_Shelter_cut-release-0-55-2` |
| Dev server | n/a: the cut changes no page |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-10 |
| Carries a migration? | no — the release carries **five**, `0511`–`0515`, none of them the cut's |
| Tested at SHA | the tip of this branch at gates time, cut from `6cecf0602` |

## 1. Scope and risk

- [x] Change is described in one sentence — move the **six** notes in `unreleased` into a new `0.55.2` entry dated 2026-12-10 with `major: false`, **add a seventh note at the cut** for the mail layout whose held-back reason this deploy closes, empty `unreleased`, set `package.json` to match, and record five deferred-note answers in the ledger
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, `docs/deferred-notes-settled.json`, and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed by the cut, and no migration in this release touches the permission catalogue
- [x] Anything explicitly **out of scope** written down — **the two auth-mail Worker secrets were NOT set** and **`scripts/backfill-file-sizes.mjs` was NOT run**: both are facts measured today, not steps taken. **The `tg.` Cloudflare host was NOT added** — `0513` gives every shelter its permanent number but nothing reads it yet, and the host is Lutan's hands. **`#stgpr`'s stale wording was not fixed** — that is the planner's; the measurement stays in the ledger. A release ships the commits already on `main` and writes none

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-55-2` branched from `origin/main` at `6cecf0602` and exited 0
- [x] **`main` was read immediately before the cut and had not moved** — `6cecf0602` locally and on `origin`, neither ahead nor behind
- [x] **NO PULL REQUEST WAS OPEN AT CUT TIME.** `gh pr list --state open` returned nothing
- [x] **The backlog branch was folded in BEFORE the cut, and it had nothing to fold** — `git rev-list --count main..origin/backlog` is **0**, and `backlog` was fast-forwarded to `main` afterwards. This is the step whose late arrival cost `0.55.0` two presses; here there was no commit for it to carry
- [x] `node scripts/release-prs.mjs` — **exit 0, 32 PRs, #2232–#2264**, range `0ebad0b6e..HEAD`, range start read from `docs/releases/2026-12-09-0-55-1.md` and confirmed as the **previous** release. **Six PRs were squash-merged** and resolved from GitHub rather than from a merge commit. **#2261 is absent on purpose:** it was opened and closed unmerged earlier today (an orphan branch whose content was already on `main`), so it belongs to no release
- [x] `node scripts/check-test-plan.mjs --base 0ebad0b6e` across the release — **exit 0, *Nothing to fix***, **32 plans**, with one warning read and recorded under *Defects found*
- [x] `node scripts/check-release-guards.mjs` — exit 0, 32 assertions
- [x] `node scripts/check-deferred-notes.mjs 0ebad0b6e HEAD` — exit 0, **four candidates in range and ten carried**, every one answered in §4
- [x] `node scripts/cut-release.mjs 0.55.2 2026-12-10 minor --verify --base <built base>` — **all 17 assertions passed**, pasted in §4. **A built base was required**, because the cut adds a note (§4)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, every exit code `0`**, read from the command itself and **not** through a pipe (output redirected to a file, per the runbook's `tail` trap):

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 66s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 121s
=== gates: test — npm test
=== gates: test exited 0 after 73s
=== gates: build — npm run build
=== gates: build exited 0 after 163s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

The cut carries none. **The release carries five, `0511`–`0515`.** Two name a consumer shipping in this same release (`0514` and `0515`, both `src/app/management/expenses/page.tsx`); three name `none` (`0511`, `0512`, `0513`). So the apply precedes every Pi build and every Worker deploy.

### The prediction, written before any run

- [x] **Cross-file dependency scan done, and it found a REAL one.** `0514` and `0515` both select `date_precision` and `bill_period` from `general_bills` and `utility_bills` — **columns `0511` adds**. The numbering already orders them correctly for a real apply, which commits each file before the next starts
- [x] **THEREFORE THE DRY RUN IS PREDICTED TO FAIL ON `0514` AND `0515`, AND THAT IS THE EXPECTED ARTEFACT RATHER THAN A BROKEN FILE.** `--dry-run` runs each file in its own `begin … rollback`, so `0511`'s columns are gone before `0514` is parsed (`CLAUDE.md`, *Database migrations*: the trap is that a red dry-run normally means "do not apply" and here the correct action is to apply). **Prediction: `0511`, `0512`, `0513` dry-run `ok`; `0514` and `0515` fail naming `date_precision` or `bill_period`; all five then apply cleanly.** Kept the strict way round — over-predicting a failure pre-excuses a real one, so the prediction says exactly which two and exactly why
- [x] **What each pending file creates, read from the files:** `0511` adds `date_precision` and `bill_period` to `general_bills` and `utility_bills`, drops `bill_date`'s `not null` and adds a check constraint tying the three together; `0512` is `create or replace` on **26** views and functions, additive only, appending a `labels jsonb` column to each and dropping nothing; `0513` adds `shelters.number` with its sequence, unique and positive constraints and a trigger that refuses a change; `0514` creates `expense_less_precise`; `0515` creates the month-only report function

### The destructive reading, done before applying

- [x] **A grep for a top-level `update`, `delete` or `truncate` flags one file only — `0513`** — and the flagged lines were then separated from function and trigger bodies by reading the file, not by trusting the grep's line numbers. **Four of the five contain no top-level data write at all**
- [x] **`0513`'s two top-level writes fill a column the same file adds, and nothing existing is rewritten.** Line 16 adds `shelters.number`; lines 21–22 fill it from `nextval('shelter_number_seq')`, Lanna first so it is `1` and the rest by age. **No existing column is read, altered or dropped**, so there is no information the backfill can lose
- [x] **`0513` TIGHTENS, and the tightening is self-consistent within the one file.** It sets `not null` and `unique` on `number` *after* the backfill and gives the column a `nextval` default, so a row written by code that knows nothing about it still satisfies both. **`0511` tightens too** — a check constraint requiring `bill_date is not null` whenever `date_precision = 'day'`, which every existing row defaults to. **That cannot fail on existing rows, and the reason is in the file rather than in the data:** the same statement that adds the constraint is preceded by `alter column bill_date drop not null`, so before this migration `bill_date` was `not null` on both tables and no row can be null. Read, not assumed
- [x] **Before-picture of the table `0513` writes.** **There is no read-only check that reads `shelters`, and writing one would be scope this release was not given** — said plainly rather than left as a silent omission. The closest standing reading was taken on all three databases instead: `check-production.mjs env-google-holder` answers *Exactly one holder: lanna ("Lanna Care for Animals")* on production, UAT and dev. **The backfill carries its own proof:** `not null` and `unique` are applied in the same transaction, so a row the backfill missed, or two rows given the same number, would fail the apply rather than pass it quietly
- [x] Apply plan stated — `0511`–`0515`, **UAT first as the rehearsal, production second**, from the main checkout, **before any Pi build and any Worker deploy**, `--status` read back as `0 pending` and `assert-schema.mjs` run on each. Dev, which the test site serves, is read in the same pass

## 4. Measurements

### The cut, asserted mechanically

```
ok   new entry is the newest and has the requested version  [0.55.2]
ok   new entry has the requested date  [2026-12-10]
ok   new entry's major flag matches  [false]
ok   new entry has a title
ok   version is newer than the previous release  [0.55.1 -> 0.55.2]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [7 vs 7]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.55.2]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.55.2 / root 0.55.2 / package.json 0.55.2]
ok   no [object Object] or undefined in the entry
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.55.0 in ["0.55.0"]]

all 17 assertions passed
```

**The mail check is an ABSENCE with a control beside it**, which is the pair the runbook requires on a minor release: an always-empty function would satisfy the absence alone.

### The built base, and why this cut needed one

`--verify` compares against `origin/main:src/lib/releases.ts`, **which stops being the pre-cut state the moment the cut adds a note** — two assertions then fail on a count that is correct. This cut adds one note, so the base was built by hand: `origin/main`'s file **plus exactly that one note** in its `unreleased`, nothing else. All 17 then pass, and *every note carried across character-identical* and *nothing invented* `[7 vs 7]` both mean something, because the carried six and the added one are each asserted rather than waved through. **This ends six releases running with no built base**, and the reason is recorded here so the next manager does not read `[7 vs 6]` as a bad cut.

### The seven notes and their audience, counted from the cut file

**Read from the cut file rather than from the note text**, because `0.55.0` wrote a wrong count that way and had to correct it. Of the seven: **six untagged plain strings** (everyone), **one `admin: true`**, **no card-tagged note at all**.

| Audience | Note, abbreviated |
|---|---|
| plain (untagged) | Every resident at Lanna now reads Desexed Yes except Moo Ping (Lek), on the Director's word, and the public profiles carry the tick |
| plain (untagged) | A shelter's own logo now shows on its sign-in pages even while its website is locked |
| plain (untagged) | You can now file a bill even when you cannot read its date — month only, year only, or not at all — and Expenses marks a month-only bill with a star and says how much of the month rests on a day nobody knows. **Says its own Thai is unchecked** |
| plain (untagged) | A supplier can now have branches, with the branch number printed on the receipt, and a bills account can be matched to one. **Says its own Thai is unchecked** |
| plain (untagged) | The left-hand menu now lists every page you can open, grouped under Money, Animals and People. **Says its own Thai is unchecked** |
| plain (untagged) | Bills settings has a new Match old suppliers tab, grouping the names typed in before branches existed. **Says its own Thai is unchecked** |
| **Admin only** | The release announcement email, and the email sent when a trial shelter is set up, now use the same layout as the app's other emails. **Added at the cut** |

**FOUR OF THE SEVEN NOTES DISCLOSE THEIR OWN GAP IN THEIR OWN TEXT** — the new Thai has not been read by a Thai speaker. The release neither hides it nor claims to have closed it, and it is the same theme as `0.55.1`'s: **third release running** (§5).

### Before the deploy, every pre-deploy check

- `check-credential-expiry.mjs` — **exit 0**, every token `active no expiry`, nothing inside 42 days. `CLOUDFLARE_PURGE_TOKEN` and `CLOUDFLARE_ANALYTICS_TOKEN` are `not set` for test, which is the standing state and not a lapse
- `audit:register` — **exit 0**, *1 high/critical advisory, all registered and still unreachable* (`glob`, `GHSA-5j98-mcp5-4vw2`). **Ninth release running.** `audit:prod` exits **1** on the same advisory counted per package (7 vulnerabilities, 3 moderate and 4 high): the expected state, not a finding
- `check-deployed-hosts.mjs` — **exit 0 on production, UAT and dev**, every deployed address holding a `shelter_hosts` row and an `/auth/callback` entry. **Four addresses on production**, two on UAT, two on dev
- `check-wrangler-var-steps.mjs --base 0ebad0b6e` — *No wrangler.jsonc var changed*. **Tenth release running**, so nothing goes live at a Pi build and `#flrwh`'s shape cannot occur
- `check-dev-aal2-absent.mjs` — **absent on production and UAT**, static proofs (516 migration files read) plus a live read of each project
- `check-production.mjs env-google-holder` — *Exactly one holder: lanna* on **production, UAT and dev**
- `guarded-install.mjs` (`npm ci`) in the main checkout before any deploy — **exit 0**
- **`--secrets` is NOT needed, established by reading the Worker** rather than from an item: `wrangler secret list --env production` holds **23** secrets
- `check-release-order.mjs` — run at §5 of the runbook, immediately before the apply, and recorded in the release record

### The deferred notes: four candidates in range, ten carried, and FOUR ANSWERS CHANGED

| Plan | Answer |
|---|---|
| `bill-date-precision-app` | **SETTLED — closed here.** Its `n/a` said the reporting half was outstanding because `expense_less_precise` was not applied. **This release applies `0514` and `0515`**, and the bill-date note describes the month section, the star and the undated line |
| `expense-less-precise-schema` | **SETTLED — closed here** by the same apply and the same note |
| `release-mail-shared-layout` | **SETTLED by WRITING its note.** Its `n/a` said *"the mail only changes once a release is deployed, which has not happened"* — **this deploy is that step**, so the reason dies with this release and the note is owed here rather than held back again |
| `tag-links-shelter-subdomain` | **STILL WAITING.** `0513` gives every shelter its permanent number, but nothing reads it and the `tg.` host is not added in Cloudflare, which is Lutan's hands |
| `supplier-locations-schema` (carried) | **SETTLED.** Its `n/a` said the note ships with the screen; **the app half shipped in this very range** (#2235, #2243) and the supplier-branches note is in this release |

- **`release-mail-shared-layout` is the one worth reading, and it is the handover's own lesson applied.** `0.55.1`'s handover says a deferred note's stated reason is a claim about the past and must be re-measured, because *"withholding a note on a dead reason is as wrong as publishing one early"*. This reason names a deploy, and this is the deploy. **It is tagged `admin: true`, not left plain:** the release announcement goes to admins and the trial notice to a product administrator, so a plain string would show it to every shelter user who will never receive either
- **`auth-mail-hook` and `reset-link-real-flow` were re-measured, not inherited** — one command answers both. `wrangler secret list --env production`, 2026-12-10: **23 secrets, and neither `SEND_EMAIL_HOOK_SECRET` nor `RESEND_API_KEY` is among them**, so `/api/auth/send-email` still refuses every call and Supabase sends the auth mail itself. **Setting them is not this release's to do** — nobody asked, and it would be scope a build did not provide
- **`storage-figure-drift` is left exactly as `0.55.1` corrected it**, with its measurement in the ledger. The note is still not owed, and the open question — whether any production shelter is ticked `uses_platform_storage` — still has no read-only check to answer it

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, nav entry, manual topic or dictionary. Each note's Thai is its own stream's
- [x] **Every note's audience was read, counted from the cut file** — six untagged, one `admin: true`, none card-tagged
- [x] **THE RELEASE'S ONE THEME IN THE GAPS IS THAI, THIRD RELEASE RUNNING, AND IT IS NOW IN THE NOTES THEMSELVES.** Four of the seven notes say in their own text that the new Thai has not been checked by a Thai speaker, and three plans (`bill-date-precision-app`, `complete-menu-grouped`, `supplier-location-matching`) wait on a Thai speaker to read them. **Nothing in a release can close it** — it needs a person who reads Thai — so it is listed once rather than four times, and it is the gap most worth putting in front of someone

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates. **The one added note is an object rather than a plain string**, which is the shape the type already carries (`{ text, admin: true }`) and which the *no `[object Object]` or `undefined`* assertion covers
- [x] `docs/deferred-notes-settled.json` is read by `check-deferred-notes.mjs` only. **It parses after the edit** (asserted in the edit itself) and the check ran against it afterwards
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The one judgement worth keeping — publishing `release-mail-shared-layout`'s note because this deploy closes its step, and tagging it `admin` — is in §4 and in the ledger, where the next release manager looks
- [x] `README.md` still accurate — unchanged by the cut
- [x] **The release-notes line on this plan is `n/a`, which is the honest state** — a cut *empties* `unreleased`, so a tick is a claim the diff contradicts, however many notes it publishes
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes the six notes the streams wrote and the one whose step this deploy closes; the cut itself has no surface
- [x] Commit messages say why, not just what
- [x] **Claims in this plan were measured, not reasoned** — every figure above is a command's own output, and the two places where something was *read from a file* rather than measured against data (`0511`'s constraint, `0513`'s backfill proof) say so in those words

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [x] **NO release mail is expected, and the ABSENCE is the check.** `majorReleasesSince("0.55.1")` is `[]` with the control beside it (§4). The production deploy is the only step that mails, and `major: false` is what stops it. **Note the irony and do not misread it:** this release *changes how the release mail looks* and *sends none*
- [ ] Timezone-sensitive behaviour proved — n/a: the cut derives no date from the clock; the entry's date is an argument asserted by `--verify`
- [ ] Boundary or banding change — n/a: none in the cut
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — deferred: release manager. The purge and the asset check are run and read per clone regardless, with the exit code read per clone (`#ckast`)

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, as on all three environments last release; a different number is a finding to record
- [x] Any new secret or env var exists in the production Cloudflare environment — **no new secret.** `check-wrangler-var-steps.mjs --base 0ebad0b6e` says no `wrangler.jsonc` var changed
- [x] **`--secrets` is NOT needed, established by reading the Worker** — 23 secrets. **The two auth-mail secrets are absent and are deliberately left alone** (§4)

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No. For the release: two of the five have a consumer shipping here, so the apply goes first, before any build
- [ ] `--env production --dry-run` run — deferred: release manager, **with the prediction written down before the run** (§3), including which two files are expected to fail and why that is the runner's per-file transaction rather than a defect
- [x] Destructive or rewriting migration — **read before applying.** Two top-level writes exist in the release (`0513`, lines 21–22) and they fill a column the same file adds, reading nothing existing (§3)
- [x] Apply plan stated — §3

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref 0ebad0b6e` on each of the three Pi clones returns the served app to `0.55.1`, and a Worker redeploy from that commit returns the fallback. **What it does not cover: the five migrations.** `0511`, `0513`, `0514` and `0515` are additive and `0512` is `create or replace` appending a column to each view, so `0.55.1`'s code runs against the new schema unharmed — **with one thing worth naming rather than glossed**: `0511` drops `bill_date`'s `not null`, which only widens what the old code may write, and its check constraint holds every old write to the `'day'` default the old code already produced. Each file names its own undo in a comment, and none would be needed to go back

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **A test plan names a migration file that does not exist.** `docs/test-plans/bill-date-precision-schema.md` names `0511_bill_date_precision_harness.sql`, which is not in `supabase/migrations/`. `check-test-plan.mjs` reports it as a **warning, not a failure**, so the run still exits 0 | `docs/test-plans/bill-date-precision-schema.md` | **Accepted, and recorded rather than fixed.** The harness was a `begin … rollback` exercise that was run and not committed, which is the ordinary pattern; the plan names it as though it were a file. Nothing about the release is affected — `0511` itself exists and is correct. **Not fixed here because a release writes no commits beyond the cut**; it is the stream's line to correct |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| The deployed SHA, project line and `strip-baked-env` count on each of the three Worker deploys | release manager, during this release | They print only during a deploy |
| **A Thai speaker reading the new strings in four of this release's seven notes** | a Thai speaker | Nobody in the release can read them, and no release can close it (§5) |
| Whether any production shelter is ticked `uses_platform_storage` | the planner | No read-only check reads that flag, and writing one is scope this release was not given |
| A read-only check that reads the `shelters` table, so a future `shelters` migration has a before-picture | the planner | `0513` had none; the backfill's own `not null` and `unique` stood in for it this time |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-10

### Manual verification

Manual verification by: pending: the four items above. The Thai read and the two planner items are gaps Lutan asked to be told about rather than things to close in this release; **only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass
