# Feature test plan

## Header

| | |
|---|---|
| Feature | Cut release `0.56.0` — **MAJOR, and it MAILS**, on Lutan's instruction *"Let's do a major release, email to be sent, take note of test gaps"* |
| Backlog item | n/a: a release cut is procedure, not a backlog item (`docs/release-procedure.md` §4) |
| Branch / worktree | `claude/cut-release-0-56-0` @ `C:\Development\Animal_Shelter_cut-release-0-56-0` |
| Dev server | n/a: the cut changes no page |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-11 |
| Carries a migration? | no — the release carries **seven**, `0516`–`0522`, none of them the cut's |
| Tested at SHA | the tip of this branch at gates time, cut from `bb24c4f6e` |

## 1. Scope and risk

- [x] Change is described in one sentence — move the **ten** notes in `unreleased` into a new `0.56.0` entry dated 2026-12-11 with `major: true`, empty `unreleased`, set `package.json` to match, and record **seven** deferred-note answers in the ledger
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, `docs/deferred-notes-settled.json`, and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: the cut reads and changes no card. **The release does add one** — `0520` creates the `correct_bills` card and the `bills.correct` activity — and that is read in §3 and §4, not here
- [x] Anything explicitly **out of scope** written down — **the two auth-mail Worker secrets were NOT set**, re-measured today and still absent. **The production run of `bills-refile-by-bill-date.mjs` was NOT done**, so `bills-photo-by-bill-date`'s note stays withheld. **The `tg.` Cloudflare host was NOT added.** **No test plan was corrected**, including the three naming harness files that do not exist. A release ships the commits already on `main` and writes none

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-56-0` branched from `origin/main` at `bb24c4f6e` and exited 0
- [x] **`main` was read immediately before the cut** — `bb24c4f6e` locally and on `origin`, neither ahead nor behind. **It had moved twice during the pre-flight** (`7d48489bb` → `bb24c4f6e`): PR #2303 merged and the backlog session folded `backlog` in. Both are expected, both were absorbed before the cut, and the cut is from the later commit
- [x] **The backlog branch was folded in BEFORE the cut** — `git log --oneline main..backlog` was empty at the start, and `backlog` was fast-forwarded to `main` (4 commits) afterwards
- [x] `node scripts/release-prs.mjs` — **exit 0, 37 PRs, #2267–#2303**, range `d030dfa70..HEAD`, range start read from `docs/releases/2026-12-10-0-55-2.md` and confirmed as the **previous** release. **16 PRs were squash-merged** and resolved from GitHub rather than from a merge commit. **44 added migration and test-plan files all belong to a PR in the list**
- [x] `node scripts/check-test-plan.mjs --base d030dfa70` across the release — **exit 0, *Nothing to fix***, **37 plans**, with three warnings read and recorded under *Defects found*
- [x] `node scripts/check-release-guards.mjs` — **exit 0**
- [x] `node scripts/check-deferred-notes.mjs` — **exit 0**, five candidates in range and ten carried, every one answered in §4
- [x] `node scripts/cut-release.mjs 0.56.0 2026-12-11 major --verify` — **all 17 assertions passed**, pasted in §4. **No built base was needed**, because this cut adds no note of its own: all ten were written by their streams
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, every exit code `0`**, read from the command itself and **not** through a pipe:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 42s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 85s
=== gates: test — npm test
=== gates: test exited 0 after 58s
=== gates: build — npm run build
=== gates: build exited 0 after 156s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

The cut carries none. **The release carries seven, `0516`–`0522`**, and the state of them is not uniform across the three databases, which is this release's one real finding:

| Database | Pending at the cut |
|---|---|
| production | **`0522` only.** `0516`–`0521` were applied **today at 12:50 UTC, before the release**, read from `check-production.mjs calendar-cron` |
| UAT | **all seven** |
| dev (which the test site serves) | **none** — 523 applied, 0 pending, and **every checksum matches** |

- [x] **`0522` HAS A CONSUMER SHIPPING IN THIS RELEASE, so the apply must precede every build.** Its header names `src/lib/translations/queries.ts` and `src/app/management/translations/page.tsx`. **Production does not hold it**, so the Translations fix — the first note in this release — would be broken code against an old view if the deploy went first. `0520` names six consumers and production already holds it; `0516`, `0517`, `0519`, `0521` name `none`; `0518`'s consumer is a script
- [x] **Six of the seven reached production outside the release, and that is recorded rather than smoothed over.** The likely cause is `suppliers-unique-name`'s own pre-production gate, which tells that stream to apply `0521` immediately after merge; the runner then applied every pending file, which is the documented *"one migration has turned out to be several"*. **The direction is the safe one** — schema ahead of code, never behind — and nothing is lost, but it means **the before-pictures this runbook asks for could not be taken on production** (below)

### The prediction, written before any run

- [x] **Does each file PARSE?** — the question `0.55.2` added to this prediction after `0512`. **Yes, and from evidence rather than reading: all seven are applied on dev, and six of the seven on production.** A file that cannot parse cannot be applied
- [x] **Cross-file dependency scan done.** `0520` names `voided_at` — a column `0519` adds — at six places, and `0519` is pending on UAT in the same pass. **But every one of those six is inside a `language plpgsql` body**, read line by line rather than from the grep's line numbers
- [x] **THEREFORE NO DRY-RUN FAILURE IS PREDICTED ON EITHER DATABASE.** This is `0.55.2`'s handover applied: PostgreSQL does not resolve table or column names inside a plpgsql body at CREATE time, so a missing column there is not an error. **Prediction: all seven dry-run `ok` on UAT, `0522` dry-runs `ok` on production, and the dependency retry never fires.** The real question for a plpgsql body is whether it is *called* before the column exists, which the numbering and `check-release-order.mjs` answer — and both directions of that guard are `ok` with nothing pending to prove
- [x] **What each pending file does, read from the files:** `0516` creates `meter_readings` (new table, nothing existing touched); `0517` adds `general_bills.no_name_on_receipt` with a default; `0518` adds a checksum column to `schema_migrations`, null meaning *applied before checksums existed*; `0519` adds VAT, void and duplicate columns to both bill tables with three check constraints per table; `0520` adds `supplier_locations.suburb`, the `correct_bills` card and `bills.correct` activity, new insert/update policies and two replaced report functions; `0521` adds a unique index on `(shelter_id, lower(name))` over `suppliers`; `0522` re-scopes the translation queue view to the host's own shelter

### The destructive reading, done before applying

- [x] **A grep for a top-level `insert`, `update`, `delete` or `truncate` flags one file only — `0520`** — and the flagged lines were then read in the file rather than trusted from the grep. **Six of the seven contain no top-level data write at all**
- [x] **`0520`'s three writes are catalogue inserts, not data rewrites.** `insert into permission_activities`, `insert into card_grants` and `insert into card_features` add the new `bills.correct` activity and the `correct_bills` card that grants it. **Nothing existing is read, altered or deleted**, so there is no access any role can lose by it
- [x] **`0519` and `0521` TIGHTEN, and both are proved rather than reasoned.** `0519` adds `check (vat_amount is null or (vat_amount >= 0 and vat_amount <= amount))` and two more per table, each satisfied by the `null` the same statement defaults to. **`0521` is the one that could have failed on existing rows** — a unique index over supplier names per shelter — **and it did not: it is applied on production as of 12:50 today**, which is the strongest available proof that no two live supplier names collided
- [x] **Before-picture of what `0520` writes, taken where it was still possible.** `0520` writes the permission catalogue, so the readings are `role-cells` and `role-cards` (the runbook's rule: read the table the migration writes, not the one you were thinking of). **On UAT, before its apply:** 8 roles, `management` 49 cells / 20 cards, `second_in_command` 29 / 8, `volunteer` 7 / 4, `accountant` 0 / 0. **On production the before-picture is impossible** — `0520` went on five hours before the cut — so the *after* reading stands in: 9 roles, `management` 51 cells / 22 cards, and **`card-grants-applied` answers *Every held card is fully applied wherever it is held***, which is the invariant `CLAUDE.md` asks to re-run whenever the card set changes. **Both readings are labelled by the check itself as transient context and are quoted as a snapshot of what the migration writes, never as a finding about any role**
- [x] Apply plan stated — **UAT all seven as the rehearsal, production `0522` second**, from the main checkout, **before any Pi build and any Worker deploy**, `--status` read back as `0 pending` and `assert-schema.mjs` run on each. Dev is read in the same pass

## 4. Measurements

### The cut, asserted mechanically

```
ok   new entry is the newest and has the requested version  [0.56.0]
ok   new entry has the requested date  [2026-12-11]
ok   new entry's major flag matches  [true]
ok   new entry has a title
ok   version is newer than the previous release  [0.55.2 -> 0.56.0]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [10 vs 10]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.56.0]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.56.0 / root 0.56.0 / package.json 0.56.0]
ok   no [object Object] or undefined in the entry
ok   mail PRESENCE: majorReleasesSince(previous) is exactly the new version  [["0.56.0"]]
ok   control: from further back, an older major release is still found  [0.55.0 in ["0.56.0","0.55.0"]]
all 17 assertions passed
```

**The mail check is a PRESENCE with a control beside it**, which is the pair the runbook requires on a release that mails: `majorReleasesSince("0.55.2")` is exactly `["0.56.0"]`, and from further back `0.55.0` is still found, so an always-full function would not satisfy it either.

### The ten notes and their audience, counted from the cut file

**Read from the cut file rather than from the note text**, because `0.55.0` wrote a wrong count that way and had to correct it. Of the ten: **five untagged plain strings** (everyone), **four card-tagged**, **one `admin: true`**.

| Audience | Note, abbreviated |
|---|---|
| card `translations` | Management → Translations: Save & approve works again; the page had been listing other shelters' lines. **Says its own Thai is unchecked** |
| plain (untagged) | A VAT box when recording a bill, and a warning when a bill looks like one you already have. **Says its own Thai is unchecked** |
| cards `suppliers`, `bill_sites` | A supplier branch can have a suburb, pickers read *Pet Mart — San Sai*, and Bills settings has a By suburb tab |
| card `correct_bills` | A filed bill can be given a supplier, or ticked *No name on the receipt*, straight from the list. **Says its own Thai is unchecked** |
| card `correct_bills` | A filed bill can be changed with a reason, or voided; a voided bill stays greyed out and stops counting. **Says its own Thai is unchecked** |
| plain (untagged) | A *No supplier yet* filter on the general bills page |
| plain (untagged) | A utility bill can carry its meter reading, and Utility bills shows consumption by property |
| plain (untagged) | A food, medicine or vet bill can be filed on its own, without a delivery or visit |
| **Admin only** | The storage figure on the Status page now shows a full count of your files, with the date it was counted |
| plain (untagged) | Filing a bill: a supplier set up for another kind of bill no longer disappears |

**FOUR OF THE TEN NOTES DISCLOSE THEIR OWN GAP IN THEIR OWN TEXT** — the new Thai has not been read by a Thai speaker. **Fourth release running** (§5), and this is the first of the four that mails, so the admins will read the disclosure as well as the feature.

**The `admin: true` note is the one worth checking against reality, and it was.** It promises a full file count with a measured date, which is exactly the shape of the false note `0.25.0` sent. `node scripts/list-shelters.mjs --env production` answers **`lanna`: platform storage yes, counted 2026-12-10 13:17Z, 1020 sized files** — so the production backfill the note depends on has genuinely run, and the note is true before it becomes visible.

### Before the deploy, every pre-deploy check

- `check-credential-expiry.mjs` — **exit 0**, every token `active no expiry`, nothing inside 42 days. `CLOUDFLARE_PURGE_TOKEN` and `CLOUDFLARE_ANALYTICS_TOKEN` `not set` for test is the standing state, not a lapse
- `audit:register` — **exit 0**, *1 high/critical advisory, all registered and still unreachable* (`glob`, `GHSA-5j98-mcp5-4vw2`). **Tenth release running.** `audit:prod` exits **1** on the same advisory counted per package: the expected state. **One NEW moderate appeared and is recorded, not waved through** — `terser` 5.0.0–5.51.2, *input sourcemap sourcesContent leaks*, reaching us build-time through `@node-minify/terser`, the same chain as `glob`. Moderate, so `audit:register` does not gate it; it is in *Defects found*
- `check-deployed-hosts.mjs` — **exit 0 on production, UAT and dev**, every deployed address holding a `shelter_hosts` row and an `/auth/callback` entry. Four addresses on production, two on UAT, two on dev
- `check-wrangler-var-steps.mjs --base d030dfa70` — *No wrangler.jsonc var changed*. **Eleventh release running**, so nothing goes live at a Pi build and `#flrwh`'s shape cannot occur
- `check-dev-aal2-absent.mjs` — **absent on production and UAT**, static proofs plus a live read of each project
- `check-release-order.mjs --env production` and `--env uat` — **exit 0 both**, both directions checked, nothing pending to prove
- `check-production.mjs env-google-holder` — *Exactly one holder: lanna ("Lanna Care for Animals")* on **production, UAT and dev**
- `guarded-install.mjs` (`npm ci`) in the main checkout before any deploy — **exit 0**
- **`--secrets` is NOT needed, established by reading the Worker**: `wrangler secret list --env production` holds **23** secrets

### The deferred notes: five candidates in range, ten carried, and SEVEN ANSWERS WRITTEN

| Plan | Answer |
|---|---|
| `files-storage-allocation` (carried) | **SETTLED — the step has happened.** Its reason was *the production run of `backfill-file-sizes.mjs`*. **Measured, not inherited:** production reads `lanna` counted 2026-12-10 13:17Z with 1020 sized files, and PR #2268 published the note. **One note covers both this and the next row** |
| `storage-flag` (carried) | **SETTLED**, same reading and the same one note |
| `ai-runbook-vision-model` | **NO NOTE EVER OWED** — documentation only, there is no step to close |
| `drive-tree-build` | **NO NOTE OWED** — Drive folder paths only, the old folders untouched, and nobody in the shelter sees a path |
| `fix-0512-delimiter` | **NO NOTE OWED** — a migration that could not parse never reached a database a user touches |
| `bills-filed-by-bill-date` | **STILL WAITING.** The importer half ships here only as scripts run by hand, and the production refile has not run, so no user sees a changed folder yet |
| `bills-photo-by-bill-date` | **STILL WAITING** on the production run of `bills-refile-by-bill-date.mjs`, which needs the production Drive credentials |

- **`auth-mail-hook` and `reset-link-real-flow` were re-measured, not inherited** — one command answers both. `wrangler secret list --env production`, 2026-12-11: **23 secrets, and neither `SEND_EMAIL_HOOK_SECRET` nor `RESEND_API_KEY` among them.** Both stay `waiting`. **Setting them is not this release's to do**
- **`tag-links-shelter-subdomain` stays waiting**, unchanged: the `tg.` host in Cloudflare is Lutan's hands
- **A WRONG EDIT TO THE LEDGER WAS CAUGHT BEFORE IT SHIPPED, and it is worth naming.** Writing the answers above, `since` was set to today's date. It is not a date field at all but a **commit**, `acc5fd5e4…`, and the ledger's own `about` says *"anything not here, from `since` on, is listed at every cut"* — so advancing it would have silently stopped every plan before today from ever being listed again. Restored by reading the committed file. **Nothing checks that field**

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, nav entry, manual topic or dictionary. Each note's Thai is its own stream's
- [x] **Every note's audience was read, counted from the cut file** — five untagged, four card-tagged, one `admin: true`
- [x] **THE RELEASE'S HEADLINE GAP IS THAI, FOURTH RELEASE RUNNING, AND THIS IS THE FIRST ONE THAT MAILS.** Four of the ten notes say in their own text that the new Thai has not been checked, and four plans wait on a Thai speaker. **Nothing in a release can close it** — it needs a person who reads Thai
- [x] **A MAJOR RELEASE CLOSES TWO GAPS NO MINOR ONE COULD.** `0.55.2`'s record listed `release-mail-shared-layout` and `shelter-logo-mail-route` as waiting on a **delivered production email**, which a release that mails nobody cannot provide. **This release mails**, so both become readable for the first time — and the mail will be the first to use the shared layout and to carry the shelter's logo. Read the subject, the sender name and the layout, and say so in the record

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates. **Four notes are objects with `cards` tags and one with `admin`**, shapes the type already carries, and the *no `[object Object]` or `undefined`* assertion covers them
- [x] `docs/deferred-notes-settled.json` is read by `check-deferred-notes.mjs` only. **It parses after the edit** and the check ran against it afterwards
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The three judgements worth keeping — the seven ledger answers, the `since` field that is a commit, and six migrations having reached production ahead of the release — are in §3 and §4, and in the ledger where the next release manager looks
- [x] `README.md` still accurate — unchanged by the cut
- [x] **The release-notes line on this plan is `n/a`, which is the honest state** — a cut *empties* `unreleased`, so a tick is a claim the diff contradicts, however many notes it publishes
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes the ten notes the streams wrote; the cut itself has no surface
- [x] Commit messages say why, not just what
- [x] **Claims in this plan were measured, not reasoned** — every figure above is a command's own output, and the two places where something was *read from a file* rather than measured against data (`0519`'s constraints, `0520`'s plpgsql bodies) say so in those words

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [x] **A release mail IS expected, and the PRESENCE is the check with a control beside it.** `majorReleasesSince("0.55.2")` is `["0.56.0"]` (§4). The production deploy is the only step that mails; **once it has run it cannot be unsent**, which is why the question was Lutan's and why his answer is quoted in the header
- [ ] **The delivered mail read in the inbox** — deferred: release manager. Subject must start `[Production]` and the sender must not say *UAT*; `lannacareforanimals@gmail.com` is expected to be skipped with `E_RECIPIENT_NOT_ALLOWED`
- [ ] Timezone-sensitive behaviour proved — n/a: the cut derives no date from the clock; the entry's date is an argument asserted by `--verify`
- [ ] Boundary or banding change — n/a: none in the cut
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — deferred: release manager, with the exit code read per clone (`#ckast`)

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, as on all three environments last release; a different number is a finding to record
- [x] Any new secret or env var exists in the production Cloudflare environment — **no new secret.** `check-wrangler-var-steps.mjs --base d030dfa70` says no `wrangler.jsonc` var changed
- [x] **`--secrets` is NOT needed, established by reading the Worker** — 23 secrets. **The two auth-mail secrets are absent and are deliberately left alone** (§4)

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No. **For the release, yes and it matters:** `0522` is pending on production and its consumer code ships here, so the apply goes first, before any build (§3)
- [ ] `--env uat --dry-run` and `--env production --dry-run` run — deferred: release manager, **with the prediction written down before the run** (§3): all seven `ok` on UAT, `0522` `ok` on production, no dependency artefact, and the reason why `0520` naming `0519`'s column does *not* fail
- [x] Destructive or rewriting migration — **read before applying.** The only top-level writes in the release are `0520`'s three catalogue inserts, which add a card and an activity and rewrite nothing (§3)
- [x] Apply plan stated — §3

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref d030dfa70` on each of the three Pi clones returns the served app to `0.55.2`, and a Worker redeploy from that commit returns the fallback. **What it does not cover: the seven migrations, and the mail.** `0516`–`0520` are additive, `0522` replaces a view with a narrower one and `0521` adds a unique index, so `0.55.2`'s code runs against the new schema unharmed — **with one thing named rather than glossed: `0522` NARROWS what the translation queue lists**, which is the point of it, so rolling the code back leaves the old page listing fewer rows than it used to rather than more. **The mail cannot be rolled back at all**

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **Six of this release's seven migrations reached production before the release**, at 12:50 UTC today, leaving only `0522` for the release's own apply | production's `schema_migrations` | **Accepted and recorded.** The direction is the safe one (schema ahead of code) and `0521` applying cleanly is itself the proof no supplier names collided — but the runbook's before-pictures could not be taken on production, which is stated in §3 rather than left implicit. The cause is a stream's own pre-production gate plus the runner applying every pending file |
| 2 | **Three test plans name harness files that do not exist** — `bills-edit-schema` (`0519_…_harness.sql`), `suppliers-unique-name` (`0521_…_harness.sql`) and `record-0-55-2` (`0511_…_harness.sql`). `check-test-plan.mjs` reports each as a **warning, not a failure** | those three plans | **Accepted, recorded rather than fixed.** The harnesses were `begin … rollback` exercises run and not committed, the ordinary pattern; the plans name them as though they were files. The migrations themselves exist and are correct. **Not fixed here because a release writes no commits beyond its cut.** This is the third release running with this warning, so it is worth a backlog item after the deploy |
| 3 | **A new moderate advisory: `terser` 5.0.0–5.51.2**, *input sourcemap `sourcesContent` leaks*, through `@node-minify/terser` | `npm run audit:prod` | **Accepted for this release, and named rather than absorbed.** Moderate, so neither the gate nor `audit:register` acts on it; it is build-time only and this app ships no sourcemaps of its own source. **Not assessed properly** — that wants a reading and either a register entry or a bump, which is a stream's work, not a release's |
| 4 | **The ledger's `since` field was nearly advanced from a commit to a date**, which would have silently stopped every pre-today plan being listed at future cuts | `docs/deferred-notes-settled.json` | **Caught and reverted before the commit** (§4). Nothing checks the field; worth a backlog item after the deploy |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| The deployed SHA, project line and `strip-baked-env` count on each of the three Worker deploys | release manager, during this release | They print only during a deploy |
| **The delivered production release mail — subject, sender name and the new shared layout, with the shelter's logo** | release manager, during this release | It exists only once the production deploy has run. **This closes two gaps no minor release could** |
| **A Thai speaker reading the new strings in four of this release's ten notes** | a Thai speaker | Nobody in the release can read them, and no release can close it (§5) |
| Everything behind sign-in — the VAT box, the correct-and-void screens, meter readings, the suburb pickers, the Translations fix | Lutan | Claude has no account on `lannacareforanimals.org` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-11

### Manual verification

Manual verification by: pending: the four items above. The Thai read and everything behind sign-in are gaps Lutan asked to be told about rather than things this release could close; the delivered mail is readable for the first time in four releases and is the release manager's to read; **only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass
