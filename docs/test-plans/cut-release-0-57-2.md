# Feature test plan

## Header

| | |
|---|---|
| Feature | Cut release `0.57.2` — **minor, and it does NOT mail**, on Lutan's instruction *"Do a minor release, no email take not of gaps in test"* |
| Backlog item | n/a: a release cut is procedure, not a backlog item (`docs/release-procedure.md` §4) |
| Branch / worktree | `claude/cut-release-0-57-2` @ `C:\Development\Animal_Shelter_cut-release-0-57-2` — **a fresh worktree; the first attempt's was removed, see §1** |
| Dev server | n/a: the cut changes no page |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-14 |
| Carries a migration? | **no, and neither does the release** — production, UAT and dev all read 540 applied, 0 pending |
| Tested at SHA | the tip of this branch at gates time, cut from `e8a593f5e` |

## 1. Scope and risk

- [x] Change is described in one sentence — publish **one owed note** as a new `0.57.2` entry dated 2026-12-14 with `major: false`, empty `unreleased`, and set `package.json` to match
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json` and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [x] **THIS IS A RE-CUT FROM SCRATCH, AT LUTAN'S INSTRUCTION — *"Recut from scratch, I want this all clean"***. A first attempt (PR #2392) was cut, gated and opened, then **closed unmerged**, its branch and worktree removed, and **nothing from it carried over**: a new worktree with its own `npm ci`, the whole pre-flight re-run, the cut taken again, and the gates and all 17 assertions re-run from the start. **The release's content is the same because `origin/main` had not moved** — `e8a593f5e` both times — which §4 states as a measurement rather than leaving it to be assumed
- [ ] Cards affected identified — n/a: the cut reads and changes no card, and neither does anything in the release
- [x] **`unreleased` WAS EMPTY AND THE CUT ADDS ITS OWN NOTE.** §4 says why the note is owed here rather than deferred again
- [x] Anything explicitly **out of scope** written down — **the first real UAT refresh was NOT run** (`#uatrf` t3/t10; the press is t12 and is Lutan's). **No tag has been printed or programmed on the `tg.` hosts** #2391 routes, so that note stays withheld. **The two auth-mail Worker secrets were NOT set** and are deliberately not pushed. **`terser` was NOT assessed** (fourth release). **`docs/release-procedure.md`'s false standing fact was NOT corrected** (third release). A release ships the commits already on `main` and writes none

## 2. Automated gates

- [x] The first attempt's worktree was removed with `node scripts/worktree.mjs done cut-release-0-57-2 --force` and **the `--force` is disclosed rather than glossed**: the branch carried the discarded cut commit, which `done` refuses without it. The PR was closed first, with a comment saying why. **Nothing of that attempt remains locally or on `origin`**
- [x] `node scripts/worktree.mjs new cut-release-0-57-2` branched again from `origin/main` at `e8a593f5e` and exited 0, with its own `npm ci`
- [x] **`main` was read immediately before the cut** — `e8a593f5e` locally and on `origin`, neither ahead nor behind
- [x] **The backlog branch was in step BEFORE the cut, and this was the reason for the re-cut, so it was measured both ways** — `git rev-list --count origin/main..origin/backlog` is **0**, the reverse is 6
- [x] `node scripts/release-prs.mjs` — **exit 0, 4 PRs** (#2388, #2389, #2390, #2391) in `7de6401cc..HEAD`. **4 added test-plan files all belong to a PR in the list.** #2391 resolved from GitHub (squash, no merge commit); **two of the four are this release manager's own `0.57.1` paperwork**
- [x] `node scripts/check-test-plan.mjs --base 7de6401cc` — **exit 0, *Nothing to fix***, five items awaiting a person, and it **prompted for exactly the note this cut publishes**
- [x] `node scripts/check-release-guards.mjs` — **exit 0**
- [x] `node scripts/check-deferred-notes.mjs` — **exit 0**, one candidate in range and seven carried, every one answered in §4
- [x] `node scripts/cut-release.mjs 0.57.2 2026-12-14 minor --verify --base <built base>` — **all 17 assertions passed.** **A built base was REQUIRED**, because the cut adds a note: `origin/main`'s `releases.ts` plus exactly that one note, which is the only base against which *carried character-identical* and *nothing invented* both mean anything
- [x] `node scripts/gates.mjs` — **four gates, every exit code `0`**, read from the command itself and not through a pipe:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 54s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 96s
=== gates: test — npm test
=== gates: test exited 0 after 66s
=== gates: build — npm run build
=== gates: build exited 0 after 166s
gates: typecheck=0 lint=0 test=0 build=0
```

- [x] **Clean on the FIRST run this time, which is itself a reading.** In the discarded attempt the same suite went red once on `scripts/pi/ups-shutdown.e2e.test.mjs` (*a sagging battery on a real socket*, `'' !== 'ordered'`) while the machine was loaded, and clean on two re-runs. **It has now passed three consecutive full runs plus one run of that file alone (7 of 7)**, so the contention reading stands rather than a fault in the test. Kept in *Defects found* because a test that fails under load is indistinguishable from a real one
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

- [x] **Nothing to apply, on any database.** Production, UAT and dev all read **540 applied, 0 pending** against `origin/main`, every recorded checksum matching. **No apply step, no dry-run, no before-picture** — the first release in some time with no migration at all
- [x] **The release's changes are Worker-side**: the refresh cron call (#2390, `worker/index.mjs`) and the `tg.` host routes (#2391, `wrangler.jsonc` routes). Neither reads a column, so no ordering hazard exists in either direction, and `check-release-order.mjs` confirms it on both deployed environments
- [ ] Destructive or rewriting migration — n/a: there is none

## 4. Measurements

### The re-cut is the same release, and that is measured rather than assumed

- **`origin/main` was `e8a593f5e` for both attempts** — `git fetch` then `git log --oneline -1 origin/main`, before and after — so no commit entered or left the release between them.
- **The backlog item that prompted the re-cut was already inside both.** Its merge is `044077582`, carrying `519ea1c63` (**one file, `docs/backlog-tasks.json`, 22 lines**), and `git merge-base --is-ancestor 044077582 e8a593f5e` is **yes** — two merges below the tip, via #2390 and #2391. It was also an ancestor of the discarded cut's own HEAD, checked in that worktree before it was removed.
- **So the re-cut changes nothing about what ships**, and the honest statement is that it buys a clean history and a plan written from one run, not a different release.

### The cut, asserted mechanically

```
ok   new entry is the newest and has the requested version  [0.57.2]
ok   new entry has the requested date  [2026-12-14]
ok   new entry's major flag matches  [false]
ok   new entry has a title
ok   version is newer than the previous release  [0.57.1 -> 0.57.2]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [1 vs 1]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.57.2]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.57.2 / root 0.57.2 / package.json 0.57.2]
ok   no [object Object] or undefined in the entry
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.57.0 in ["0.57.0"]]
all 17 assertions passed
```

**The mail check is an ABSENCE with a PRESENCE beside it**: `majorReleasesSince("0.57.1")` is `[]`, **and** from further back `0.57.0` is still found, so an always-empty function would not satisfy it. **No mail will be sent.**

### WHY THIS CUT WRITES A NOTE, WHEN `unreleased` WAS EMPTY

**An empty `unreleased` is not proof that nothing user-visible shipped**, and here it would have been false. Three independent things said a note was owed and they agree:

1. **#2390's own plan** answers the release-notes line `n/a: Worker code not yet deployed, and only a product administrator's refresh is affected`. **This release is that deploy**, so the reason died with it — the shape `docs/decisions/2026-10-11-release-note-truth-rule.md` describes, where the note goes in the change that **closes** the step.
2. **`check-test-plan.mjs` prompted for it unasked**, naming `src/lib/i18n/dictionaries/en.ts`, `th.ts` and `worker/index.mjs` and asking whether a product administrator would notice.
3. **The wording on a product-administrator screen really did change** — read in the commit's diff, not inferred: the stuck-Waiting hint went from *"The UAT key is probably not set on production yet"* to *"Nothing has picked it up. Check that production's UAT refresh schedule is running…"*

**`uat-refresh-app`'s long-deferred note closes on the same reading, and one note covers both.** Its reason was *"until the UAT key is set and production is deployed (`#uatrf` t8)"*. **Lutan set the key by hand on 2026-12-14** — the Worker now lists **24 secrets** with `UAT_REFRESH_ACCESS_TOKEN` among them, where it read **23 without it** at the `0.57.1` deploy — and this release is the deploy. Both halves close here.

**The note deliberately describes what a product administrator can now DO, not that a refresh has succeeded**, because the first real run is `#uatrf` t3/t10's evidence and the press is t12, which is Lutan's:

> *"Refresh UAT on the product console now does what it says. Until now the schedule never called the step that copies the tables, so a refresh was started and then sat on Waiting with nothing happening. The note shown on a refresh that is still waiting has been rewritten to say what to check instead of naming one cause. The new Thai wording has not been read by a Thai speaker."* — `platform: true`

### The one note's audience, counted from the cut file

**One note: zero plain strings, zero card-tagged, none `admin: true`, one `platform: true`.** The smallest entry in many releases, and the first whose *entire* content is product-administrator-only — so **`/releases` shows a shelter user nothing new at all**, which is correct rather than a fault, and consistent with `#rmaud`'s own note that such a release mails no shelter.

- [x] **Thai: the one note discloses unchecked Thai in its own text.** Seventh release running. #2390's plan says the string was *"reworded in en and th, no new key"* and claims no Thai reader, so the note does not either

### Before the deploy, every pre-deploy check — all re-run for this cut

- `check-credential-expiry.mjs` — **exit 0**, every token `active no expiry`, nothing inside 42 days
- `audit:register` — **exit 0**, *1 high/critical advisory, all registered and still unreachable* (`glob`). **Thirteenth release running.** `audit:prod` exits 1 reading **7 vulnerabilities (3 moderate, 4 high)**, unchanged for three releases. **`terser` still unassessed, fourth**
- `check-deployed-hosts.mjs` — **exit 0 on production, UAT and dev**, every deployed address holding a `shelter_hosts` row and an `/auth/callback` entry
- `check-wrangler-var-steps.mjs --base 7de6401cc` — ***No wrangler.jsonc var changed***. #2391 changes **routes**, not vars, so nothing goes live at a Pi build and `#flrwh`'s shape cannot occur
- `check-dev-aal2-absent.mjs` — **absent on production and UAT**
- `check-release-order.mjs --worker-deployed 7de6401cc` — **exit 0** on production and UAT, both directions
- `check-production.mjs env-google-holder` — *Exactly one holder: lanna* on **production, UAT and dev**
- `guarded-install.mjs` (`npm ci`) in the main checkout — **exit 0**, 818 packages
- **`wrangler secret list --env production` — 24 secrets**, `UAT_REFRESH_ACCESS_TOKEN` now among them, **the auth-mail pair still absent**

### The deferred notes: one candidate in range, seven carried

| Plan | Answer |
|---|---|
| `uat-refresh-cron-wire` | **CLOSED BY THIS RELEASE** — its reason was *"Worker code not yet deployed"*, and this is the deploy. Its note is published in this cut |
| `uat-refresh-app` | **CLOSED BY THIS RELEASE, same note** — *"until the UAT key is set and production is deployed"*; the key was set by hand today and this is the deploy |
| `tag-host-route` | **NOT CLOSED, and its `n/a` is honest** — no tag has been printed or programmed on the `tg.` hosts, so nobody can notice them starting to answer. The note belongs to whatever first prints or programs a tag |
| `bills-converter-rules`, `bills-fix-tally`, `bills-no-date` | **NOT CLOSED** — the bills converter is a developer's script and no load has been run from it |
| `grant-opens-window` | **NO NOTE OWED** — nobody would notice an already-enrolled person not being offered set-up again |
| `uat-refresh-schema` | **NOT CLOSED** — schema only; the progress rows are read by nothing beyond the screen the one note covers |
| `uat-token-config` | **NO NOTE OWED** — a deployment manifest entry |

- **The ten still `waiting` from earlier releases were left as they are**, and none is this release's to close
- **`docs/deferred-notes-settled.json` was NOT edited** this time; the six answered at `0.57.1` stay answered, and its `since` field — a **commit**, not a date — is untouched

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, nav entry, manual topic or dictionary
- [x] **NOTHING ABOUT THIS RELEASE WAS PUT BACK TO LUTAN**, beyond his own two instructions: minor with no email, and the re-cut. **The target is one touch**: the production deploy
- [x] **The production command is the PLAIN one** — no `--secrets`, for the reasons measured at `0.57.1` and unchanged: it exits 2 without `--allow-dev-fallthrough`, and it would push the two auth-mail secrets production deliberately lacks. **The one secret `--secrets` was wanted for is already on the Worker**, set by hand
- [x] **Expect the Release tile on `/admin/status` to be AMBER before this deploy and green after it** — the hand-set secret made an untagged Worker version (`c98f4b4a`, source *Secret Change*); this deploy carries a tag again
- [x] **#2391's routes are the one thing in this release a deploy itself must create** — DNS and certificates for `tg.` on three environments. **Test is where that shows first**, which is why test is deployed first

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates
- [x] **The `platform: true` shape is exercised by the `test` gate** (`release-mail-routing.test.mjs`) and by `/releases` rendering, and it is the whole of this entry — so a release whose notes are **all** product-level is now a real case rather than a hypothetical one
- [ ] Any other regression surface — n/a: no code path changed by the cut

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The judgements worth keeping — why an empty `unreleased` still owed a note, why one note closes two plans, and that the re-cut changed nothing that ships — are §4
- [x] `README.md` still accurate — unchanged by the cut
- [x] **The release-notes line on this plan is `n/a`, which is the honest state** — a cut *empties* `unreleased`, so a tick is a claim the diff contradicts, even on a cut that wrote the note itself
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes the note described in §4; the cut itself has no surface, and **a shelter user would notice nothing in this release at all**
- [x] Commit messages say why, not just what
- [x] **Claims in this plan were measured, not reasoned** — the secret count from `wrangler secret list`, the hint wording from the commit's diff, the backlog item's position from `merge-base --is-ancestor` in both worktrees, the note's necessity from three independent sources, and the flaky test from four runs rather than one

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [x] **NO release mail is expected, and the ABSENCE is the check with a presence beside it** (§4). **If any deploy prints `release mail for 0.57.2: sent N` with N above zero, that is a finding**
- [ ] Timezone-sensitive behaviour proved — n/a: the cut derives no date from the clock; the entry's date is an argument asserted by `--verify`
- [ ] Boundary or banding change — n/a: none in the cut
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — deferred: release manager, exit code read per clone (`#ckast`)
- [ ] **That the `tg.` routes deploy cleanly on all three environments** — deferred: release manager, **and test is where it will show first**

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, as on all four builds last release
- [x] Any new secret or env var exists in the production Cloudflare environment — **yes, and it is already there**: `UAT_REFRESH_ACCESS_TOKEN`, set by hand today, read back as one of 24. Nothing in this release adds another
- [x] **`--secrets` needed — NO**, decided by reading `wrangler secret list --env production` and `--plan --secrets` rather than from an item (§5)

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No — **and neither does the release.** There is no migration anywhere in it, on any database
- [ ] `--dry-run` run — n/a: nothing pending to dry-run on production, UAT or dev
- [x] Destructive or rewriting migration — n/a: none
- [x] Apply plan stated — n/a: nothing to apply, which §3 states rather than leaves implied

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref 7de6401cc` on each of the three Pi clones returns the served app to `0.57.1`, and a Worker redeploy from that commit returns the fallback **and takes the refresh cron fix and the `tg.` routes back out with it**, which are the two behaviours this release changes. **There is nothing else to undo: no migration, no mail, no secret.** A rollback would also restore the old stuck-Waiting hint, which is wording only

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **An end-to-end test failed once under load and is indistinguishable from a real fault while it does** — `scripts/pi/ups-shutdown.e2e.test.mjs`, *a sagging battery on a real socket orders the shutdown command*, `'' !== 'ordered'`, in the discarded first attempt | the gates, not the release | **Chased rather than retried quietly.** It passes **7 of 7 run alone** and has now passed **three consecutive full suites**; it drives a real local socket with millisecond polling and the machine was building at the time. **No release decision rests on the failing run.** Worth a backlog item: the cost paid here was a full re-read of a suite that was not broken |
| 2 | **The `terser` moderate advisory is still unassessed** — through `@node-minify/terser` | `npm run audit:prod` | **Accepted, named rather than absorbed. Fourth release carrying it.** Build-time only; this app ships no sourcemaps of its own source. A stream's work, not a release's |
| 3 | **`docs/release-procedure.md` still carries *"A major release currently mails ONE person"***, false since `#rmaud` | the runbook | **Named, not fixed — third release running.** This release mails nobody, so nothing it does depends on the wrong sentence. Correcting a standing fact is a commit of its own |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| **The first real UAT refresh — ticks taken, any table UAT refused, and that UAT's logins, roles, host and Drive connection survive it** | Lutan (`#uatrf` t3, t10, t12) | It needs the press on the product console after this deploy; nothing ran while the schedule was not calling the copy step |
| The deployed SHA, project line and `strip-baked-env` count on each Worker deploy | release manager, during this release | They print only during a deploy |
| **That the `tg.` routes added by #2391 deploy cleanly, and whether `tg.cooperjaidee.org` then resolves** | release manager, during this release | A route is only exercised by a real `wrangler deploy` |
| **A Thai speaker reading the reworded hint** | a Thai speaker | Nobody in the release can read it, and no release can close it |
| Everything behind sign-in | Lutan | Production sign-in is Google-only |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-14

### Manual verification

Manual verification by: pending: the five items above. The first real refresh is `#uatrf`'s and needs his press; the deploy lines and the `tg.` routes are the release manager's to read; **only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass with accepted defects
