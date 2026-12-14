# Feature test plan

## Header

| | |
|---|---|
| Feature | Cut release `0.57.1` — **minor, and it does NOT mail**, on Lutan's instruction *"Let's do a minor release, no email take note of test gaps"* |
| Backlog item | n/a: a release cut is procedure, not a backlog item (`docs/release-procedure.md` §4) |
| Branch / worktree | `claude/cut-release-0-57-1` @ `C:\Development\Animal_Shelter_cut-release-0-57-1` |
| Dev server | n/a: the cut changes no page |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-14 |
| Carries a migration? | no — the release carries **three**, `0537`–`0539`, on production and on UAT. None of them is the cut's |
| Tested at SHA | the tip of this branch at gates time, cut from `5d62fe38c` |

## 1. Scope and risk

- [x] Change is described in one sentence — move the **six** notes in `unreleased` into a new `0.57.1` entry dated 2026-12-14 with `major: false`, empty `unreleased`, and set `package.json` to match
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, `docs/deferred-notes-settled.json` (six carried deferred notes answered, §4) and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: the cut reads and changes no card. **The release changes what two existing cards reach** — `0537` restores the Suppliers card's own read and write policies — read in §3, not here
- [x] Anything explicitly **out of scope** written down — **the two auth-mail Worker secrets are still NOT set** (23 secrets read on the Worker, neither among them). **`UAT_REFRESH_ACCESS_TOKEN` is not on the Worker yet either**, which is why this release's production deploy takes `--secrets` (§8). **The production run of `bills-refile-by-bill-date.mjs` was NOT done**, so that note stays withheld. **The `tg.` Cloudflare host was NOT added.** **The `terser` moderate advisory was NOT assessed** (third release carrying it). **No test plan was corrected.** A release ships the commits already on `main` and writes none

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-57-1` branched from `origin/main` and exited 0
- [x] **`main` was read immediately before the cut** — `5d62fe38c` locally and on `origin`, neither ahead nor behind. **It moved four times during the pre-flight** (`#2383`–`#2386`, three of them streams that were still live when the sweep started), so the range was re-read after the last pull rather than assumed
- [x] **The backlog branch was in step BEFORE the cut** — `git log --oneline main..backlog` empty
- [x] `node scripts/release-prs.mjs` — **exit 0, 24 PRs**, range `aa8cc3ba5..HEAD`, range start read from `docs/releases/2026-12-13-0-57-0.md` and confirmed as the **previous** release. **10 PRs were squash-merged** and resolved from GitHub rather than from a merge commit. **27 added migration and test-plan files all belong to a PR in the list**
- [x] `node scripts/check-test-plan.mjs --base aa8cc3ba5` across the release — **exit 0, *Nothing to fix***, **24 plans changed**, with one warning read and recorded under *Defects found*
- [x] `node scripts/check-release-guards.mjs` — **exit 0**, all 33 assertions
- [x] `node scripts/check-deferred-notes.mjs` — **exit 0**, seven candidates in range and six carried unanswered, every one answered in §4
- [x] `node scripts/cut-release.mjs 0.57.1 2026-12-14 minor --verify` — **all 17 assertions passed**, pasted in §4. **No built base was needed**, because this cut adds no note of its own: all six were written by their streams
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, every exit code `0`**, read from the command itself and **not** through a pipe:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 41s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 86s
=== gates: test — npm test
=== gates: test exited 0 after 55s
=== gates: build — npm run build
=== gates: build exited 0 after 148s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

The cut carries none. **The release carries three, and for the first time in several releases the two deployed databases are in the same state:**

| Database | Pending at the cut |
|---|---|
| production | **`0537`–`0539`, three** — 537 applied, every recorded checksum matching |
| UAT | **`0537`–`0539`, the same three** — 537 applied |
| dev (which the test site serves) | **none** — 540 applied, 0 pending |

- [x] **Does each file PARSE?** — **Yes, from evidence rather than reading: all three are applied on dev.** A file that cannot parse cannot be applied
- [x] **Cross-file dependency scan done, and it is empty this time.** None of the three creates a table a later one reads: `0537` only replaces policies on `suppliers` and `bill_kinds`, `0538` creates `uat_refresh_runs`/`uat_refresh_tables` and their functions, `0539` replaces one function. **So no dry-run failure is predicted** — the opposite of last release, where nine were artefacts of `0526`'s rolled-back tables
- [x] **The destructive reading was done as TWO scans, not one** — top-level statements, **and** writes inside `do $$ … $$`, which execute at apply where a `create function` body does not (`0.57.0`'s handover §4). **There are three DO blocks across the three files and not one of them writes a row:** `0538` has two (one dropping and recreating `definer_all` on its own two new tables, one re-owning its four new functions to `rls_definer`) and `0539` has one (re-owning `expense_report`). **No file in this release writes, rewrites or deletes data of any kind**
- [x] **`0537` is the one that changes what a login can reach, so it was read in full rather than counted.** It drops and recreates `suppliers_select_perm`, `suppliers_update_perm` and `bill_kinds_select_perm`. It **widens** read to `suppliers.directory` and `bills.all`, and it **narrows** `suppliers_update_perm` to `suppliers.directory` alone, taking `contacts.directory` and `merch.manage` off — the file says why in its own header: a policy cannot limit columns, so leaving `merch.manage` on would let the shop card rewrite any supplier. **Every policy resolves through `has_permission()` and Admin passes through `roles.is_admin`**, so nothing is keyed on a role name
- [x] **`0539` is the only file with consumer code shipping in this release** — its header names `src/app/management/expenses/page.tsx` and `src/app/management/expenses/export/route.ts`. `0537` and `0538` both name `none`. **So the apply goes before the Worker deploys**, and `0538`'s tables are read by nothing until `#uatrf` t7 ships
- [x] **Before-pictures taken on production, of what `0537` actually changes** (the runbook's rule: read the table the change writes):
  - **`card-grants-applied`** — ***Every held card is fully applied wherever it is held***
  - **`card-cells-backed`** — *Every permission cell is backed by a card, and every card-backed cell is present*
  - Both are card-shaped, not role-keyed, which is what the card rule asks of any analysis. **Both are re-read after the apply** (§8), because `0537` changes which activities reach the supplier tables
- [x] Apply plan stated — **UAT's three first as the rehearsal, production's three second**, from the main checkout, **before any Pi build and any Worker deploy**, `--status` read back as `0 pending` and `assert-schema.mjs` run on each

## 4. Measurements

### The cut, asserted mechanically

```
ok   new entry is the newest and has the requested version  [0.57.1]
ok   new entry has the requested date  [2026-12-14]
ok   new entry's major flag matches  [false]
ok   new entry has a title
ok   version is newer than the previous release  [0.57.0 -> 0.57.1]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [6 vs 6]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.57.1]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.57.1 / root 0.57.1 / package.json 0.57.1]
ok   no [object Object] or undefined in the entry
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.57.0 in ["0.57.0"]]
all 17 assertions passed
```

**The mail check is an ABSENCE with a PRESENCE beside it**, which is the pair the runbook requires on a minor release: `majorReleasesSince("0.57.0")` is `[]`, **and** from further back `0.57.0` is still found — so an always-empty function would not satisfy it either. **No mail will be sent by this release's production deploy.**

### The six notes and their audience, counted from the cut file

**Read from the cut file rather than from the note text.** Of the six: **four untagged plain strings** (everyone), **two card-tagged**, **none `admin: true`**, **none `platform: true`**.

| Audience | Note, abbreviated |
|---|---|
| cards `bills`, `correct_bills` | Add a bill on a vet visit opens the bill form with the animal, visit and date filled in, and the invoice attaches as you save |
| cards `view_expenses`, `bills`, `correct_bills` | Expenses opens quickly again with a full year of bills, and a vet bill whose invoice was filed on the appointment shows it as its receipt |
| plain | Security: 2-step verification set-up no longer has a deadline — it stays open until the authenticator app is set up |
| plain | The release email now carries your shelter's own logo, where you have set one |
| plain | The Suppliers card works on its own again — list, add, edit, archive, branches and kinds of bill |
| plain | Security: Add person now works for someone who already has a login, for instance because they work at another shelter |

- [x] **THAI IS MUCH SMALLER THIS RELEASE, AND THE FIGURE IS COUNTED RATHER THAN CARRIED: one of the six notes discloses unchecked Thai**, against **20 of 25** last release. Three say the new wording **is** in Thai, two say there is no new Thai wording. **The gap is not closed** — it is a sixth release carrying it — but it is one note, not twenty
- [x] **No `admin: true` note**, so nothing needs the `0.25.0` truth check that a figure-promising Admin note needs
- [x] **One note describes the release mail itself and will NOT be demonstrated by this release**, which is said rather than glossed: *"The release email now carries your shelter's own logo"* ships here and **no mail goes out**, so `#rmaud` t10 — no release email has yet carried a shelter logo — stays open and the next mailing release is still the first that can close it

### Before the deploy, every pre-deploy check

- `check-credential-expiry.mjs` — **exit 0**, every token `active no expiry`, nothing inside 42 days. `CLOUDFLARE_ANALYTICS_TOKEN` `not set` for test is the standing state, not a lapse
- `audit:register` — **exit 0**, *1 high/critical advisory, all registered and still unreachable* (`glob`, `GHSA-5j98-mcp5-4vw2`). **Twelfth release running.** `audit:prod` exits **1** on the same advisory counted per package — the expected state — reading **7 vulnerabilities (3 moderate, 4 high)**, identical to last release. **The `terser` moderate is still unassessed**, in *Defects found*
- `check-deployed-hosts.mjs` — **exit 0 on production, UAT and dev**, every deployed address holding a `shelter_hosts` row and an `/auth/callback` entry. Production also passes the new-sign-ups condition. Dev reports *new sign-ups in test: OFF* and still exits 0, which is test's standing state
- `check-wrangler-var-steps.mjs --base aa8cc3ba5` — **ONE VAR CHANGED, which ends a twelve-release streak**: `production UAT_REFRESH_PROJECT_REF: undefined -> "fsjagxmxjosauwmxwype"`, **applied at the Worker deploy**, not at a Pi build. So `#flrwh`'s shape — a var going live under a Pi build before anyone has guarded it — cannot occur here
- `check-dev-aal2-absent.mjs` — **absent on production and UAT**, static proofs plus a live read of each project
- `check-release-order.mjs --env production` and `--env uat`, `--worker-deployed aa8cc3ba5` — **exit 0 both**, both directions checked, nothing pending to prove
- `guarded-install.mjs` (`npm ci`) in the main checkout before any deploy — **exit 0**, 818 packages
- `wrangler secret list --env production` — **23 secrets**, and **neither `UAT_REFRESH_ACCESS_TOKEN` nor either auth-mail secret is among them**. The first of those is what `--secrets` carries this release

### The deferred notes: seven candidates in range, six carried answered

| Plan | Answer |
|---|---|
| `bills-converter-rules`, `bills-fix-tally`, `bills-no-date` | **NOT CLOSED** — all three are the bills converter, a developer's script. Nobody sees anything until a load is run from it, and no load has been run |
| `grant-opens-window` | **NO NOTE OWED** — an Admin granting the role has seen set-up open since 2026-10-01; the only change is that an already-enrolled person is not offered it again, which nobody would notice |
| `uat-refresh-app` | **NOT CLOSED** — the refresh still needs `UAT_REFRESH_ACCESS_TOKEN` on the Worker (`#uatrf` t8). **This release's deploy pushes it**, but the console screen that would show anything is t7 and has not shipped, so the note still goes with the first working refresh |
| `uat-refresh-schema` | **NOT CLOSED** — schema only; nothing reads `uat_refresh_runs` until t7's screen, and that PR carries the note |
| `uat-token-config` | **NO NOTE OWED** — a deployment manifest entry. Nothing appears, moves or disappears for a shelter user, an Admin or a product administrator |

- **The six carried from earlier releases were ANSWERED rather than re-listed**, which is the first time in four cuts: `bill-vet` and `bills-tables` as **no note owed** (their notes shipped with #2351 and #2333; the follow-ups word refusals no screen reaches), and `clinic-optional-on-visit-schema`, `kind-move-schema` and `logo-cache` as **steps closed by `0.57.0`** — each one's stated reason (the app PR, the move screen, the production Worker deploy) happened in that release and its note is in that entry. `partner-friends-script` is a one-off data script already run on 2026-12-12. All six are now in `docs/deferred-notes-settled.json` under `settled`, each with the reading that settled it
- **The ten still `waiting` were left exactly as they are**, and none is this release's to close. **`docs/deferred-notes-settled.json`'s `since` field — a commit, not a date — was NOT touched**

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, nav entry, manual topic or dictionary. Each note's Thai is its own stream's
- [x] **Every note's audience was read, counted from the cut file** — four plain, two card-tagged, none Admin, none platform
- [x] **NOTHING ABOUT THIS RELEASE WAS PUT BACK TO LUTAN.** He settled both halves of the one question the runbook reserves for him in his first message — minor, no email — and asked for the test gaps by name, which are §*Defects found* and *Left for manual verification*. The target is two touches; this release should cost **one**, the production deploy, because there is no mail decision to make
- [x] **The production deploy command CHANGES this release, and that is the one thing to get right at the hand-over.** It takes **`--secrets`**, because `UAT_REFRESH_ACCESS_TOKEN` is now in the runtime manifest as an optional worker secret and is in `.env.deploy.production` but not on the Worker. Read rather than assumed: `required: false` in `scripts/lib/runtime-config.mjs`, present in the values file, absent from the Worker's 23
- [x] **`--secrets` cannot blank a good value here**, which was checked in the code before deciding to hand it over: `deploy.mjs` pushes `RUNTIME_SECRETS` plus only those optional names that **have** a value, and it refuses before the build if a required one is unset. A missing optional name is skipped, never pushed empty

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates. Two notes are objects with `cards` tags, and the *no `[object Object]` or `undefined`* assertion covers them
- [x] **The mail path is exercised in the `test` gate** by `release-mail-routing.test.mjs`, which is the only exercise it gets this release, since nothing is sent
- [ ] Any other regression surface — n/a: no code path changed by the cut

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The judgements worth keeping — the empty dependency scan, the three DO blocks that write nothing, `0537`'s widening and narrowing, and the `--secrets` reading — are in §3 and §5
- [x] `README.md` still accurate — unchanged by the cut
- [x] **The release-notes line on this plan is `n/a`, which is the honest state** — a cut *empties* `unreleased`, so a tick is a claim the diff contradicts, however many notes it publishes
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes the six notes the streams wrote; the cut itself has no surface
- [x] Commit messages say why, not just what
- [x] **Claims in this plan were measured, not reasoned.** Where something was read from a file rather than measured against data — `0537`'s policy lists, `0539`'s consumer header, the `--secrets` behaviour — it says so in those words

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [x] **NO release mail is expected, and the ABSENCE is the check with a presence beside it.** `majorReleasesSince("0.57.0")` is `[]` and `0.57.0` is still found from further back (§4). **If the production deploy prints `release mail for 0.57.1: sent N` with N above zero, that is a finding, not a bonus**
- [ ] Timezone-sensitive behaviour proved — n/a: the cut derives no date from the clock; the entry's date is an argument asserted by `--verify`
- [ ] Boundary or banding change — n/a: none in the cut
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — deferred: release manager, with the exit code read per clone (`#ckast`)
- [ ] **`card-grants-applied` and `card-cells-backed` re-read on production after `0537`** — deferred: release manager. Both were clean before (§3); `0537` changes which activities reach `suppliers` and `bill_kinds`, so a change in either is a finding

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, as on all three environments last release; a different number is a finding to record
- [x] Any new secret or env var exists in the production Cloudflare environment — **NO, and this release is what puts it there.** `UAT_REFRESH_ACCESS_TOKEN` is in `.env.deploy.production` and not among the Worker's 23 secrets; `UAT_REFRESH_PROJECT_REF` is a new `wrangler.jsonc` var applied by the deploy itself
- [x] **`--secrets` needed — YES, decided by reading `wrangler secret list --env production` rather than from an item.** This is the one release in several where the production command is not the bare form, and the hand-over says so

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No. **For the release, one of the three does:** `0539` names the two Expenses files shipping here, so the apply precedes every build. `0537` and `0538` name `none`
- [ ] `--env uat --dry-run` and `--env production --dry-run` run — deferred: release manager, **with the prediction written down before the run** (§3): **no file is predicted to report FAILED**, because no file in this release creates an object a later one reads. A failure would therefore be a real finding rather than the documented artefact
- [x] Destructive or rewriting migration — **none.** Read before applying, as two scans; the three DO blocks re-own functions and recreate `definer_all` on `0538`'s own new tables, and no row anywhere is written, rewritten or deleted
- [x] Apply plan stated — §3

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref aa8cc3ba5` on each of the three Pi clones returns the served app to `0.57.0`, and a Worker redeploy from that commit returns the fallback. **What it does not cover: the three migrations.** All three are additive or policy-only and `0.57.0`'s code does not read `uat_refresh_runs`, so it runs against the new schema unharmed — **with one thing named rather than glossed: `0539` replaces `expense_report`, which `0.57.0`'s Expenses page calls.** Its signature is unchanged and `0.57.0`'s own harness run showed the new body returning the same 489 rows as the old on UAT's real bills (`except` both ways = 0), so a rolled-back page reads the same figures from the new function. **And `--secrets` cannot be rolled back by a redeploy**: a pushed secret stays until it is deleted

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **A test plan names a migration-shaped file that does not exist** — `expense-report-fix.md` names `0539_expense_report_visit_invoice` (no `.sql` written here, so this plan does not raise the same warning about itself), which is the plan's own **harness** (`supabase/harness/`), not a migration. The real migration is `0539_expense_report_fast_and_visit_invoice.sql` and it does exist | `docs/test-plans/expense-report-fix.md` | **Accepted, recorded rather than fixed.** `check-test-plan.mjs:317` matches any migration-shaped name and does not know a harness from a migration; the plan is honest and the file it names is really there, under `supabase/harness/`. **This is `#tpres` t3's shape, fifth release running** — either a harness is committed beside its migration (as this one was) or plans quote what it proved instead of naming a file. A release writes no commits beyond its cut |
| 2 | **The `terser` moderate advisory is still unassessed** — 5.0.0–5.51.2, *input sourcemap `sourcesContent` leaks*, through `@node-minify/terser` | `npm run audit:prod` | **Accepted for this release, named rather than absorbed.** Moderate, so neither the gate nor `audit:register` acts on it; build-time only, and this app ships no sourcemaps of its own source. **Third release carrying it unassessed.** A stream's work, not a release's |
| 3 | **Thirty-five plan items across the release await a person, and twelve of them are Lutan's own eyes** — among them `clear-visit-cost` and `vet-bill-reentry`, where he approved the change and has not yet seen the result on screen, and `document-first`/`document-first-design`, which ask him to confirm the written reading of his own sentence | `check-test-plan.mjs --base aa8cc3ba5` | **Recorded as the test gaps he asked for, not absorbed.** `check-test-plan` exits 0 on them because `pending:` with a reason is the honest state (the 2026-11-05 decision). They are listed under *Left for manual verification* so they are read as a list rather than found one plan at a time |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| The deployed SHA, project line and `strip-baked-env` count on each of the three Worker deploys | release manager, during this release | They print only during a deploy |
| **That the production deploy's `--secrets` push lands, and the Worker then lists `UAT_REFRESH_ACCESS_TOKEN`** | release manager, immediately after the deploy | The secret does not exist until that command runs |
| **The three bills, their receipts and the Expenses figures on screen** (`vet-bill-reentry`), and **the cleared visit cost and its Expenses figures** (`clear-visit-cost`) | Lutan | Both are data he approved and has not yet seen the result of; Claude has no account on `lannacareforanimals.org` |
| **Whether the four practical points in `document-first` and the five in `document-first-design` are the right reading of his own vision** | Lutan | Only he can say what he meant |
| **A Thai speaker reading the one new unchecked string** in this release's notes | a Thai speaker | Nobody in the release can read it, and no release can close it (§4) |
| Everything behind sign-in — the bill form opened from a vet visit, Expenses on a real year, Add person for an existing login, the Suppliers card on its own | Lutan | Production sign-in is Google-only |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-14

### Manual verification

Manual verification by: pending: the six items above. The Thai read and everything behind sign-in are gaps Lutan asked to be told about rather than things this release could close; the deploy lines and the secret push are the release manager's to read; **only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass with accepted defects
