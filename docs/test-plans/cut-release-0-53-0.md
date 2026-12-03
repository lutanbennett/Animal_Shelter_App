# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Cut release `0.53.0` — **major, and it MAILS the admins**, on Lutan's instruction *"let's do a major release, email to be sent and make note of gaps in test"* |
| Backlog item | `docs/backlog.md` → n/a: a release cut closes no backlog item; it publishes what streams already merged |
| Branch / worktree | `claude/cut-release-0-53-0` @ `C:\Development\Animal_Shelter_cut-release-0-53-0` |
| Dev server | n/a: the cut changes release data and `package.json`; there is no page behaviour to drive |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-04 |
| Carries a migration? | no — **the release carries seven** (`0469`–`0475`), all seven pending on production and on UAT, all seven already applied to dev; the apply plan is in section 8 |
| Tested at SHA | `acc5fd5e4` — the tree the gates ran against, committed as the cut itself; every later commit on this branch is this plan and nothing else |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — move `unreleased` into a new `0.53.0` entry dated 2026-12-04 with `major: true`, empty `unreleased`, set `package.json` to match
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed **by the cut**. Of the twelve notes, seven are `admin: true`, one is tagged `sign_in_settings` and four are plain strings. One of the notes is *about* seven new cards (`0473`), but the cut neither creates nor grants them
- [x] Anything explicitly **out of scope** written down — **three notes were ADDED to `unreleased` before the cut**, because this release closes their steps; they are listed in section 4. **No repair, tidy-up or owed item was built here.** In particular `#rbdoc` is **only half done and was checked rather than assumed**: #2053 corrected the deploy-log paragraph on `main`, but `docs/release-procedure.md:804` still tells the reader to append the two Cloudflare values to the production Pi's `.env.local`, **a file that clone does not have** — it stays open, and fixing it here would be exactly the out-of-scope work `0.41.1` was pulled up for. `#tsrot` (`lanna-care-test` running as root) is Lutan's hands and stays open — a release ships what is already on `main`

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-53-0` branched from `origin/main` at `0c4fdc979` and exited 0; no `sync` was needed because the worktree was created from the release tip
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, every exit code `0`.** Written to a file and read back, never piped through `tail`, which is the trap `0.52.1` hit three times:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 50s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 99s
=== gates: test — npm test
=== gates: test exited 0 after 55s
=== gates: build — npm run build
=== gates: build exited 0 after 168s
gates: typecheck=0 lint=0 test=0 build=0
```

- [x] `node scripts/check-release-guards.mjs` — **exit 0, all 33 assertions ok**, including that an unreleased note refuses a deploy and that *could not ask* is a refusal for `assert-schema`
- [x] `node scripts/cut-release.mjs 0.53.0 2026-12-04 major --verify --base <built base>` — **all 17 assertions passed**, pasted in section 4
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real on this PR because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: this PR adds no migration file. The release's seven run `0469`–`0475` with no gap, checked by `release-prs.mjs` exiting 0 over 48 added migration and test-plan files
- [x] `node scripts/apply-migrations.mjs --env production --status` reviewed before applying — **`469 applied, 7 pending`** against `origin/main 0c4fdc979` (`476 file(s)`), the seven pending being `0469`–`0475`; **`Applied here, no file on origin/main: 0`**. **UAT reads exactly the same** (`469 applied, 7 pending`), and **dev reads `476 applied, 0 pending`** — so unlike `0.52.1` the two deployed databases start from one point and dev is the rehearsal that has already happened
- [ ] `--dry-run` reviewed — n/a: this PR carries no migration, so there is nothing here to dry-run; the release's own `--env uat --dry-run` and `--env production --dry-run` are section 8's lines and are the release manager's. **Predicted there:** all seven pass. `0473` creates `card_grants`/`card_includes` rows and `0475` creates a table plus three functions, each wholly inside its own file, so the `0457`/`0458` shape — a create in one pending file used by another — cannot arise
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — all seven, by their own streams; that is what makes the tenancy prediction below a reading rather than an argument
- [x] File is re-runnable — not this PR's files; each of the seven carries `if not exists` / `or replace` / `on conflict do nothing`, and `0474` is scoped *only while the rows still point somewhere*, so a second run is a no-op
- [x] Existing rows still read correctly after the change — read on dev, where all seven are applied
- [ ] Constraints and defaults exercised in a harness — n/a: none of the seven is this cut's change. `0475` has its own harness under `supabase/harness/` (asserting a login can neither read `front_door_handoffs` nor run its functions) and `0474` has a guard that stops with a readable message rather than a constraint error
- [ ] Down-migration written — n/a: not this PR's files. `0473` and `0474` each carry a `TO UNDO` line; the rest are additive
- [x] Production apply plan stated for the release manager — `node scripts/apply-migrations.mjs --env uat` then `--env production`, from the **main checkout**, both **before any Pi build**, then `assert-schema.mjs` for each, then read back `0 pending` and no drift

### The before-pictures, taken because `0473` writes permission data

`0473` inserts `card_grants` and `card_includes` rows, so the runbook's *snapshot the table the migration writes* rule applies. Read on production **before** the apply:

```
role-cards   accountant: view_expenses · bills_management: bills · doctor: record_vet_care
             head_of_maintenance: 2 · head_of_medical: 6 · label_drafter: 1
             management: 22 · second_in_command: 8 · volunteer: 4
role-cells   accountant 1/1 · bills_management 4/1 · doctor 11/1 · head_of_maintenance 6/2
             head_of_medical 15/6 · label_drafter 2/1 · management 51/22
             second_in_command 29/8 · volunteer 7/4   (cells/cards)
```

**Prediction: both readings are IDENTICAL after the apply.** `0473` gives the seven cards to no role, so no role gains a card and no role gains a cell. A changed figure would mean a card was handed out by a migration, which is not what the file does and is not what Lutan asked for (*"NOBODY IS GIVEN ANY OF THEM; Lutan assigns cards"*).

### The tenancy catalogue prediction, written before the apply

Read on **dev**, where all seven are applied, under `--strict --tenant-role rls_definer`:

```
0 flagged (0 views, 0 functions, 0 tables missing definer_all), 19 allowed by name, 0 stale
```

**Prediction: production and UAT read exactly that after the apply.** The figure moved from `18 allowed by name` at `0.52.1` to **19** because `0475` adds `front_door_handoffs` to the allow-list by name — RLS on, no policy and no right for anon or authenticated. **Before the apply those two databases should read `1 stale`** (the allow-list naming a table that does not exist yet), which is the `0.51.0`/`0.52.0` shape and is expected, not a finding. **Figures are only comparable under identical flags** — `0.49.3`'s record quotes `125 flagged` taken without them.

## 4. Functional checks

- [x] Happy path works end to end — `cut-release.mjs 0.53.0 2026-12-04 major` wrote the entry and emptied `unreleased` (`cut 0.52.1 -> 0.53.0 (major, CRLF)`)
- [x] Data persists — re-read from the file by `--verify`, not from the writer's own memory
- [ ] Create / edit / delete all exercised — n/a: a cut only moves data from one array to another
- [ ] Empty state renders sensibly — n/a: `unreleased` empty after a cut is the normal post-cut state, asserted below
- [ ] Invalid input is rejected — n/a: not this change. `cut-release.mjs` refuses before writing on an empty `unreleased`, a missing anchor or an unanswered deferred-note candidate; the last of those **did** fire and is recorded below
- [x] Boundary cases checked — the version boundary is the one that matters: `0.52.1 → 0.53.0` is a **middle-number** bump, which is what *mails the admins* requires, and both halves of the mail proof are asserted below

### The three notes this cut added, and why each step is closed

`check-deferred-notes.mjs` listed **13** candidates. **Six are out of range** (`remove-test-shelters`, `test-shelters-roles-guard`, `test-shelters-fk-order`, `test-shelters-audit-order`, `test-shelters-triggers-first`, `trial-key-typo`) — all six shipped in `0.52.1` and are answered in its record; the check re-reads them from an older cut point, which is the over-listing the runbook says to expect and not to narrow. Of the seven in range, **four owed nothing** (`deploy-plan-mail`, `record-0-52-1`, `record-0-52-1-addendum`, `test-invalid-hosts`) and **one is still genuinely open** (`product-overview-sells` — production's stored content rows override the new headline until someone edits `/platform/content`). The two that closed, plus one carried in by hand:

- **`product-host-no-shelter` (#2060), CLOSED here.** Its `n/a` reason was *"the production apply of `0474` is outstanding and is a release step"*. **This release is that step**, and `0474`'s own consumer (`src/lib/shelter-names-default.ts`, PR #2001) has been live since `0.52.1` — so the heading on `cooperjaidee.org/login` changes the moment the apply lands. Note added, `admin: true`
- **`role-card-assignment` (#2056), CLOSED here.** Its reason named two steps: *"loading that to production"* and *"assigning them"*. **The first closes here** — `0473` and the matching `cards.ts` entries both ship in this release, so the seven cards appear on Settings → Who does what for an Admin to hand out. The second stays Lutan's and the note says so (*"Nobody holds any of them yet"*). Note added, `admin: true`
- **`backup-tile-truth` (#1975), carried in by hand, and OWED BY THIS RELEASE.** It is not in the candidate list because its plan predates the range; `0.52.1`'s handover names it as *"the one thing still owed, and it is owed by you"*. Its condition was *the next production Pi release* **and** *one run of the backup job*. Both are met: `0.52.1`'s production Pi build put `c36b88850` on the clone, and the job was run by hand on 2026-12-02 writing `~/backups/status.json` (`result:"ok"`, `count:15`), read back at the time. Note added, `admin: true`

**This is the deferred-note guard working rather than a quirk**, and the reason it had to be answered by hand is written into `--deferred-reviewed`, which the release record carries forward.

### All 17 assertions passed, against a base built for this cut

**`--verify` needed an explicit base, for the fifth release running.** It compares with `origin/main:src/lib/releases.ts`, which stops being the pre-cut state the moment a cut adds a note — so the base was built as `origin/main`'s file **plus exactly the three notes added above**, and nothing else. That is the only base against which the nine carried notes *and* the three added ones are both asserted rather than waved through.

```
ok   new entry is the newest and has the requested version  [0.53.0]
ok   new entry has the requested date  [2026-12-04]
ok   new entry's major flag matches  [true]
ok   new entry has a title
ok   version is newer than the previous release  [0.52.1 -> 0.53.0]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [12 vs 12]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.53.0]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.53.0 / root 0.53.0 / package.json 0.53.0]
ok   no [object Object] or undefined in the entry
ok   mail PRESENCE: majorReleasesSince(previous) is exactly the new version  [["0.53.0"]]
ok   control: from further back, an older major release is still found  [0.52.0 in ["0.53.0","0.52.0"]]

all 17 assertions passed
```

- [x] **The mail check is a PRESENCE with a control beside it.** `majorReleasesSince("0.52.1") → ["0.53.0"]` is the presence; asked from further back it returns `["0.53.0","0.52.0"]`, so a function that answered *everything* could not satisfy both. **This release mails the admins, proven rather than assumed — and `0.52.1`'s absence check is the mirror image of the same pair.**
- [x] **The mail reaches one person, and that is stated rather than implied.** The runbook's standing fact: the shelter's own address is not on the production admin list, so *"mails every admin"* overstates it. `lannacareforanimals@gmail.com` is expected to be skipped with `E_RECIPIENT_NOT_ALLOWED`. **Lutan asked for the email knowing this; the subject and sender name are section 8's check**

### Role access matrix

- [ ] Every login above tested — n/a: the cut makes no access change, so there is nothing to sign in for. The release's own access change is `0473`'s seven new cards, which are held by nobody and were exercised by #2056's own plan
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: a release cut is not a manual topic
- [ ] Translatable strings — n/a: the three added notes are English release-note data, the same as every other note in the file; `/releases` carries no translation path for them
- [ ] Mobile viewport (375px) — pending: nobody has read a rendered `/releases` page at phone width since `0.49.3`; item 2 of *Left for manual verification*
- [ ] Browser console clean — n/a: no page was driven for this PR
- [ ] Network clean — n/a: as above

## 6. Regression

- [x] The pages nearest the change still work — `build` compiles `/releases` and `/api/releases/current` reads the same module; both are inside the `build` gate above
- [x] Any shared file touched checked from a second, unrelated page — `src/lib/releases.ts` is read by `scripts/deploy.mjs` directly under Node's type stripping as well as bundled into the Worker; the `--verify` run **loads the module and calls `majorReleasesSince` and `latestRelease`**, which is the runtime value the deploy's own mail decision depends on, not a reading of the file
- [x] Nothing merged from `main` was broken by this branch — the worktree was cut from `0c4fdc979` and the only files it touches are the three named in section 1

## 7. Documentation

- [ ] Backlog item ticked — n/a: a release cut closes no item. `#bkloc`, `#rlcrd` and `#cjlgn` stay open on their own terms; all three now have a published note
- [ ] Non-obvious design choices as a decision file — n/a: nothing novel was decided here. The three judgements made are recorded in section 4 and in `--deferred-reviewed`
- [ ] `README.md` still accurate — n/a: unchanged by a cut
- [ ] **Release notes.** — n/a: a cut **empties** `unreleased` by moving it into the new entry, so this line can never be ticked on a cut PR (the checker holds a tick to `unreleased` having *gained* a line). The three notes this cut publishes before emptying it are named in section 4
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — every figure in this plan is pasted from the run that produced it: the 17 assertions, the gates line, the three migration statuses, the two role snapshots and the dev tenancy reading. **One note was reworded before the gates ran** because its first draft asserted a cause (*"it was looking in the wrong folder"*) that `docs/decisions/2026-12-01-backup-writes-its-own-status.md` explicitly records as **not read on production**; the published wording claims only what was measured, and the gates were restarted rather than left to pass on the old text

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line

### On the deployed build

- [ ] Deployed to test — deferred: release manager, `deploy.mjs --env test`
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager, `/api/version` and `/api/releases/current` on all six hosts
- [ ] Timezone-sensitive behaviour proved — n/a: a release cut derives no date from the clock; the entry's date is an argument passed to the script and asserted by `--verify`
- [ ] Boundary or banding change — n/a: no threshold, band or rounding rule here. The one boundary is the version bump, asserted in section 4
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the assertion block, the gates block and the three status readings are verbatim
- [ ] Public pages re-checked after a cache purge — deferred: release manager, after the Pi builds and `purge-cache.mjs`. **The production public site is still locked to visitors (`#pl7aq`)**, so what a signed-out visitor sees cannot be checked by anyone this release — **and one of this release's notes is about pictures a signed-out visitor should now see**, which is item 5 of *Left for manual verification*

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, unchanged since `0.49.1`; a different figure means a secret has started reaching the Worker bundle
- [x] Any new secret/env var exists in the production Cloudflare environment — **no new secret in this release**, and `check-wrangler-var-steps.mjs --base 94140ad93` prints *No wrangler.jsonc var changed since 94140ad93*, so **nothing in this release goes live at a Pi build** and `0.49.2`'s `#flrwh` shape cannot occur — third release running with no var change. `check-credential-expiry.mjs` exits 0 across all three environment files, every token `active no expiry`, nothing lapsing inside 42 days

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No — this PR carries no migration. For the release: `0473`'s consumers (`src/lib/permissions/cards.ts`, `catalogue.ts`) and `0475`'s are **shipped by this release**, so the apply must precede the deploys; `0474`'s consumer (`src/lib/shelter-names-default.ts`) has been live since `0.52.1`, so that one lands under code that already reads it — the safest order there is. `check-release-order.mjs --worker-deployed 94140ad93` prints **ok, both directions** for production and UAT: nothing must follow the Worker and nothing must precede it
- [ ] `--env production --dry-run` run and clean — deferred: release manager, with section 3's prediction that all seven pass
- [ ] Destructive or rewriting migration — pending: **`0474` is the one that rewrites existing rows** — one `update` setting `shelter_id` to null on `cooperjaidee.org` and `www.cooperjaidee.org`. Its before-picture is `check-deployed-hosts.mjs --env production`, read today: all four production hosts `ok`, both `cooperjaidee` rows present. Its `TO UNDO` line restores Lanna's id. `0473` writes permission rows and has the two snapshots in section 3. **The newest production dump is `lannacare-production-2026-12-02T1034Z`, 15 kept** — read from the Pi on 2026-12-02, so a fresh backup exists
- [x] Apply plan stated — `0469`–`0475`, to **UAT first as the rehearsal and production second**, from the main checkout, **before any Pi build**

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref 94140ad93` on each Pi clone rebuilds `0.52.1`; `npx wrangler rollback --env production` reverts only the Worker fallback. **Neither reverts a migration**, and **neither unsends the email** — which is the one irreversible thing in this release and the reason the major-versus-minor call is Lutan's. Of the seven migrations, six are additive; `0474` empties two `shelter_hosts` cells and carries its own `TO UNDO`

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low — a counting fault in the release's own tooling | **`release-prs.mjs` reports 41 PRs; the release contains 42.** It keys the range by branch, so a **second PR opened from one branch is invisible**: `claude/trial-signin-hosts` carries both **#2044** and **#2058** (*"#trlgs: re-read production allow-list, hand Lutan the one trial-\* line"*, merged 2026-12-03T13:39Z, commit `458575911`), and only #2044 is listed | **Found, measured, reported, NOT fixed.** Confirmed both ways: `gh pr view 2058` reports `MERGED` and `git merge-base --is-ancestor 458575911 HEAD` succeeds. The script still **exited 0**, which is correct on its own terms — it checks that every added migration and test plan belongs to a listed PR, and #2058's test plan belongs to the branch it did list. **So the exit code cannot catch this shape.** The record quotes **42**; filed for the planner |
| 2 | low — mine, caught before it shipped | **The backup-tile note's first draft asserted an unmeasured cause** — *"when it was looking in the wrong folder"* — while its own decision file says *"Which setting production's app holds is a Worker secret and was not read"* | **Fixed before the gates finished.** Reworded to claim only what was measured (backups were being taken nightly while System status said none could be found), the base file was corrected in step, `--verify` re-run (17/17), and the gates **restarted** rather than left to pass on superseded text. It would have gone out by email to the admins |
| 3 | low — carried from `0.52.0`, third release running | Dev's sign-in redirect allow-list still carries `https://lannacare.org/auth/callback` and `https://cooperjaidee.org/auth/callback` — production addresses on the dev project | **Accepted, unchanged.** Read again today in `check-deployed-hosts.mjs`'s output, which exits 0 because it checks that every deployed address *has* an entry, not that no extra one exists. Worth tidying while someone is in that dashboard; not worth holding a release |
| 4 | none — a reading, not a fault | **`npm run audit:prod` exits 1 with *7 vulnerabilities (3 moderate, 4 high)*, and the release is still clean** | **Measured, not waved past.** `npm run audit:register` **exits 0**: *1 high/critical advisory, all registered and still unreachable* — `GHSA-5j98-mcp5-4vw2` (`glob` CLI command injection), the same single registered advisory as `0.52.1`. The raw count is the `glob`/`minimatch`/`terser` chain counted per dependent, and `ws` is still absent from the tree. **The register check is the one that judges; `audit:prod`'s exit code alone would have stopped a clean release** |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **The twelve notes read correctly on a rendered page**, as Admin (seven are `admin: true`), as a login holding `sign_in_settings` (one note is tagged for it) and as an ordinary login (who should see only the four plain strings). **This now covers 50 unread notes** — `0.50.0`'s eight, `0.51.0`'s fourteen, `0.52.0`'s ten, `0.52.1`'s six and this release's twelve. **One sitting closes all five, and it is the oldest gap in the pile** | `/releases` on production |
| 2 | **`/releases` at phone width** — nobody has looked since `0.49.3` | `/releases`, 375px |
| 3 | **The release email itself** — it must arrive, its subject must start `[Production]`, and the sender name must **not** say *UAT*. `0.42.0` and `0.43.0` went out titled *"[UAT] Lanna Care release …"*; `RELEASE_MAIL_ENV: "Production"` was set on 2026-11-06 and **no release has mailed since, so this is the first proof** (`#w4k9n` (e)). **The subject will read "LCA release 0.53.0"**, not "Lanna Care release 0.53.0", because #2051 changed it to the shelter's stored `short_name` — that is this release's own note and is expected | Lutan's inbox, from `releases@lannacareforanimals.org` |
| 4 | **The seven new cards appear on Who does what** and can be given to a role | Settings → Who does what, production, as Admin |
| 5 | **The product site's pictures show to a signed-out visitor** — the front-page picture, Cooper's page and the feature pages. **Nobody can check this on production while the public site is locked (`#pl7aq`)**; `cooperjaidee.org` is the platform host and is the one to look at | `cooperjaidee.org`, signed out |
| 6 | **The Daily backup tile** shows the dump and its *15 kept* figure — the note published here promises it, and nobody has looked at the tile since the job wrote `status.json` on 2026-12-02 | Settings → System status, production |
| 7 | **An enclosure's QR tag scans from a printed sheet** at the new short address | a printed tag, a real phone |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-04

### Manual verification

Manual verification by: pending: the seven items above. Items 1 and 2 are the oldest gap in the pile — five releases of notes now unread on a rendered page. Item 3 is the first real proof of the production mail sender since it was fixed on 2026-11-06 and is the one worth reading on the day. Items 4, 6 and 7 need a person at a screen or a printed tag, and item 5 cannot be checked by anybody while the public site is locked. **Only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-04
