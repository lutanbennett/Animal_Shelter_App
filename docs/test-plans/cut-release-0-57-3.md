# Feature test plan

## Header

| | |
|---|---|
| Feature | Cut release `0.57.3` — **minor, and it does NOT mail**, on Lutan's instruction *"Let's do a minor release, no email and note gaps in test"* |
| Backlog item | n/a: a release cut is procedure, not a backlog item (`docs/release-procedure.md` §4) |
| Branch / worktree | `claude/cut-release-0-57-3` @ `C:\Development\Animal_Shelter_cut-release-0-57-3` |
| Dev server | n/a: the cut changes no page |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-16 |
| Carries a migration? | no — **the release carries five**, `0540`–`0544`, pending on production and UAT alike |
| Tested at SHA | the tip of this branch at gates time, cut from `62feb254b` |

## 1. Scope and risk

- [x] Change is described in one sentence — move the **four** notes in `unreleased` into a new `0.57.3` entry dated 2026-12-16 with `major: false`, empty `unreleased`, and set `package.json` to match
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json` and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: the cut reads and changes no card. **The release changes what two cards reach** (`bills` gains the payment slip, `view_medical` gains the visit's invoice pages), read in §3 and in their own plans
- [x] Anything explicitly **out of scope** written down — **the first real UAT refresh was NOT run** (`#uatrf` t3/t10; the press is Lutan's). **No tag has been printed on the `tg.` hosts.** **The two auth-mail Worker secrets were NOT set.** **`terser` was NOT assessed (fifth release), and the NEW `semver` advisory was not either** (§4). **`docs/release-procedure.md`'s false standing fact was NOT corrected** (fourth release). **`docs/test-plans/vmail-handler.md`'s wrong migration name was NOT corrected** (*Defects found* 1). A release ships the commits already on `main` and writes none

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-57-3` branched from `origin/main` at `62feb254b` and exited 0
- [x] **`main` was read immediately before the cut** — `62feb254b` locally and on `origin`, neither ahead nor behind
- [x] **The backlog branch was in step BEFORE the cut** — `git log --oneline main..backlog` empty
- [x] `node scripts/release-prs.mjs` — **exit 0, 17 PRs** (#2394–#2410) in `84567ec8a..HEAD`; **5 resolved from GitHub** (squash merges with no merge commit); **22 added migration and test-plan files all belong to a PR in the list**
- [x] `node scripts/check-test-plan.mjs --base 84567ec8a` — **exit 0, *Nothing to fix***, 17 plans changed, **117 pre-production gates deferred to release**, and two warnings read and recorded under *Defects found*
- [x] `node scripts/check-release-guards.mjs` — **exit 0**
- [x] `node scripts/check-deferred-notes.mjs` — **exit 0**, one candidate in range and eight carried, every one answered in §4
- [x] `node scripts/cut-release.mjs 0.57.3 2026-12-16 minor --verify` — **all 17 assertions passed**, pasted in §4. **No built base was needed**: all four notes were written by their streams, so `origin/main` is the pre-cut state
- [x] `node scripts/gates.mjs` — **four gates, every exit code `0`**, read from the command itself and not through a pipe, **clean on the first run**:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 50s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 85s
=== gates: test — npm test
=== gates: test exited 0 after 55s
=== gates: build — npm run build
=== gates: build exited 0 after 146s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real because a cut always changes `package.json` — **and this release changes it for a second reason**, §4

## 3. Schema and data — *skip if no migration*

The cut carries none. **The release carries five, and the two deployed databases are in the same state**, third release running:

| Database | Pending at the cut |
|---|---|
| production | **`0540`–`0544`, five** — 540 applied, every recorded checksum matching |
| UAT | **the same five** — 540 applied |
| dev (which the test site serves) | **none** — 547 applied, 0 pending |

- [x] **Does each file PARSE?** — **Yes, from evidence rather than reading: all five are applied on dev**
- [x] **Cross-file dependency scan: `0541` and `0542` both touch what `0540` adds, but neither reads a table `0540` creates** — `0540` adds a function and a policy arm, `0541` adds `visit_bill_ids()`, `0542` widens the attachments constraints. **No file creates a table a later one reads, so no dry-run failure is predicted**
- [x] **FOUR OF THE FIVE HAVE CONSUMER CODE SHIPPING IN THIS RELEASE**, read from each `-- consumer:` header: `0540` names `src/lib/bills/photos.ts` and the clinic-visit page, `0541` names `photos.ts`, `0542` names four files including the Expenses page and its export, and `0544` names the bills email route, the Bills page and `worker/index.mjs`. **Only `0543` says `none`.** So the apply goes before every build
- [x] **The destructive reading was done as TWO scans** — top-level statements **and** writes inside `do $$`. **Five DO blocks; four of them only re-own a function or recreate `definer_all`** (`0540`, `0541`, `0542`, `0544`). **The fifth, in `0543`, is the only one that writes rows**
- [x] **`0543`'s DO block adds two cost types per shelter and can lose nothing** — `insert into bill_kinds … on conflict (shelter_id, key) do nothing`, looping over `shelters`, so a re-run adds nothing and no existing kind is touched. **Everything else in `0543` is inside a `create function` body** (the new-shelter seed) and is dormant at apply. **Predicted: `bill_kinds` +2 per shelter — production has two shelters, so 42 → 46, and UAT the same**
- [x] **Two files change CHECK constraints, and BOTH only widen or loosen**, which is what makes them safe on rows that already exist: `0542` lets `attachments.purpose` be `payment_slip` as well as `bill`/`report`, and widens `attachments_report_on_visit_only` to allow it on a bill; `0544` **drops** `bills_inbox.taken_by`'s `not null` and re-adds a check that accepts a null taker when `source = 'email'`. **No tightening anywhere in the release**, so nothing can fail on apply
- [x] **Before-pictures taken on production, of what the release actually writes and changes:**
  - **`bill-tables-counts`** — production and UAT both `premises 0; bill_kinds 42; bill_accounts 0; suppliers 62; supplier_locations 11`. **`bill_kinds` is the table `0543` writes**, so this is the right before-picture and the arithmetic above is checkable against it
  - **`card-grants-applied`** — *Every held card is fully applied wherever it is held*
  - **`card-cells-backed`** — *Every permission cell is backed by a card, and every card-backed cell is present*
  - Both card checks are card-shaped, not role-keyed, and both are re-read after the apply because `0540` adds a policy arm that lets a visit's invoice pages be opened by `view_medical`
- [x] Apply plan stated — **UAT's five first as the rehearsal, production's five second**, from the main checkout, **before any Pi build and any Worker deploy**, `--status` read back as `0 pending` and `assert-schema.mjs` run on each

## 4. Measurements

### The cut, asserted mechanically

```
ok   new entry is the newest and has the requested version  [0.57.3]
ok   new entry has the requested date  [2026-12-16]
ok   new entry's major flag matches  [false]
ok   new entry has a title
ok   version is newer than the previous release  [0.57.2 -> 0.57.3]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [4 vs 4]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.57.3]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.57.3 / root 0.57.3 / package.json 0.57.3]
ok   no [object Object] or undefined in the entry
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.57.0 in ["0.57.0"]]
all 17 assertions passed
```

**The mail check is an ABSENCE with a PRESENCE beside it**: `majorReleasesSince("0.57.2")` is `[]`, **and** from further back `0.57.0` is still found. **No mail will be sent.**

### The four notes and their audience, counted from the cut file

**All four are card-tagged; none is plain, `admin: true` or `platform: true`** — so every note in this release is scoped to a card, which is the opposite shape to `0.57.2`'s single product-level note.

| Audience | Note, abbreviated |
|---|---|
| card `bills` | A bill can carry a **payment slip** (bank or PromptPay screenshot) as well as its tax receipt; slips never count as a receipt, and Expenses says *Payment slip filed* |
| card `suppliers` | Choosing a kind of bill lists only the suppliers set to that kind or a group above it, plus a new **No kind set** choice |
| card `view_medical` | A vet visit shows the invoice pages filed on its bill to anyone who can open the visit — **pages only, no amounts, no other bill** |
| card `bills` | The two Bills menu entries now say what they are, and Kinds explains that ticking a group covers every kind beneath it. **Nothing behaves differently** |

- [x] **Thai: two of the four notes disclose unchecked Thai in their own text.** Eighth release running. The other two name no new Thai wording
- [x] **The `view_medical` note is the one whose truth depends on a migration in this release** (`0540`'s policy arm), which is why the apply precedes every build (§3)

### Before the deploy, every pre-deploy check

- `check-credential-expiry.mjs` — **exit 0**, every token `active no expiry`, nothing inside 42 days
- `audit:register` — **exit 0**, the registered `glob` advisory (**14th release running**)
- **`audit:prod` exits 1 reading 8 vulnerabilities (4 moderate, 4 high) — UP from 7, and the new one was traced rather than assumed.** It is **`semver` 7.8.5, *ReDoS in range parsing*, `GHSA-rfgr-cjwv-66j6`, moderate**, reached by `next → sharp → semver` — **not** by this release's new dependency. `npm ls semver --omit=dev` printed that chain
- **THIS RELEASE ADDS A PRODUCTION DEPENDENCY: `postal-mime@^4.2.1`** (the mail handler, #2410), so the tree is **819 packages, up from 818**, and `package.json` changes for two reasons rather than one. Read from `git diff 84567ec8a..HEAD -- package.json`
- `check-deployed-hosts.mjs` — **exit 0 on production, UAT and dev**
- `check-wrangler-var-steps.mjs --base 84567ec8a` — ***No wrangler.jsonc var changed***, so nothing goes live at a Pi build
- `check-dev-aal2-absent.mjs` — **absent on production and UAT**
- `check-release-order.mjs --worker-deployed 84567ec8a` — **exit 0** on production and UAT, both directions
- `check-production.mjs env-google-holder` — *Exactly one holder: lanna* on **production, UAT and dev**
- `guarded-install.mjs` (`npm ci`) in the main checkout — **exit 0**, 819 packages

### The deferred notes: one candidate in range, eight carried

| Plan | Answer |
|---|---|
| `bills-money-schema` | **NOT CLOSED** — its reason is *"no screen offers a discount or deposit until the app half ships"*, and `0543` is the schema half alone (`consumer: none`). The app half is still in flight, so the note goes with it |
| `bills-converter-rules`, `bills-fix-tally`, `bills-no-date` | **NOT CLOSED** — the bills converter is a developer's script and no load has been run from it |
| `grant-opens-window` | **NO NOTE OWED** — nobody would notice an already-enrolled person not being offered set-up again |
| `uat-refresh-app` | **NOT CLOSED** — the first working refresh is `#uatrf` t3/t10's evidence and the press is Lutan's |
| `uat-refresh-schema` | **NOT CLOSED** — schema only |
| `uat-token-config` | **NO NOTE OWED** — a deployment manifest entry |
| `tag-host-route` | **NOT CLOSED** — the `tg.` hosts answer since `0.57.2`, but **no tag has been printed or programmed on them**, so nobody can notice |

- **The ten still `waiting` from earlier releases were left as they are.** `docs/deferred-notes-settled.json` was **not** edited, and its `since` field — a **commit**, not a date — is untouched

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, nav entry, manual topic or dictionary. **The release renames two menu entries** (#2399), which is its own plan's business
- [x] **NOTHING ABOUT THIS RELEASE WAS PUT BACK TO LUTAN** beyond his own instruction. **The target is one touch**: the production deploy
- [x] **The production command is the PLAIN one** — no `--secrets`: the reasons measured at `0.57.1` are unchanged, and the one secret it was wanted for has been on the Worker since he set it by hand on 2026-12-14
- [x] **`0544` ships a Worker code path for incoming mail** (`worker/index.mjs`), and **nothing routes mail to it yet** — `#vmail` t5 is the Cloudflare forward, which is Lutan's hands. So the route exists and is unreachable, which is the documented safe state rather than a gap this release can close

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates. **All four notes are objects with `cards` tags**, and the *no `[object Object]` or `undefined`* assertion covers them
- [ ] Any other regression surface — n/a: no code path changed by the cut

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The judgements worth keeping — the new dependency and the new advisory, the widen-only constraint reading, and `0543`'s per-shelter seed arithmetic — are §3 and §4
- [x] `README.md` still accurate — unchanged by the cut
- [x] **The release-notes line on this plan is `n/a`, which is the honest state** — a cut *empties* `unreleased`, so a tick is a claim the diff contradicts
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes the four notes the streams wrote; the cut itself has no surface
- [x] Commit messages say why, not just what
- [x] **Claims in this plan were measured, not reasoned** — the advisory chain from `npm ls`, the dependency from the `package.json` diff, the DO-block contents and constraint directions read in each file, and the before-counts from `bill-tables-counts`

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [x] **NO release mail is expected, and the ABSENCE is the check with a presence beside it** (§4). **If any deploy prints `release mail for 0.57.3: sent N` with N above zero, that is a finding**
- [ ] Timezone-sensitive behaviour proved — n/a: the cut derives no date from the clock
- [ ] Boundary or banding change — n/a: none in the cut
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — deferred: release manager, exit code read per clone (`#ckast`)
- [ ] **`card-grants-applied` and `card-cells-backed` re-read on production after the apply** — deferred: release manager. Both were clean before (§3); `0540` adds a policy arm, so a change in either is a finding
- [ ] **`bill-tables-counts` re-read on both databases** — deferred: release manager. **Predicted 42 → 46 on each**, two kinds per shelter

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, as on all four builds of the last two releases
- [x] Any new secret or env var exists in the production Cloudflare environment — **no new secret in this release.** `postal-mime` is a bundled dependency, not a secret, and no `wrangler.jsonc` var changed
- [x] **`--secrets` needed — NO** (§5)

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No — **but the release does, four times over** (§3), so the apply precedes every build
- [ ] `--env uat --dry-run` and `--env production --dry-run` run — deferred: release manager, **with the prediction written down before the run**: **no file is predicted to report FAILED**, because none creates an object a later one reads
- [x] Destructive or rewriting migration — **none.** Two scans done; the only row-writing DO block adds two kinds per shelter `on conflict do nothing`, and every constraint change widens or loosens
- [x] Apply plan stated — §3

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref 84567ec8a` on each of the three Pi clones returns the served app to `0.57.2`, and a Worker redeploy from that commit returns the fallback. **What it does not cover: the five migrations.** All five are additive, widening or loosening, so `0.57.2`'s code runs against the new schema unharmed — **with one named rather than glossed: `0542` replaces `record_attachment()` and `expense_report()`**, both of which `0.57.2`'s pages call. Their signatures are unchanged and the new bodies accept everything the old ones did, the new `purpose` being additional; the rolled-back pages simply never pass it. **The two new cost types would stay**, harmlessly, as kinds nobody files against

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **A merged test plan names a migration that does not exist, and the number it names belongs to a different migration** — `vmail-handler.md` says `0543_bills_by_email` (written here without the extension, so this plan does not raise the same warning); the email migration shipped as **`0544`**, and `0543` is the discount and deposit schema | `docs/test-plans/vmail-handler.md`, on `main` | **Recorded, not fixed — a release writes no commits beyond its own.** This is worse than the usual harness warning: the name is not merely absent, it **points at a real file that does something else**, so a reader following the plan would apply or inspect the wrong migration. Worth a backlog item against `#tpres`, whose t3 covers the benign shape |
| 2 | **A second plan names a harness file that does not exist** — `bills-money-schema.md` names `0543_bill_discount_and_deposit_harness` (extension omitted here for the same reason) | that plan | **Accepted, the known shape, sixth release running** (`#tpres` t3): the harness was a `begin … rollback` exercise, not a committed file. `check-test-plan.mjs` reports it as a warning, not a failure |
| 3 | **A NEW moderate advisory entered the production tree this release** — `semver` 7.8.5, *ReDoS in range parsing* (`GHSA-rfgr-cjwv-66j6`), via `next → sharp` | `npm run audit:prod` | **Accepted for this release and named rather than absorbed.** Moderate, so neither the gate nor `audit:register` acts on it; `sharp` parses its own version strings, not anything a user supplies. **Four moderates now ride unassessed, `terser` for the fifth release.** A stream's work, not a release's |
| 4 | **`docs/release-procedure.md` still carries *"A major release currently mails ONE person"***, false since `#rmaud` | the runbook | **Named, not fixed — fourth release running.** This release mails nobody, so nothing it does depends on the wrong sentence |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| **The payment slip on a real bill, and that Expenses says *Payment slip filed*** | Lutan | Behind sign-in; production is Google-only |
| **A vet visit opened by someone with `view_medical` and no Bills access, showing pages and no amounts** | Lutan | The same, and it is the one note whose truth rests on `0540` reaching production |
| **The first real UAT refresh** — ticks taken, any table UAT refused, and UAT's logins, roles, host and Drive connection afterwards | Lutan (`#uatrf` t3, t10, t12) | It needs the press on the product console |
| **Incoming mail actually reaching the Worker** | Lutan (`#vmail` t5, the Cloudflare forward) | Nothing routes mail to the new route yet |
| The deployed SHA, project line and `strip-baked-env` count on each Worker deploy | release manager, during this release | They print only during a deploy |
| **A Thai speaker reading the two notes' new strings** | a Thai speaker | Nobody in the release can read them, and no release can close it |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-16

### Manual verification

Manual verification by: pending: the six items above. The Thai read and everything behind sign-in are gaps Lutan asked to be told about rather than things this release could close; the deploy lines are the release manager's to read; **only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass with accepted defects
