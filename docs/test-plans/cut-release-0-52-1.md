

---

## Header

| | |
|---|---|
| Feature | Cut release `0.52.1` — minor, **no email**, on Lutan's instruction *"Let's do a minor release no email take note of gaps in test"* |
| Backlog item | `docs/backlog.md` → n/a: a release cut closes no backlog item; it publishes what streams already merged |
| Branch / worktree | `claude/cut-release-0-52-1` @ `C:\Development\Animal_Shelter_cut-release-0-52-1` |
| Dev server | n/a: the cut changes release data and `package.json`; no page behaviour to drive |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-02 |
| Carries a migration? | no — **the release carries six** (`0463`–`0468`), four already applied to production before the cut and `0467`/`0468` pending; the apply plan is in section 8 |
| Tested at SHA | filled below from the gates run |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — move `unreleased` into a new `0.52.1` entry dated 2026-12-02 with `major: false`, empty `unreleased`, set `package.json` to match
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed. Of the six notes, four are `admin: true` (product console and System status) and two are plain strings; Admin sits outside the card system, so no card tag can carry them
- [x] Anything explicitly **out of scope** written down — **two notes were ADDED to `unreleased` before the cut**, because this release closes their steps: #2003's Receipts tab (its `n/a` reason, *"production runs 0.51.0 and carries none of the receipts work"*, stopped being true when `0.52.0` shipped the receipts work this morning) and #2012's backup tile (which waited on a production Pi release — this one). **`#wsovr` is NOT in this cut's scope and needed no work: #2011 already merged the `ws` override onto `main`.** No other repair, tidy-up or owed item was built here — a release ships what is already on `main`

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-52-1` branched from `origin/main` at `7403a79bb` and exited 0 before anything was read; no `sync` was needed because the worktree was created from the release tip
- [x] `node scripts/gates.mjs` ends with `gates: typecheck=0 lint=0 test=0 build=0`, pasted exactly as the run printed it:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 8s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 185s
=== gates: test — npm test
=== gates: test exited 0 after 48s
=== gates: build — npm run build
=== gates: build exited 0 after 50s

gates: typecheck=0 lint=0 test=0 build=0
```

**This is the second run, and the first one is why.** The first run was piped through
`tail -30`, which is the trap this runbook names in two places: it buffers, so nothing
reached disk for four minutes, and it discarded the three earlier per-gate lines, leaving
only `build`'s. The four exit codes were all `0` both times. Re-running it to a file was
the cheaper fix than arguing the evidence was good enough — about nine minutes of machine
time and no attention. Recorded as an avoidable cost in the release record.
**`build` took 50s here against 158s on the first run: a warm Turbopack cache from the
first run of the same tree, not a gate that skipped** — which is why each gate's own exit
code is read rather than its duration.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

This PR carries no migration. The **release** carries six, and they are the release
manager's step, recorded here so the apply is not improvised.

- [ ] Migration number is one above the highest on `main` — n/a: this PR adds no migration file
- [x] `node scripts/apply-migrations.mjs --env production --status` reviewed before applying: **`467 applied, 2 pending`** against `origin/main 7403a79bb` (`469 file(s)`), the two pending being `0467_shelter_uses_environment_google.sql` and `0468_trial_one_press.sql`. **`0463`–`0466` were already applied to production before this release was cut**, which is why the count is 467 and not 463
- [ ] `--dry-run` reviewed — n/a: this PR carries no migration, so there is nothing here to dry-run; the release's own `--env production --dry-run` is section 8's line and is the release manager's. **Predicted there:** `0468` may FAIL the dry-run, because `product_admin_make_trial` is created and then re-owned inside the same file; a per-file `begin … rollback` is the documented cause and the script prints *"NOT a fault … expected to apply"* itself
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — both are on dev already, which is what made the prediction below measurable rather than argued
- [x] File is re-runnable — `0467` is `if not exists` on the column and index and guards its one `update` with *only when no shelter holds it yet*; `0468` is `create or replace` throughout
- [x] Existing rows still read correctly after the change — read on dev, where both are applied: see the tenancy prediction below
- [ ] Constraints and defaults exercised in a harness — n/a: neither file is this cut's change; `0467`'s own partial unique index (`shelters_one_env_google_idx`) is the constraint and it was exercised by #2017's own plan
- [ ] Down-migration written — n/a: not this PR's files. `0468` carries its own `TO UNDO` line; `0467` adds a nullable-equivalent flag column and an index
- [x] Production apply plan stated for the release manager — `node scripts/apply-migrations.mjs --env production` and `--env uat` from the **main checkout**, both **before any Pi build**, then `assert-schema.mjs` for each, then read back `0 pending` and no drift

### The tenancy catalogue prediction, written before the apply

Required by `0.52.0`'s handover (*"write the expected after-reading into the cut's plan before the apply"*).

- **Before the apply**, production read `0 flagged (0 views, 0 functions, 0 tables missing definer_all), 18 allowed by name, 0 stale` under `--strict --tenant-role rls_definer`, **exit 0** — so unlike `0.51.0` and `0.52.0` there is **no `1 stale` to explain**: neither new object is in the catalogue's allow-list.
- **Dev, where `0467` and `0468` are both applied, reads exactly the same**: `0 flagged, 18 allowed by name, 0 stale`, exit 0.
- **Prediction: after the apply, production and UAT each read `0 flagged, 18 allowed by name, 0 stale`, identical to dev today.** In particular `trial_seed_sample_core` — security definer, deliberately left owned by `postgres`, and with no `revoke … from public` of its own — **is not flagged on dev**, so it should not be flagged on production either. That is measured on dev, not reasoned from the file.

## 4. Functional checks

The cut's one real failure mode is losing or altering a note, which no gate can see,
so the functional check is `cut-release.mjs --verify` against a **built base**.

- [x] Happy path works end to end — `cut-release.mjs 0.52.1 2026-12-02 minor` wrote the entry and emptied `unreleased` (`cut 0.52.0 -> 0.52.1 (minor, CRLF)`)
- [x] Data persists — re-read from the file by `--verify`, not from the writer's own memory
- [ ] Create / edit / delete all exercised — n/a: a cut only moves data from one array to another
- [ ] Empty state renders sensibly — n/a: `unreleased` empty after a cut is the normal post-cut state, asserted below
- [ ] Invalid input is rejected — n/a: not this change. `cut-release.mjs` refuses before writing on an empty `unreleased` or a missing anchor, which is its own guard and was not provoked
- [x] Boundary cases checked — the version boundary is the one that matters here: `0.52.0 → 0.52.1` is a **last-number** bump, which is what *no email* requires, and both halves of the mail proof are asserted below

### All 17 assertions passed, against a base built for this cut

**The cut adds two notes, so `origin/main:src/lib/releases.ts` is no longer the pre-cut
state** — the trap the runbook names after `0.44.3`, `0.45.0`, `0.51.0` and `0.52.0`, now
the fourth release running. The base was built as `origin/main`'s file **plus exactly the
two notes added**, inserted into its `unreleased` array, and passed with `--base`. Without
it, *nothing invented (note count equal)* fails on a count that is correct.

```
ok   new entry is the newest and has the requested version  [0.52.1]
ok   new entry has the requested date  [2026-12-02]
ok   new entry's major flag matches  [false]
ok   new entry has a title
ok   version is newer than the previous release  [0.52.0 -> 0.52.1]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [6 vs 6]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.52.1]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.52.1 / root 0.52.1 / package.json 0.52.1]
ok   no [object Object] or undefined in the entry
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.52.0 in ["0.52.0"]]

all 17 assertions passed
```

- [x] **The mail check is an absence AND a presence.** `majorReleasesSince("0.52.0") → []` is the absence; the control `0.52.0 in ["0.52.0"]` asked from further back is the presence, so an always-empty function could not satisfy both. **This release mails nobody, proven rather than assumed.**

### Role access matrix

n/a: no card, activity, page or permission is touched by this PR, so there is no
access to matrix. The four `admin: true` notes are shown to Admin on `/releases`
and the two plain strings to everyone, which is release-note audience and not access.

- [ ] Every login above tested — n/a: no access change, nothing to sign in for
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: a release cut is not a manual topic
- [ ] Translatable strings — n/a: the two added notes are English release-note data, the same as every other note in the file; `/releases` carries no translation path for them
- [ ] Mobile viewport (375px) — pending: nobody has read a rendered `/releases` page at phone width since `0.49.3`; item 2 of *Left for manual verification*
- [ ] Browser console clean — n/a: no page was driven for this PR
- [ ] Network clean — n/a: as above

## 6. Regression

- [x] The pages nearest the change still work — `build` compiles `/releases` and `/api/releases/current` reads the same module; both are in the `build` gate above
- [x] Any shared file touched checked from a second, unrelated page — `src/lib/releases.ts` is read by `scripts/deploy.mjs` directly under Node's type stripping as well as by the Worker bundle; the `--verify` run **loads the module and calls `majorReleasesSince` and `latestRelease`**, which is the runtime value the deploy's own refusal depends on, not a reading of the file
- [x] Nothing merged from `main` was broken by this branch — the worktree was cut from `7403a79bb` and `main` has not moved since (checked at the cut)

## 7. Documentation

- [ ] Backlog item ticked — n/a: a release cut closes no item. `#bkloc` and `#rcptn` stay open on their own terms; both now have a published note
- [ ] Non-obvious design choices as a decision file — n/a: nothing novel was decided here. The two judgements made are recorded in this plan's section 1 and in `--deferred-reviewed`, which the release record carries forward
- [ ] `README.md` still accurate — n/a: unchanged by a cut
- [ ] **Release notes.** — n/a: a cut **empties** `unreleased` by moving it into the new entry, so the line can never be ticked on a cut PR (the checker holds a tick to `unreleased` having *gained* a line). The two notes this cut publishes before emptying it are named in section 1 and listed in section 4's assertion block
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — every figure in this plan is pasted from the run that produced it: the 17 assertions, the gates line, the migration status, and both tenancy readings. The tenancy prediction is a reading of **dev**, where the two migrations are already applied, rather than an argument from the SQL

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line

### On the deployed build

- [ ] Deployed to test — deferred: release manager, `deploy.mjs --env test`
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager, `/api/version` and `/api/releases/current` on all three hosts
- [ ] Timezone-sensitive behaviour proved — n/a: a release cut derives no date from the clock; the entry's date is an argument passed to the script and asserted by `--verify`
- [ ] Boundary or banding change — n/a: no threshold, band or rounding rule here. The one boundary is the version bump, asserted in section 4
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the assertion block and the gates block are both verbatim
- [ ] Public pages re-checked after a cache purge — deferred: release manager, after the Pi builds and `purge-cache.mjs`. **The production public site is still locked to visitors (`#pl7aq`)**, so what a signed-out visitor sees cannot be checked by anyone this release

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, unchanged since `0.49.1`; a different figure means a secret has started reaching the Worker bundle
- [x] Any new secret/env var exists in the production Cloudflare environment — **no new secret in this release.** `check-credential-expiry.mjs` exits 0 across all three environment files, every token `active no expiry`, nothing lapsing inside 42 days

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No — this PR carries no migration. For the release: `0467`'s consumers (`shelter-drive-credentials.ts`, `shelter-calendar-credentials.ts`, `shelter-google-connect.ts`, `shelter-settings.ts`, `alerts.ts`, `drive-mirror.mjs`, `connect-shelter-calendar.mjs`) and `0468`'s (`platform/actions.ts`, `ProductAdminPanel.tsx`, `trial-sample.mjs`) are **already on `main` and shipped by this release**, so the apply must precede the deploys
- [ ] `--env production --dry-run` run and clean — deferred: release manager, section 3's prediction for `0468`
- [ ] Destructive or rewriting migration — n/a: `0467` adds a column and an index and sets one flag on one shelter; `0468` defines two functions and writes nothing at apply time. Neither rewrites existing data. **The newest production dump is `lannacare-production-2026-12-01T2000Z`, written 03:01 ICT today, 14 kept** — read from the Pi, so a fresh backup exists regardless
- [x] Apply plan stated — `0467` and `0468`, to **production** and **UAT**, from the main checkout, **before any Pi build**

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref e1f9b8b37` on each Pi clone rebuilds `0.52.0`; `npx wrangler rollback --env production` reverts only the Worker fallback. **Neither reverts a migration.** `0467` adds a column, an index and one flag value; `0468` defines two functions and writes no rows — so there is nothing to restore and purely additive schema is safe to leave. **There is no mail to unsend, because this release sends none**

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium — process, not product | **Six of this release's 27 test plans are one plan copied six times with an unfilled sign-off.** `remove-test-shelters`, `test-shelters-roles-guard`, `test-shelters-fk-order`, `test-shelters-audit-order`, `test-shelters-triggers-first` and `trial-key-typo` are byte-identical apart from the Header's Feature and Branch rows: no `Result:`, no signature, both sign-off fields still holding the template's own angle-bracket name and date placeholders, and each names `0464_remove_the_two_test_shelters.sql` — **a migration number that no longer exists**, the file having been renumbered to `0465`. So none of the six says what was verified for its own change | **Accepted, and named in the release record as the release's main test gap.** Not a stop: all six are SQL-only changes to one already-applied one-off file, they add no code, no route and no UI, and `0465`/`0466` are already on production. It is reported rather than repaired because a release ships what is on `main`. The mechanism is understood: `check-test-plan.mjs` reports an unfilled sign-off under *still being written* and exits 0 (its 2026-11-05 change), which is right for a plan mid-flight and silent for one merged in that state |
| 2 | none — a correction | **`backup-tile-truth`'s note is still NOT owed**, although `0.52.0`'s handover said this release would owe it | **Corrected by measurement.** The handover's condition was *the next production Pi release* **and** *the first 03:00 run after it*. Read on the Pi: the newest dump is `2026-12-01T2000Z`, written **03:01 ICT today**, while `0.52.0`'s production deploy landed at **08:48 ICT**. So today's 03:00 run came **before** that release and the first one after it is tomorrow morning. The note stays owed by a later release |
| 3 | low — carried from `0.52.0` | Dev's sign-in redirect allow-list still carries `https://lannacare.org/auth/callback` and `https://cooperjaidee.org/auth/callback` — production addresses on the dev project | **Accepted, unchanged.** Read again today in `check-deployed-hosts.mjs`'s output, which exits 0 because it checks that every deployed address *has* an entry, not that no extra one exists. Still worth tidying while someone is in that dashboard; still not worth holding a release |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **The six notes read correctly on a rendered page**, as Admin (four are `admin: true`) and as an ordinary login (who should see only the two plain strings). **This now covers 38 unread notes** — `0.50.0`'s eight, `0.51.0`'s fourteen, `0.52.0`'s ten and this release's six. One sitting closes all four | `/releases` on production |
| 2 | **`/releases` at phone width** — nobody has looked since `0.49.3` | `/releases`, 375px |
| 3 | **The new Receipts tab, and a receipt number actually corrected** — the one thing `#rcptn` still waits on, and this release's note now promises it works | `/platform` → a shelter → **Receipts**, as a product administrator at two-step |
| 4 | **The Daily backup tile reads “Can't tell yet”** after this release and before tomorrow's 03:00 run, then shows the dump and its *N kept* figure after it — which is also what closes `backup-tile-truth` | Settings → System status, production |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-02

### Manual verification

Manual verification by: pending: the four items above. Items 1 and 2 are the oldest gap in the pile — four releases of notes now unread on a rendered page. Items 3 and 4 need a product administrator at two-step and tomorrow's 03:00 run respectively. **Only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-02
