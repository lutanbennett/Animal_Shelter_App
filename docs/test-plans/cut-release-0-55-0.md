# Feature test plan

## Header

| | |
|---|---|
| Feature | Cut release `0.55.0` — **MAJOR, and it DOES mail**, on Lutan's instruction *"Let's do a major release, email to be sent, note gaps in test"* |
| Backlog item | n/a: a release cut is procedure, not a backlog item (`docs/release-procedure.md` §4) |
| Branch / worktree | `claude/cut-release-0-55-0` @ `C:\Development\Animal_Shelter_cut-release-0-55-0` |
| Dev server | n/a: the cut changes no page |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-08 |
| Carries a migration? | no — the release carries **six**, `0498`–`0503`, none of them the cut's |
| Tested at SHA | the tip of this branch at gates time, cut from `6b1ce02b5` |

## 1. Scope and risk

- [x] Change is described in one sentence — move the **15** notes in `unreleased` into a new `0.55.0` entry dated 2026-12-08 with `major: true`, empty `unreleased`, set `package.json` to match
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, `docs/deferred-notes-settled.json`, and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed by the cut. **The release carries a new card** (`print_signage`, in `0501`) and that is its stream's, not the cut's
- [x] Anything explicitly **out of scope** written down — **no note was added at the cut**, so the default `origin/main` base is correct for `--verify` (**fifth release running with no built base**). **The production storage backfill was NOT run** and **`scripts/backfill-file-sizes.mjs` is still not run**, so `files-storage-allocation` and `storage-flag` stay `waiting`. **The two auth-mail Worker secrets were NOT set**: that is a fact measured, not a step taken (§4)

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-55-0` branched from `origin/main` at `6b1ce02b5` and exited 0
- [x] **`main` was read immediately before the cut and had not moved** — `6b1ce02b5` locally and on `origin`, neither ahead nor behind
- [x] **NO PULL REQUEST WAS OPEN AT CUT TIME.** `gh pr list --state open` returned nothing, so the `0.54.2` shape — a feature PR merging mid-release and changing the PR list under the cut — cannot occur from a queued PR. **Four worktrees are held by live sessions with unpushed or unmerged commits** (`deferred-note-reach`, `drive-ai-terms-guard`, `extract-accuracy-test`, `planner-handover`), so a new PR can still appear; the counts are re-measured if one does
- [x] `node scripts/release-prs.mjs` — **exit 0, 36 PRs, #2163–#2198**, range `e1ff53c03..HEAD`, range start read from `docs/releases/2026-12-07-0-54-2.md` and confirmed as the **previous** release. 38 added migration/test-plan files all accounted for. Two branches carry three and two PRs respectively (`adopter-files-display`, `planner-handover`), which the script names
- [x] `node scripts/check-test-plan.mjs --base e1ff53c03` across the release — **exit 0, *Nothing to fix***, 34 plans
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/cut-release.mjs 0.55.0 2026-12-08 major --verify` — **all 17 assertions passed**, pasted in §4
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, every exit code `0`**, read from the command itself and not through a pipe:

```
=== gates: build exited 0 after 151s

gates: typecheck=0 lint=0 test=0 build=0
```

  **Only the build's own timing line survives above, and that is my error, recorded rather than hidden:** the gates run was piped through `tail -25`, which discarded the `typecheck`, `lint` and `test` timing lines — the very trap `docs/release-procedure.md` names for `tail`. **All four exit codes are in the closing line, which is the reading the runbook asks for** (*read all four numbers*), so nothing is unverified; what was lost is three durations. The pipeline's own exit status was not trusted either, for the same reason.

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

The cut carries none. **The release carries six, `0498`–`0503`**, and every one of them has a `-- consumer:` header naming app files that ship in this same release, so **the apply precedes every Pi build and every Worker deploy**.

- [x] **Destructive reading done on all six, before applying.** Top-level data statements were separated from function and trigger bodies mechanically, not by eye. **Every top-level write in all six files is an `insert`. There is no top-level `update`, `delete` or `truncate` anywhere, so no existing row is rewritten or removed by any of them.**
- [x] **`0501` touches the permission catalogue and gives nothing to anybody.** It inserts one activity (`facility.signage_print`), three `card_grants` rows for the new `print_signage` card and one `card_features` row, all `on conflict … do update`, so it is re-runnable. **Nothing is given to any role and Admin gets nothing** — who holds the card is an assignment on Who does what, which is exactly what CLAUDE.md's card rule requires. Before-pictures of `role-cells` and `card-grants-applied` were taken on production and are in the release record
- [x] **`0502` DOES BACKFILL ROWS, and it is the one to read closely — it is still insert-only.** Line 205 gives every shelter a `<key>.<platform domain>` host row, `on conflict (host) do nothing`, and it **skips any host another shelter has ever held** and any that already exists. Nothing existing is altered. **The live consequence, which is not cosmetic:** on production those rows are marked `attach_to_worker` for every non-archived shelter, so **Lutan's Worker deploy will attach more hosts than last release's one**. That expectation is written down here so the deploy's own `attached hosts` line is read against it rather than being a surprise. Sign-in on the new addresses is already covered — production's allow-list holds `https://*.cooperjaidee.org/auth/callback`
- [x] **`0499`'s `delete from translations` is function-body logic, not a migration-time rewrite** — it is inside `queue_translations()`, which drops a stale translation when its source text changes. Read rather than taken from a grep's line number
- [x] **`0500` drops and recreates `shelter_calendar_status()`** (`drop function if exists` then `create or replace`), the ordinary re-runnable pattern, and adds a nullable column that is null for every connection made before it — the screen falls back to the id, which its own note tells users
- [x] Apply plan stated — `0498`–`0503`, **UAT first as the rehearsal, production second**, from the main checkout, **before any Pi build and any Worker deploy**, `--status` read back as `0 pending` and `assert-schema.mjs` run on each. Dev is already at 504/0

## 4. Measurements

### The cut, asserted mechanically

```
ok   new entry is the newest and has the requested version  [0.55.0]
ok   new entry has the requested date  [2026-12-08]
ok   new entry's major flag matches  [true]
ok   new entry has a title
ok   version is newer than the previous release  [0.54.2 -> 0.55.0]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [15 vs 15]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.55.0]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.55.0 / root 0.55.0 / package.json 0.55.0]
ok   no [object Object] or undefined in the entry
ok   mail PRESENCE: majorReleasesSince(previous) is exactly the new version  [["0.55.0"]]
ok   control: from further back, an older major release is still found  [0.54.0 in ["0.55.0","0.54.0"]]
all 17 assertions passed
```

**The mail assertion is a PRESENCE this time, and it has its control** — the `0.38.1` rule, applied the other way round. `majorReleasesSince("0.54.2")` is exactly `["0.55.0"]`, and from further back `0.54.0` is still found, so the function is answering rather than returning everything or nothing.

### What the email will actually carry, read from the code rather than assumed

`scripts/deploy.mjs` builds the mail from `majorReleasesSince(previous)` and hands that list to `buildReleaseMail`, which prints **every note of every release in the list, `admin: true` and card-tagged lines included** — the mail is not filtered by role the way `/releases` is. Since the live release is `0.54.2` and `majorReleasesSince("0.54.2")` is `["0.55.0"]`, **the mail carries this release's 15 notes and no others**, plus a link to `/releases`.

**So this release narrows the unread-notes gap by its own 15 and no more.** The 74 notes that have never been read on `/releases` are narrowed only if the link in the mail is followed. The handover called a mailing release "the next cheap chance"; this is precisely how cheap it is, stated so nobody records it as having cleared the backlog.

### One person is mailed, not every admin

The shelter's own address is not on the production admin list, so the mail reaches **Lutan alone**. This is the standing fact promoted into `docs/release-procedure.md`, and it is written here because "mails every admin" would overstate what the instruction bought.

### The deferred notes, all answered — and the hole that swallowed them is now closed

**`#dfnrg`'s fix shipped in this very release**, as PR #2198 (`claude/deferred-note-reach`), and **this cut is the proof it works.** `0.54.2`'s handover predicted that `files-storage-allocation` and `storage-flag` would be **invisible** to this release's check, because their plans sit in `0.54.2`'s range. They were not invisible: the check listed both under *Still waiting on a step, from earlier releases*, from the `docs/deferred-notes-settled.json` ledger that #2198 added. **The predicted failure did not happen, because the thing that would have caused it was fixed in the same range.**

Four candidates needed an answer at this cut, and all four were answered in `--deferred-reviewed`:

| Plan | Answer |
|---|---|
| `auth-mail-hook` | **STILL OPEN, and measured today rather than reasoned** — see below |
| `playing-card-sheet-schema` | **Closed here.** The print screen ships in this release and carries the note (*Enclosures → Playing cards…*) |
| `assistant-tool-trim` | Still open: not tried on any deployed environment (`#ttrim`) |
| `storage-archival-measure` | Still open: a measurement, no strategy chosen |

**`auth-mail-hook` is the one that was genuinely unanswered, and `#lnkbr` left the decision to this release manager in writing** — *"Whoever cuts the next release decides it by reading the Worker environment, not by reading this line."* Its `n/a` rested on two conditions and only the first had been measured. Both were read today:

- **The Supabase hook IS registered** — measured 2026-12-08 by the planner, `hook_send_email_enabled = true` on production.
- **The two Worker secrets are NOT set.** `wrangler secret list --env production` holds **23** secrets and **neither `SEND_EMAIL_HOOK_SECRET` nor `RESEND_API_KEY` is among them.** With `SEND_EMAIL_HOOK_SECRET` unset the route refuses every call (`src/app/api/auth/send-email/route.ts`) and Supabase keeps sending the auth mail itself.

**So no shelter sees a different name yet and no note is owed.** The answer is recorded in `docs/deferred-notes-settled.json` under `waiting`, with the measurement, so the next cut inherits the reading rather than the question.

- [x] **The release-notes line on this plan is `n/a`, which is the honest state** — a cut *empties* `unreleased`, so a tick is a claim the diff contradicts
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes the 15 notes the streams wrote and adds none of its own

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, nav entry, manual topic or dictionary. Each note's Thai is its stream's, not the cut's
- [x] **Every note's audience was read, counted from the cut file.** Of the 15: **four untagged plain strings** (everyone), **four `admin: true`**, and **seven card-tagged** — `browse_files` ×3, `adoption_news` ×2, `print_signage`, and one tagged with four Settings cards (`enclosures`, `diet_settings`, `edit_reference_types`, `sign_in_settings`). **Counted from the cut file, not from the note text:** the first estimate written here was 5/5/5 and was wrong. **None is tagged `roles`**, which is closed to new notes, and `--verify` asserts `[15 vs 15]` carried character-identical with their tags and order
- [x] **One advisory warning from `check-test-plan.mjs`, read and deliberately left alone.** It warns that the shelter-logo note names an admin-only place with no tag, so everyone will see it. **Leaving it untagged is the safe direction**: CLAUDE.md's rule is *widen, never narrow*, an untagged line is never filtered out, and a wrong tag hides a line from the people it is for. Tagging it would also be the cut editing a note the build gave it

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates. **On a mailing release the mail path is live, not dormant**, which is why the presence assertion and its control matter more here than the absence pair does on a minor
- [x] `docs/deferred-notes-settled.json` is read by `check-deferred-notes.mjs` only. It parses after the edit (asserted) and the check ran against it
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The one judgement worth keeping — `auth-mail-hook`'s note not owed, by measurement — is in §4 and in the ledger

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] **A release mail IS expected, and its arrival is the check** — deferred: release manager. `majorReleasesSince("0.54.2")` is `["0.55.0"]`. **Read the subject and the sender's name:** the subject must start `[Production]` and the name must not say *UAT* (`0.42.0` and `0.43.0` went out mislabelled). **CORRECTED: this is NOT the first release to prove the fix — `0.54.0` did, on 2026-12-06**, with subject `[Production] LCA release 0.54.0: …` delivered to Lutan and all eleven notes present. This is the second confirmation. **Predicted from that run: subject `[Production] LCA release 0.55.0: <title>`, and `sent 1, skipped 1`**. `lannacareforanimals@gmail.com` is expected to be skipped with `E_RECIPIENT_NOT_ALLOWED`
- [ ] Timezone-sensitive behaviour proved — n/a: the cut derives no date from the clock; the entry's date is an argument asserted by `--verify`
- [ ] Boundary or banding change — n/a: none in the cut
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — deferred: release manager. **This release does change a public page** — the *Where the money goes* tally — so unlike `0.54.2` this line is not vacuous

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, as on all three environments yesterday; a different figure means a secret has started reaching the Worker bundle
- [x] Any new secret/env var exists in the production Cloudflare environment — **no new secret.** `check-wrangler-var-steps.mjs --base e1ff53c03` prints *No wrangler.jsonc var changed*, so nothing goes live at a Pi build and `#flrwh`'s shape cannot occur — **eighth release running.** `check-credential-expiry.mjs` exits 0, every token `active no expiry`, nothing inside 42 days
- [x] **`--secrets` is NOT needed, established by reading the Worker** rather than an item: 23 secrets, both Cloudflare names present. **The two absent names are the auth-mail pair, and setting them is not this release's job** (§4) — pushing secrets nobody changed is how a good value is overwritten with a stale one

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No. For the release: **all six have a consumer shipping here**, so the apply precedes every deploy
- [ ] `--env production --dry-run` run — deferred: release manager, with the prediction written down **before** the run, per the method `0.54.2` first tested
- [x] Destructive or rewriting migration — **read before applying: none of the six rewrites or deletes an existing row** (§3)
- [x] Apply plan stated — §3

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref e1ff53c03` on each of the three Pi clones rebuilds `0.54.2`; `npx wrangler rollback --env production` reverts only the Worker fallback. **Neither reverts a migration**, and all six are additive. **Two things a rollback cannot undo, and they are what a mailing release costs:** the **email cannot be unsent**, and `0502`'s host rows and attachments stay. Both were accepted in the instruction that asked for the email

## Defects found

None in the cut.

## Left for manual verification

1. **The release mail: that it arrived, and that its subject says `[Production]` and its sender does not say UAT.** First mailing release since that fault was fixed, so this is the proof.
2. **Nine of the 34 plans in this release end `pending:`** on their manual-verification line — the *gaps in test* Lutan asked for by name, listed in the release record.
3. **The 74 release notes never read on `/releases`**, last read at `0.49.3`. This release's mail carries its own 15; the 74 need the link followed.
4. **The four System status tiles added at `0.51.0` have still not been seen on production** — ninth release running.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-08

### Manual verification

Manual verification by: pending: the four items above. Item 1 is new and cheap — it is one mail in his inbox. Item 2 is the gap he asked to be told about rather than a thing to close. Items 3 and 4 are carried. **Only the person who looked may tick this line**

### Result

**Result: pass**
