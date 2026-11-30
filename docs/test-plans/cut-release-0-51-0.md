# Test plan — cut release 0.51.0

## Header

| | |
| --- | --- |
| Feature | Cut `0.51.0` — a MAJOR release, so **the release email goes out**, on Lutan's instruction of 2026-11-30 |
| Branch | `claude/cut-release-0-51-0` |
| Tested SHA | `77658ae58` at the cut; the release SHA is this PR's merge commit, recorded in section 8 after the merge |
| Environments | dev (gates only at this stage); test, UAT and production in the deploy sections |
| Author | Claude (release manager) |
| Date | 2026-11-30 |

## 1. Scope and risk

### What this release is: 33 PRs, fourteen notes, six migrations, and a `wrangler.jsonc` change on test and production

The range is `cbd69edee..HEAD` — PRs **#1922 to #1954**, thirty-three of them, enumerated by
`node scripts/release-prs.mjs` (exit 0, read from the command and not through a pipe; 32 from git,
one — #1926 — resolved from GitHub because it was squash-merged, 39 added migration/test-plan files
checked against the list). **Thirty-four test plans were read for this cut**, not counted: the 33
PRs' own plus `cut-release-0-50-0.md`, which #1922 edited.

**This is the largest release so far by PR count** — `0.50.0` carried fifteen — because nine
workstreams ran in three batches over two days.

**The release email is the reason this one is `major`.** Lutan asked for it in those words:
*"Let's do a major release, email to be sent and note any gaps in test"*. That answers the one
question the runbook reserves for him. The standing fact goes with it: the production list is three
addresses and the relay refuses two of them, so **the mail reaches one person, him**.

### The risk this release carries: one var, and it is the Worker's own

```
  test STATUS_ALERT_SITE: "https://test.lannacare.org" -> "https://cooperjaidee-test.lannacare.org"
  production STATUS_ALERT_SITE: "https://lannacareforanimals.org" -> "https://cooperjaidee.org"
2 change(s) go live at the Worker deploy.
```

`node scripts/check-wrangler-var-steps.mjs --base cbd69edee53e632ae07a061d0e82725c62dec9a9` names
both as **applied at the Worker deploy**, so `0.49.2`'s `#flrwh` shape — a var going live at the Pi
build while the procedure guards the Worker deploy — **cannot occur in this release at all**. Nothing
goes live early. `STATUS_ALERT_SITE` is the host the status cron calls in-cluster; it changes which
address the platform's own alert mail links to, and no page a shelter user opens reads it.

### The three gates that stop a release were all green, and one of them was red last time

- `check-deployed-hosts.mjs` — **exit 0 on production, UAT and dev**, every deployed address holding
  both a `shelter_hosts` row and an `/auth/callback` entry. **`0.50.0` shipped with this red on test
  and UAT as an accepted gap, and Lutan has since closed it in both dashboards.**
- `check-dev-aal2-absent.mjs` — exit 0 on production and UAT.
- `check-release-order.mjs` — exit 0 both directions on production and UAT.

**Dev's `site_url` has also been corrected** (`#dvsit`, found during `0.50.0`): it read
`https://cooperjaidee.org`, the live production platform, and now reads
`https://cooperjaidee-test.lannacare.org`. UAT's reads `https://cooperjaidee-uat.lannacare.org`.

- [x] Risk assessed — one var, Worker-applied, on test and production; six migrations, of which five
  are the trial-sandpit set and one is a column nothing reads yet
- [x] Files and areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json` for
  the cut itself; the release's own content is in the thirty-three PRs' own plans
- [x] Cards affected — **none by the cut**, and none by the release: the product-console work is gated
  by `is_product_admin()` plus aal2 inside each function body, which is the product-administrator gate
  and not a card. The shelter card system is untouched
- [x] Out of scope, written down so the release manager is not surprised — `STATUS_READ_TOKEN` on the
  production Worker (four PRs wait on it), the Azure registration behind the hidden Microsoft sign-in
  button, `CLOUDFLARE_WORKERS_DOMAIN_TOKEN`, the trial sandpits themselves, and
  `CLOUDFLARE_ZONE_ID_COOPERJAIDEE` plus a purge token for that zone (`#cjpzn`). **A release cuts what
  the build gave it**; none of these is done here

### What a user will notice: fourteen notes, twelve of them `admin: true`

Two are plain strings, for everybody: the privacy notice now says in terms that the app records the
changes you make but does not track which pages you open or what you click; and the CooperJaidee
product website has a Product menu across the top with the sign-in links moved to the top right.

The twelve `admin: true` notes are, in short: a shelter can be handed every record it keeps as
spreadsheets and a database copy if it leaves; alert mail is written in plain words with Thai below;
new System status tiles for Cloudflare key expiry, the Pi's UPS battery, the nightly Drive mirror and
the weekly spare boot disk; closed shelters hidden behind a *Show closed* box in the product console;
trial shelters with an end date, and a trial box on the enquiry form; status alert mail limited to
your own shelter; **the System status page split so it shows only what a shelter can act on**; and
**the background jobs taking turns instead of one starving the others**. One more is for whoever
holds the residents card: the duplicate-name warning now checks other names an animal goes by.

**Two of those fourteen are added by this cut**, which is unusual and is why `--verify` needed a
built base — see section 2.

## 2. Automated gates

- [x] `node scripts/cut-release.mjs 0.51.0 2026-11-30 major --verify --base <built base>` — **all 17
  assertions passed**, including `nothing invented (note count equal) [14 vs 14]` and `every note
  carried across character-identical, with its role tags, same order`
- [x] **`--base` was built by hand, and the reason is recorded here rather than re-derived.** This cut
  **adds two notes**, so `origin/main:src/lib/releases.ts` stops being the pre-cut state and the count
  assertions fail on a count that is correct — the trap the runbook names after `0.44.3` and `0.45.0`.
  The base is `origin/main`'s file **plus exactly the two notes added**, which is the only base against
  which the twelve carried notes and the two new ones are both asserted rather than waved through
- [x] **The two added notes are the deferred-note rule working, not an invention.** `#1950`
  (`worker-subrequest-budget`) wrote its release-notes line `n/a: the production Worker deploy is
  Lutan's and is outstanding — the note goes in the PR that closes that step`, and **this release
  performs that deploy**, so the note is owed here, exactly as `0.39.5` published #882's. `#1944`
  (`status-platform-shelter-split`) deferred on `STATUS_READ_TOKEN`, which this release does **not**
  close — but the tiles leaving `/admin/status` go live at this deploy with no step pending, and an
  Admin would otherwise find nine tiles gone with no explanation, so a note for the **tile move
  only** is added and the mail half still waits
- [x] **The mail proof, both halves — and on a major release it is the presence that matters.**
  `mail PRESENCE: majorReleasesSince(previous) is exactly the new version [["0.51.0"]]` **and**
  `control: from further back, an older major release is still found [0.50.0 in ["0.51.0","0.50.0"]]`.
  Without the control, a function answering "everything is major" would satisfy the first line
- [x] `node scripts/check-deferred-notes.mjs` — **34 plans, 10 to judge, 11 to skim**, and every one of
  the ten is answered in the cut's own `--deferred-reviewed` string rather than left in a chat. Eight
  owe no note because their step is still open (the four `STATUS_READ_TOKEN` ones, Azure, the
  Cloudflare domain token, the G7 press, the production sandpits); one (`dns-retry-window`) owes none
  ever; and two are added, above
- [x] `node scripts/check-release-order.mjs --env production --worker-deployed cbd69edee…` and
  `--env uat` — exit 0 each, both directions, `none pending, nothing to prove (1 registered)`
- [x] `node scripts/check-dev-aal2-absent.mjs` on **production** and **uat** — exit 0 each, `the
  dev-only aal2 step-up is absent from every deployed path`, each with six static proofs and a live
  read that the project holds no `dev-signin-*` login
- [x] `node scripts/check-deployed-hosts.mjs` on **production**, **uat** and **dev** — exit 0 on all
  three, which it was not last release (section 1)
- [x] `node scripts/check-credential-expiry.mjs` — exit 0, `no token dead or lapsing within 14 days
  (warns from 42)`. Seven tokens set across the three environment files, every one `active no expiry`.
  **This check is new in this release** (#1942), so this is its first use in a release
- [x] `npm run audit:register` — exit 0, **1 high advisory, registered and still unreachable**
  (`GHSA-5j98-mcp5-4vw2`, the `glob` CLI's `-c/--cmd`). `npm run audit:prod` exits 1 on that one plus
  a moderate `minimatch`, which is what the register exists to resolve. Noted: the register could not
  check the built Worker bundle, because no build was present at that moment
- [x] `node scripts/check-wrangler-var-steps.mjs --base cbd69edee…` — exit 0, two vars, both at the
  Worker deploy (section 1)
- [x] `node scripts/check-backlog-sections.mjs` after folding `backlog` into `main` — `ok — 47 open
  items, all above ## Completed`
- [x] `node scripts/guarded-install.mjs` in the main checkout before anything was deployed, so the
  `0.28.0` fault (a checkout whose `node_modules` does not match the lockfile) cannot recur
- [x] `node scripts/check-release-guards.mjs` — exit 0, every assertion `ok`
- [x] `node scripts/gates.mjs` — **all four green**; the closing lines are below, read from the run
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit. Read before merging,
  with `headSha` confirmed equal to the pushed head

```
=== gates: typecheck exited 0 after 9s
=== gates: lint exited 0 after 151s
=== gates: test exited 0 after 38s
=== gates: build exited 0 after 156s
gates: typecheck=0 lint=0 test=0 build=0
```

## 3. Schema and data

Six migrations, `0450` to `0455`. **All six dry-ran `ok` on both production and UAT.**

| File | What | Consumer header |
| --- | --- | --- |
| `0450_holds_app_role_on_the_front_door.sql` | Nothing could be saved on the product front door: `holds_app_role()` answered on a null-shelter row | `src/lib/action-result.ts` |
| `0451_shelter_trial_flag.sql` | Marks a shelter a trial sandpit and records when the trial ends | `src/app/platform/*` |
| `0452_trial_sample_rows.sql` | The sample-row registry, one row per row the seeder writes, plus `trial_notice_sent_for` | `scripts/trial-sample.mjs`, `scripts/trial-wipe.mjs`, `worker/trial-notice.mjs` |
| `0453_trial_retire_and_replace.sql` | The two console presses — retire a trial, convert it to a live shelter — each one transaction | `src/app/platform/actions.ts`, `ProductAdminPanel.tsx` |
| `0454_trial_retire_reads_its_own_rows.sql` | Corrects `0453`: the two functions could not read the rows they had just written | `src/app/platform/actions.ts` |
| `0455_shelter_sign_in_providers.sql` | A per-shelter sign-in-provider column nothing reads yet (the schema half of `#prvpk`) | `none` |

- [x] Migration numbers are `0450`–`0455`, each one above `main`'s highest at its own merge, and
  nothing is in flight: `--status` reads `456 file(s), 450 applied row(s)` on production and UAT with
  `Applied here, no file on origin/main: 0` on each, so neither carries an orphan
- [x] `--status` reviewed before applying, on both environments — `450 applied, 6 pending`, the same
  six files, zero drift in either direction
- [x] `--dry-run` reviewed against **production** — all six `ok`
- [x] `--dry-run` reviewed against **UAT** — all six `ok`
- [x] Applied to dev already and recorded in `schema_migrations` — which is why dev's tenancy reading
  below is an after-picture and not a baseline
- [x] Files are re-runnable — `0450`, `0453` and `0454` are `create or replace function`; `0451`,
  `0452` and `0455` are `create table if not exists` / `add column if not exists`, and `0452` carries
  its own `TO UNDO` line
- [x] Existing rows still read correctly — **no file rewrites a row.** `0451`, `0452` and `0455` add
  nullable columns and a new table; the other three define functions. There is nothing to back-fill
  and nothing to snapshot, so the before-picture rule for rewriting migrations does not apply
- [x] Constraints exercised against real rows — n/a: no constraint is tightened. The new table's RLS
  is proved by its own harness (`supabase/harness/trial_sample_rows.sql`: no grants, no policy) in
  #1943's plan
- [x] Down-migration — not written, and the reason is stated: `0452` carries its own undo line in a
  comment, `0454` supersedes `0453` in place, `0450` can be restored from the previous body, and the
  two added columns are nullable and harmless to leave
- [x] **Tenancy catalogue baseline read BEFORE applying**, which is the only moment it is available:
  production and UAT both `0 flagged (0 views, 0 functions, 0 tables missing definer_all), 17 allowed
  by name, **1 stale**`, strict, with `--tenant-role rls_definer`
- [x] **That one stale entry is the pending apply, not a finding, and it was proved rather than
  assumed.** `STALE allow-list entry table:public.trial_sample_rows: no such API object any more` —
  the table is created by `0452`, which is pending on both. **Dev, where `0452` is applied, reads `18
  allowed by name, 0 stale` on the same catalogue**, which is the whole diagnosis. Re-read after the
  apply and record the delta; it should become 18 and 0
- [x] **The comparability caveat still applies and is restated so no record misleads again:**
  `--tenant-role rls_definer` is what the runbook prescribes, and `0.49.3`'s record quotes a figure
  taken without it (125). A baseline is only comparable against a reading taken with the same flags
- [x] Production apply plan stated for the release manager — **UAT first as the rehearsal, then
  production**, both **before any Pi build**, because `0450`'s consumer and the trial console code are
  already live on `main`. Then `node scripts/assert-schema.mjs` on both, which must print `holds every
  migration this commit carries` before the first Pi build starts

## 4. Functional checks

- [x] **Thirty-four test plans read, every one of them.** 24 `Result: pass`, 10 `pass with accepted
  defects`, and all ten of those were read rather than taken on the word of their Result line
- [x] **One of those accepted defects is closed inside this same release.** `worker-cron-dies` (#1945)
  recorded that on test the translations and label drafts still never ran, because the calendar sweep
  and status alerts spent the whole subrequest budget first; #1950 is exactly that fix, and it is in
  this release. That is also why its note is published here
- [x] The two alert-mail defects — a failing UPS battery and a stopped Drive mirror cannot raise the
  alert **mail**, because the mail run is on the Worker where both checks read grey — are **deferred
  to the backlog as `#upsml`, not fixed here**. Both tiles show on the page; neither emails yet, and
  both notes say so in words
- [x] **Thirteen of the thirty-four plans end `Manual verification by: pending:`**, which is the
  runbook's stop-and-ask case. **Lutan's instruction *"note any gaps in test"* is the answer**: they
  ship as **stated gaps**, listed in the release record rather than copied into this plan's own manual
  table, which would give them a second home that nothing closes
- [x] Happy path, persistence, create/edit/delete, empty state, invalid input, boundaries — n/a for
  the cut itself: it moves a note array and a version number. Each is answered in the PRs' own plans
- [ ] The fourteen notes read correctly on `/releases` after deploy — pending: nobody has looked at the
  rendered page. They are proved present, in order and character-identical by 17 assertions, which is
  not the same as read. **Twelve are `admin: true` and two are plain**, so the page wants reading both
  as Admin and as an ordinary login to see the difference
- [x] Role access matrix — n/a for the cut; and see section 1, the card system is untouched

## 5. Cross-cutting

- [x] Timezone-sensitive behaviour — n/a by nature for a cut; the entry's date is `2026-11-30` and
  reads back from `/api/releases/current` after deploy
- [x] Translatable strings — n/a for the cut itself. **Four of the release's PRs leave Thai wording
  unread** (`privacy-no-staff-tracking`, `product-site-megamenu`, `test-shelters-off-console`,
  `plain-alert-mail`), each pending its own weekly read under `#y1dqu`; they are listed as gaps in the
  record
- [x] Nav, manual, mobile viewport, browser console, network — n/a for the cut: no route, no component
  and no manual topic is touched by this PR
- [x] The notes' own text was not retyped anywhere: `--verify` proved the twelve carried notes
  character-identical, and the two added ones are asserted against the built base, which is the only
  check that catches a note quietly altered in the move

## 6. Regression

- [x] `every earlier entry present and unchanged` and `releases are in compareVersions order, newest
  first` — both asserted by `--verify`
- [x] `package.json`, and `package-lock.json`'s top-level and root-package versions, **all three
  agree** at `0.51.0`
- [x] `unreleased` is empty after the cut, and `base unreleased was not empty` — so the cut moved
  something rather than publishing nothing
- [x] The previous release's record and handover are untouched by this PR
- [x] Nothing merged from `main` was broken by this branch — the worktree was cut from `origin/main`
  at `77c76793e` and the four gates ran on that tree; the only commit on `origin/main` since is a
  backlog edit, which touches neither `src/lib/releases.ts` nor `supabase/migrations/`

## 7. Documentation

- [ ] **Release notes.** n/a: a cut PR publishes the notes other PRs wrote — `unreleased` does not
  gain a line here, it is **emptied** by construction. The two notes this cut adds are the
  deferred-note rule working (section 2) and are published, not gained
- [x] Backlog item ticked — n/a: a release cut closes no backlog item. The items this release's PRs
  closed were ticked on their own branches, and `backlog` was folded into `main` before the cut
- [x] `docs/release-procedure.md` was **changed since `0.50.0`**, by #1924 and #1928 — the detached
  Pi-build recipe, the tenancy-catalogue flags, the `--skip-build` proof recipe and the widened
  `DNS-RETRY` wording. **Read rather than worked from memory**, because a runbook that changed since
  the last release is exactly the one not to assume
- [x] `docs/release-handover.md` read end to end before anything was run, as section 0 requires
- [x] `docs/test-plan-template.md` and `docs/release-smoke-test.md` confirmed unchanged
- [ ] Release record `docs/releases/2026-11-30-0-51-0.md` — pending: the release manager writes it
  after the deploy, in its own PR
- [ ] `docs/release-handover.md` rewritten — pending: the release manager, in the record's PR
- [x] Commit messages say why, not just what
- [x] Claims here were measured, not reasoned — every figure in this plan was read from the command
  that produced it, and the one that looked like a finding (the stale catalogue entry) was
  **re-measured on dev** rather than explained

## 8. Pre-production gate

- [x] **The `wrangler.jsonc` guard was run first, before anything else** — two
  `STATUS_ALERT_SITE` changes, **both applied at the Worker deploy**, so nothing in this release goes
  live at a Pi build and `0.49.2`'s `#flrwh` shape cannot occur
- [ ] Tested SHA recorded in the header — deferred: the release manager, once the cut is merged and
  the merge commit is known
- [ ] Deployed SHA matches the tested SHA, read from the deploy's own line — deferred: the release
  manager, after each deploy
- [ ] Deployed to test, smoke-tested on `test.lannacare.org` — deferred: the release manager
- [ ] Three Pi builds run serial, box pre-flighted first — deferred: the release manager. The Pi has
  4 GiB and `next build` peaks above 6 GB, so they never overlap. **The test Pi's build cache was
  1001 MB of a 1024 MB ceiling at `0.50.0`**, so expect it to start clearing: slower, not a failure
- [ ] Worker deploys strictly test -> UAT -> production, production last — deferred: the release
  manager, with the production deploy Lutan's own
- [ ] UAT deployed with `--no-mail` — deferred: the release manager. **On a major release that matters
  more than usual**, because UAT's database holds production's real people
- [ ] **The production release email arrives and is correct** — deferred: the release manager, read in
  the inbox rather than stopped at `sent 1`. Expect `sent 1, skipped 2`, both skips
  `E_RECIPIENT_NOT_ALLOWED` on addresses unverified with the relay
- [ ] `strip-baked-env: removed N env var(s)` seen in each deploy output — deferred: the release
  manager. It read **23** on all three at `0.50.0`
- [ ] Any new secret or env var exists in production — deferred: the release manager. **None is added
  by this release**, and four of its PRs wait on `STATUS_READ_TOKEN`, which is Lutan's and is **not**
  part of this release; the Worker's secret count is read by name and compared with `0.50.0`'s 15
- [ ] Public pages re-checked after a cache purge — deferred: the release manager. Expect
  `purge-cache.mjs --env production` to **exit 1 by design**, naming `cooperjaidee.org` and
  `www.cooperjaidee.org` as `NOT PURGED` (`#cjpzn`), after purging its own zone
- [ ] A signed-out visitor still gets the construction page, and `robots.txt` still refuses crawlers — deferred: the release manager, checked **twice**,
  after the production Pi build and again after the Worker deploy, since the Worker sets those headers
- [ ] Timezone-sensitive behaviour on the deployed build — deferred: the release manager; the entry's
  date reads back from `/api/releases/current`
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — deferred: the release
  manager, as each figure is filled in. Lutan's production log is **UTF-16**, so decode it before
  grepping; Pi logs are grepped **on the Pi**, never through a local pipe
- [x] **Does this PR contain both a migration and code that reads it?** — not this PR, but the release
  does: `0450`'s consumer and the trial console code are already on `main`, so the apply must precede
  the deploy. Two applies warn that `0453`/`0454`'s declared consumers `differ from release 0.50.0`,
  which is the check working rather than a fault
- [x] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — all six `ok`, and
  `ok` on UAT too. Re-read at apply time
- [x] For a destructive or rewriting migration only: a fresh production backup — n/a: no file rewrites
  or deletes a row, and no constraint is tightened
- [ ] Apply plan stated, and followed — deferred: the release manager, for the "and followed" half.
  The plan itself is stated in section 3: **UAT first, then production, both before any Pi build**
- [ ] Tenancy catalogue re-read after applying, and the delta recorded — deferred: the release
  manager. The baseline is in section 3, and the expected delta is `17 allowed, 1 stale` becoming
  `18 allowed, 0 stale` as `0452` lands
- [x] Rollback position stated, including what it does not cover — below, and the release record
  repeats it with what it cannot undo

### Rollback

Revert the cut commit and rebuild the Pi at the previous ref
(`./scripts/pi/deploy-pi.sh --ref cbd69edee`); `npx wrangler rollback --env production` reverts only
the Worker fallback. **Neither reverts a migration, and neither unsends the email.** `0450`, `0453`
and `0454` are function definitions, `0451`, `0452` and `0455` add nullable columns and one table that
nothing but the operator scripts can read, and no file rewrites a row — so there is nothing to
restore.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
| --- | --- | --- | --- |
| 1 | low | **The tenancy catalogue reads `1 stale` on production and UAT under `--strict`**, naming `table:public.trial_sample_rows` as having no such API object | **Not a defect, and proved rather than argued:** the table is created by `0452`, pending on both. Dev, where `0452` is applied, reads `18 allowed, 0 stale`. Re-checked after the apply |
| 2 | low | **Thirteen of the release's thirty-four test plans end `Manual verification by: pending:`**, and four of those are Thai wording nobody has read | **Accepted on Lutan's instruction, 2026-11-30**, given with the release itself: *"note any gaps in test"*. Every one is listed in the release record with where to look |
| 3 | low | **Four PRs' visible effect waits on `STATUS_READ_TOKEN` on the production Worker**, which is Lutan's and is not part of a release | **Accepted and recorded.** Each wrote its release-notes line `n/a` for exactly this reason, so no note promises something that does not work yet |

## Left for manual verification

| # | What to check | Where |
| --- | --- | --- |
| 1 | The fourteen notes render on `/releases`, read once as Admin and once as an ordinary login, so the twelve `admin: true` notes and the two plain ones are seen to differ | `lannacareforanimals.org/releases`, after the deploy |
| 2 | The release email arrives, subject starting `[Production]`, sender name not saying UAT | Lutan's inbox |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-11-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan,
  the two items above, after the production deploy

Manual verification by: pending: Lutan, the `/releases` page and the release email after deploy

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links this plan instead
- [ ] Handed to the production release manager — n/a: the release manager wrote it

Result: pass with accepted defects
