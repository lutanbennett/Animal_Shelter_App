# Test plan — cut release 0.52.0

## Header

| | |
|---|---|
| Feature | Cut `0.52.0` — a MAJOR release, so **the release email goes out**, on Lutan's instruction of 2026-12-02 |
| Backlog item | `docs/backlog.md` → n/a: a release cut closes no backlog item of its own |
| Branch / worktree | `claude/cut-release-0-52-0` @ `C:\Development\Animal_Shelter_cut-release-0-52-0` |
| Dev server | not started — the cut changes data (`src/lib/releases.ts`), a JSON register and documents; the gates build it and the deploy sections exercise it |
| PR | opened from this branch |
| Tested by / date | Claude (release manager), 2026-12-02 |
| Carries a migration? | no — the cut carries none. **The release carries seven**, `0456`–`0462`, each merged in its own PR |
| Tested at SHA | `e1f9b8b373ba7e60c5f4eaf208ca952f3796d55a` — this PR's merge commit, used as `--ref` for all three Pi builds. **The production Worker was built from `6156113ca`**, one documents-only commit later (the planner's handover merged mid-release); the diff between them over every path a deploy bakes is **empty**, and the record shows the command |

## 1. Scope and risk

### What this release is: 39 PRs, ten notes, seven migrations, and no `wrangler.jsonc` change at all

The range is `b6b040336..HEAD` — PRs **#1956 to #1994**, thirty-nine of them, enumerated by
`node scripts/release-prs.mjs` (**exit 0, read from the command and not through a pipe**; 32 from
git, 7 resolved from GitHub because they were squash-merged, 46 added migration/test-plan files
checked against the list). **Forty test plans were read for this cut** — the 39 PRs' own plus
`cut-release-0-51-0.md`, which this range also touches.

**It is the largest release so far by PR count**, ahead of `0.51.0`'s 33.

**The release email is the reason this one is `major`.** Lutan asked for it in those words: *"Let's
do a major release with email make note of gaps in testing"*. That answers the one question the
runbook reserves for him, and the second half of it is section *Test gaps* below. The standing fact
goes with it: **the mail reaches one person, him** — the production list is three addresses and the
relay refuses two.

### The risk this release carries, and the unusually good news is that it is not a var

```
No wrangler.jsonc var changed since b6b040336.
```

`node scripts/check-wrangler-var-steps.mjs --base b6b040336` exits 0 with nothing to name, so
**nothing in this release goes live at a Pi build** and `0.49.2`'s `#flrwh` shape — a var applied at
the Pi build while the procedure guards the Worker deploy — **cannot occur at all**. Measured, not
assumed.

The real risk is the seven migrations, and it is ordinary: **none creates a table and none rewrites
a row.** `0456` inserts a card, an activity and its grants (`on conflict … do update`, no delete
from `role_permissions`); `0457`, `0458`, `0460` and `0462` are function definitions and an owner
change; `0459` and `0461` add a nullable column and a check constraint. So no before-picture of a
rewritten table is owed, and the role tables are not recomputed.

### The gates that stop a release were all green

- `check-deployed-hosts.mjs` — **exit 0 on production, UAT and dev**, every deployed address holding
  both a `shelter_hosts` row and an `/auth/callback` entry. This was red on test and UAT at
  `0.50.0`, was closed before `0.51.0`, and has stayed closed.
- `check-dev-aal2-absent.mjs` — exit 0 on production and UAT, six static proofs each plus a live
  read that neither project holds a `dev-signin-*` login.
- `check-release-order.mjs --worker-deployed 7e7907a30` — exit 0 both directions on production and
  UAT, `none pending, nothing to prove (1 registered)`.
- `check-credential-expiry.mjs` — exit 0, **eleven token slots across the three environment files**,
  every one `active no expiry`, nothing lapsing inside 42 days.

- [x] Change is described in one sentence, and it matches what the backlog item asked for — move
  `unreleased` into a new `0.52.0` entry dated 2026-12-02 with `major: true`, set `package.json` to
  match, add the one note this release owes, and register the advisory the audit step found
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`,
  `docs/advisory-register.json`, `docs/decisions/2026-12-02-ws-pong-dos-advisory-not-reachable.md`
  and this plan. The release's own content is in the thirty-nine PRs' own plans
- [x] Cards affected identified — **none by the cut.** The release adds one card,
  `sign_in_settings` (`0456`), which is the card system working as designed and not a change to how
  it works; the product-console work is gated by `is_product_admin()` plus aal2 inside each function
  body, which is the product-administrator exception and not a card. Admin is untouched; the
  signed-out public is untouched
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised —
  `STATUS_READ_TOKEN` on the production Worker, the Azure registration behind the hidden Microsoft
  sign-in button, the production public site still locked to visitors (`#pl7aq`), Cooper's photograph
  on production, the UPS root daemon's installation, the `ws` `overrides` bump (`#wsovr`), and the
  18 `pending:` manual verifications in *Test gaps* below. **A release cuts what the build gave it**;
  none of these is done here

### What a user will notice: ten notes, seven of them `admin: true`

**Two are plain strings, for everybody.** The CooperJaidee product site has a new **Questions** page
answering what a shelter asks before it gets in touch — how people sign in, where records and photos
are kept, backups, languages, and what happens if a shelter leaves — in English and Thai. And signed
in on that site, the top of the page now has **a way back in**: *Open the console* for product
administrators, *My shelters* for anyone who works at a shelter.

**One is card-tagged** (`sign_in_settings`): Settings → Sign-in buttons lets a shelter choose which
buttons its login page shows — Google, Microsoft or both — and will not let you hide the button you
signed in with yourself.

**Seven are `admin: true`:** the Receipt numbers form stays available after setup so the name and
address printed on receipts can be corrected; every Setting-up step offers its own control instead
of only the first outstanding one; Platform → Content marks lines no page shows any more as
uneditable; a closed shelter can have its stored Google connection cleared; each shelter has a *Show
every sign-in button* control; a shelter's public website reads in plain words; and **the one this
cut added** — a Google Calendar sign-in that stops working now mails the shelter's admins once, and
once again when it recovers.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a: the worktree was created from `origin/main` minutes
  before the cut by `worktree.mjs new`, and no commit landed on `main` between the two
- [x] `node scripts/cut-release.mjs 0.52.0 2026-12-02 major --verify --base <built base>` — **all 17
  assertions passed**, including `nothing invented (note count equal) [10 vs 10]` and `every note
  carried across character-identical, with its role tags, same order`
- [x] **`--base` was built by hand, and why is recorded here rather than re-derived.** This cut
  **adds one note**, so `origin/main:src/lib/releases.ts` stops being the pre-cut state and two
  count assertions fail on a count that is correct — the trap the runbook names after `0.44.3`,
  `0.45.0` and `0.51.0`. The base is `origin/main`'s file **plus exactly the one note added**, which
  is the only base against which the nine carried notes and the new one are both asserted rather
  than waved through. It was fetched with `MSYS_NO_PATHCONV=1 git show`, because this shell mangles
  a dotted path after a colon
- [x] **The one added note is the deferred-note rule working, not an invention.** `#1976`
  (`dead-calendar-token`) wrote its release-notes line `n/a: Admins would notice the mail, but only
  after 0459 is applied to production and the Worker is deployed, which is Lutan's; the note belongs
  with that release`. **This release applies `0459` to production and deploys the Worker**, so the
  step closes here and the note is owed here — the same shape as #882 at `0.39.5` and #1950 at
  `0.51.0`
- [x] **The mail proof, both halves — and on a major release it is the presence that matters.**
  `mail PRESENCE: majorReleasesSince(previous) is exactly the new version [["0.52.0"]]` **and**
  `control: from further back, an older major release is still found [0.51.0 in ["0.52.0","0.51.0"]]`.
  Without the control, a function answering "everything is major" would satisfy the first line
- [x] `node scripts/check-deferred-notes.mjs b6b040336 HEAD` — **40 plans, 11 to judge, 19 to skim**,
  and every one of the eleven is answered in the cut's own `--deferred-reviewed` string rather than
  left in a chat. One is owed and added (above); **one is HALF closed and is the judgement worth
  reading** — `backup-tile-truth` needs *this* production Pi release **and** the first 03:00 run
  after it, and `checkBackup` falls back to Drive while no status file exists, so an Admin sees no
  change until tonight and **the note is owed by the NEXT release**. The other nine owe nothing: the
  step is still open (Cooper's photograph on production, the locked public site, the LINE id,
  Lutan's Drive dry run, the UPS daemon), the change is invisible to every audience
  (`deploy-reserved-address`, `offboarding-answers`, `plan-day-list-turn-boundary`), or the app half
  landed in this same release and wrote the note itself (`receipts-read-schema`)
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-test-plan.mjs --base origin/main` — run the way CI runs it, and clean
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`:**

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 57s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 229s
=== gates: test — npm test
=== gates: test exited 0 after 44s
=== gates: build — npm run build
=== gates: build exited 0 after 208s
gates: typecheck=0 lint=0 test=0 build=0
```

- [x] CI green on the PR (runs the same four gates, among its other checks) — **all 19 checks green
  on `40ce53e59`**, read with `gh run view <id> --json status,conclusion,headSha` and its `headSha`
  confirmed equal to the pushed head, so the green run is this commit's and not an older one.
  **`audit` ran for real** rather than `skipped`, because the cut changes `package.json`

### The audit step found a new high advisory, and it is the one thing in this cut that is not bookkeeping

- [x] `npm run audit:prod` — **exit 1**, and read rather than waved past: one high advisory not
  previously assessed, **GHSA-37g9-w4hg-h9qr, `ws`, memory exhaustion DoS via unbounded automatic
  pong responses**, `ws >=8.0.0 <8.23.0`, installed copy `ws@8.21.0`. No PR in this release brought
  it in; the advisory is newer than the lockfile, the same shape as `cross-spawn` the day before
- [x] **Reachability assessed, not assumed, and written down** —
  `docs/decisions/2026-12-02-ws-pong-dos-advisory-not-reachable.md`. `ws` arrives only through
  `@opennextjs/cloudflare > wrangler > miniflare`; miniflare is Cloudflare's **local** Workers
  simulator; the deployed Worker runs on Cloudflare's own `workerd` and production is served by the
  Pi under `next start`; `deploy.mjs` calls `wrangler` only for `deploy`, `versions` and `secret`,
  never `dev`; and nothing in `src/` or `worker/` imports `ws`. **The residual is stated rather than
  hidden:** `scripts/translation-bakeoff.mjs` runs `wrangler dev` on loopback for the length of a
  bakeoff, so a local `ws` server does exist while a person is running it
- [x] **Registered with checkable claims, not with "we looked once"** —
  `docs/advisory-register.json` gains an `accepted` entry whose `mustStayAbsent` pattern fails the
  check if any `import` of `ws`, or any `wrangler dev` / `unstable_dev` / `miniflare` reference,
  appears in `src/` or `worker/`; `scripts/` is excluded on purpose and the reason is in the entry.
  `mustBeAbsentFromBuild` looks for `miniflare` in the built Worker bundle, so CI prints *not
  checked* and **the release's own build is where it bites**. `reviewBy` is 2027-03-02
- [x] `npm run audit:register` after the entry — **exit 0**, `2 high/critical advisories, all
  registered and still unreachable`, and the patterns did not match, which is itself the proof that
  nothing deployed touches `ws`
- [x] **The fix was NOT taken, and that is a decision rather than an omission.** The only fix npm
  offers is `wrangler@3.107.3`, a major **downgrade** of the whole Cloudflare deploy chain, which
  `CLAUDE.md` forbids by name. An `overrides` bump to `ws ^8.23.0` is the real fix, belongs in its
  own stream with its own gates, and is on the backlog as **`#wsovr`** — *not in this release*,
  because a release ships what is already on `main`

## 3. Schema and data

The cut carries no migration. The release carries seven, `0456`–`0462`, each applied to dev in its
own PR before merge; what follows is the production and UAT apply, which is the release manager's.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
  — `release-prs.mjs` checked 46 added migration/test-plan files against the PR list and exited 0,
  and no PR is open
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — dev `463 applied, 0
  pending`; production and UAT each `456 applied, 7 pending`, the same seven, with `Applied here, no
  file on origin/main: 0`
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — run against **UAT and production**
  immediately before the apply. **Six of the seven passed and `0458` FAILED on both**, which is
  expected and not a stop: it runs `alter function … product_admin_clear_shelter_google(uuid) owner
  to rls_definer` on a function `0457` creates, and the dry-run rolls each file back before the next
  one runs. The script says so itself (*"NOT a fault … expected to apply"*). **All seven then applied
  cleanly**

- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — all seven,
  by their own PRs
- [x] File is re-runnable — each of the seven states it in its own header
- [x] Existing rows still read correctly after the change — proved on dev by each PR's own plan; none
  of the seven rewrites a row
- [x] **Constraints and defaults exercised against real rows** — in each schema PR's own plan
  (`0461`'s check constraint and `0462`'s issued-receipt rule are the two with real assertions);
  not re-run here, because re-running them proves nothing the cut changed
- [x] Down-migration written, or the reason one is not needed is stated — each file carries a
  `TO UNDO` line in its header; all seven are additive or replace a function
- [x] Production apply plan stated for the release manager — **all seven to production and to UAT,
  from the main checkout, after this PR merges and `main` is pulled, and before any Worker or Pi
  deploy.** UAT first as the rehearsal, production second, as `0.51.0` did

### The tenancy catalogue will read `1 stale` before the apply, and that is predicted here on purpose

Under `--strict --tenant-role rls_definer`, **before** the apply:

- production: `0 flagged (0 views, 0 functions, 0 tables missing definer_all), 18 allowed by name, 1 stale`, the stale entry naming `function:public.product_admin_clear_shelter_google` as *no such API object any more* — exit 1
- UAT: identical
- **dev, where `0457` is already applied: `0 flagged, 18 allowed by name, 0 stale`** — which is the whole diagnosis

**It is the pending `0457`, not a drop.** That function is created by `0457` and is already named in
the allow-list (`scripts/lib/tenancy-catalogue.mjs`), so the entry resolves on dev and not on the two
environments that have yet to apply it. This is `0.51.0`'s `trial_sample_rows` shape exactly, as a
function rather than a table, and the handover predicted it would recur.

- [x] **The prediction, so the after-reading confirms it rather than explaining it:** after the
  apply, production and UAT each read **`0 flagged, 18 allowed by name, 0 stale`** — identical to
  dev today. Any other reading is a finding

## 4. Functional checks

- [ ] Happy path works end to end — n/a: the cut's "happy path" is the release page rendering the new
  entry, which the gates' build and the 17 cut assertions cover, and the deploy sections verify on
  three live sites
- [ ] Data persists — reload the page and the change is still there — n/a: the entry is source data in
  `src/lib/releases.ts`, not a stored row; there is nothing to persist
- [ ] Create / edit / delete all exercised — n/a: a release entry is written once by the cut and never
  edited or deleted
- [ ] Empty state renders sensibly — n/a: `unreleased` being empty after a cut **is** the empty state,
  and assertion 6 (`unreleased is empty after the cut [0]`) asserts it
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: the cut writes data, not input, and there is no form. **`cut-release.mjs` refuses before writing** on an empty `unreleased`, a missing anchor or an unanswered deferred-note candidate, which is that property for this tool

  unanswered deferred-note candidate, which is that property for this tool
- [ ] Boundary cases checked — n/a: the one boundary a cut has is version ordering, asserted by
  `releases are in compareVersions order, newest first` and `version is newer than the previous
  release [0.51.0 -> 0.52.0]`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/releases` | every note, the seven `admin: true` ones included | n/a: not driven for the cut — see below |
| exactly `sign_in_settings` | `/releases` | the card-tagged sign-in-buttons note, plus the untagged ones | n/a: not driven for the cut |
| exactly `residents_record` | `/releases` | the two untagged notes only; neither the admin ones nor the sign-in one | n/a: not driven for the cut |
| signed out | `/releases` | the construction gate on production (`#pl7aq`); no notes | n/a: not driven for the cut |

- [ ] Every login above tested — n/a: **the cut changes no access rule, no page and no control.**
  Which audience sees which note is `noteAdmin()` and `noteCards()`, unchanged by this PR and covered
  by their own unit tests in the `test` gate. Driving four logins to re-read a filter the cut did not
  touch would be theatre; **what nobody has done is read the rendered page at all, and that is
  recorded as a gap below rather than dressed up here**
- [x] A login that should not have access is blocked server-side — n/a by the same reasoning: no
  server check changed. The release's own access changes are `0456`'s card and `0457`/`0458`'s
  product-administrator gate, each proved in its own PR's plan

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: not touched by the cut
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: not touched by the cut; a release entry is not a
  manual topic
- [ ] Translatable strings go through the translation path — n/a: release notes are English source
  data and are not translated (`#y1dqu` tracks Thai wording for the pages, not for `/releases`)
- [ ] Mobile viewport (375px) — n/a: no layout changed. **Not the same as saying `/releases` reads
  well on a phone, which nobody has checked** — see *Test gaps*
- [ ] Browser console clean — n/a: no client code changed by the cut
- [ ] Network clean — n/a: no request path changed by the cut

## 6. Regression

- [x] The pages nearest the change still work — the `build` gate compiles every page that reads
  `releases.ts` (`/releases`, `/api/releases/current`, the Worker bundle), and the `test` gate's
  release-note tests passed
- [x] Any shared file touched checked from a second, unrelated page — `src/lib/releases.ts` is read by
  `scripts/deploy.mjs` under Node's type stripping and bundled into the Worker; **the deploy's own
  refusal is the runtime proof** (it refuses while `unreleased` has lines or `package.json`
  disagrees), and it is exercised for real three times in the deploy sections
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged; the
  branch was cut from `origin/main` and `main` has not moved since

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: a release cut closes no
  item. **The follow-up it found went on the `backlog` branch**, correctly: `#wsovr`, the `ws`
  `overrides` bump
- [x] Non-obvious design choices added as a new file in `docs/decisions/` —
  `2026-12-02-ws-pong-dos-advisory-not-reachable.md`, which is the only judgement in this cut that a
  later reader could not re-derive
- [x] `README.md` still accurate — unchanged; it names no version
- [ ] **Release notes.** — n/a: a cut PR publishes the notes other PRs wrote and EMPTIES `unreleased` by design, so a tick here would be a claim the diff contradicts. The one note this cut added is the deferred note #1976 owes, recorded in section 2


  owes**, recorded in section 2
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned.** Every figure in
  this plan is pasted from a command's own output: the PR count and range from `release-prs.mjs`, the
  pending migrations from `--status` on each project, the three catalogue readings from
  `check-tenancy-catalogue.mjs`, the advisory and its `fixAvailable` from `npm audit --json`, and the
  token list from `check-credential-expiry.mjs`

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time —
  `e1f9b8b373ba7e60c5f4eaf208ca952f3796d55a`, the tip of `main` when the three Pi builds ran.
  **`main` then moved one commit** (the planner's handover, documents only) before Lutan's Worker
  deploy, and that is recorded rather than smoothed over

- [x] Deployed SHA matches the tested SHA — read from each deploy's own line. **All three Pis
  report `e1f9b8b373…` on `/api/version`, the tested commit.** The three Worker deploys read
  `(e1f9b8b37)` for test and UAT and **`(6156113ca)` for production**, because `main` had moved and
  `deploy.mjs` refuses production while the checkout is behind. **Not a mismatch, and measured:**
  `git diff --stat e1f9b8b37..6156113ca` over `src/ worker/ public/ package.json package-lock.json
  next.config.ts wrangler.jsonc supabase/` is **empty**, so nothing a deploy can bake differs

### On the deployed build

- [x] Deployed to test — `deploy.mjs --env test --no-mail` from the main checkout:
  `test → Supabase project qxkmhwybjggxvsfxsxbd (e1f9b8b37)`, `Server Actions key ecc41837fc0b`,
  `Current Version ID: e18274fa-814c-4459-9b8a-8c26b0b49fef`. UAT followed:
  `fsjagxmxjosauwmxwype`, key `cdeca9cbc4de`, version `13902cfc-c9c9-4eed-b8ea-d229cfa92d1f`
- [x] Smoke-tested on `test.lannacare.org` — `/api/version` and `/api/releases/current` both
  answering `0.52.0`, and the same pair read on `uat.lannacare.org` and on **all four production
  hosts**. **The two endpoints are answered by different things** — the application and the Worker
  bundle — so their agreeing is what proves the Worker carries the release too
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — n/a: the cut's only
  date is the entry's own `2026-12-02`, a label rendered as written and never compared with "today";
  nothing in it derives a date
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no boundary or band
  here. The one ordering property is asserted by the cut's own `compareVersions` assertion
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block, the
  three catalogue readings, the wrangler-var line and the audit figures are all verbatim
- [x] Public pages re-checked after a cache purge — `purge-cache.mjs --env production` purged
  **both zones** (`lannacareforanimals.org` + `www.`, `cooperjaidee.org` + `www.`) and read each
  back `HTTP 200, 96670 bytes (CF MISS)`. **Four hosts, one byte count, every one a miss.** Test and
  UAT were purged the same way earlier

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` line read and the ref **matches production** —
  `deploy: production → Supabase project dbkodyyxxhtygxcxmfcu (6156113ca)`, read from Lutan's own
  `tee`'d log (UTF-16, so `tr -d '\0'` first). **`dbkodyyxxhtygxcxmfcu` is production**, not dev's
  `qxkmhwybjggxvsfxsxbd` or UAT's `fsjagxmxjosauwmxwype`. Also in that log:
  `wrangler auth: API token from .env.deploy.production`, and **no `DNS-RETRY` line and no error**

- [x] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output —
  **`removed 23 env var(s)` on all three Worker deploys**, the same 23 names in each and unchanged
  since `0.49.1`. This is the figure that moves if a secret starts reaching the Worker bundle
- [x] Any new secret/env var exists in the production Cloudflare environment — **none is added by
  this release.** `check-wrangler-var-steps.mjs` found no var changed at all, and
  `STATUS_READ_TOKEN`, which four earlier PRs still wait on, is **not** added here and is named as
  out of scope above

### Migration ordering

- [x] **Does this PR contain both a migration and code that reads it?** No — the cut carries no
  migration. Across the release the halves were deliberately separated: `0459` merged as #1974
  before its reader #1976, `0461` as #1990, `0456`'s app half with its own card. **The release-order
  guard proved both directions anyway**, exit 0 on production and UAT
- [x] `node scripts/apply-migrations.mjs --env production --dry-run` run — immediately before the
  apply, **with `0458` failing as section 3 explains and the other six clean**. Then applied:
  `463 applied, 0 pending`, `463 file(s), 463 applied row(s)`, **zero drift in both directions**,
  and `assert-schema.mjs` printed *holds every migration this commit carries* **before the first Pi
  build started**

- [x] For a **destructive or rewriting** migration only: a production backup exists and is fresh —
  n/a: none of the seven is destructive or rewriting. Four define functions, one changes an owner,
  one adds a nullable column, one adds a check constraint; `0456`'s inserts are `on conflict … do
  update` and delete nothing
- [x] Apply plan stated — **all seven, to UAT then production, from the main checkout, after the
  merge and the pull, before any Worker or Pi deploy**, with `--status` read back as `0 pending` and
  the catalogue re-read against the prediction in section 3

### Rollback

- [x] Rollback position stated, **including what it does not cover** —
  `./scripts/pi/deploy-pi.sh --ref b6b040336` on each Pi clone rebuilds `0.51.0`;
  `npx wrangler rollback --env production` reverts only the Worker fallback. **Neither reverts a
  migration and neither unsends the email.** The seven are safe to leave: `0456` adds a card,
  activity and grants and deletes nothing; `0457`, `0460` and `0462` define or replace functions;
  `0458` changes one owner; `0459` adds a nullable column; `0461` adds a check constraint that
  existing rows satisfy. Nothing rewrites a row, so there is nothing to restore — **but the email
  cannot be recalled, which is the one irreversible step in this release.**

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high (advisory), low (exposure) | **GHSA-37g9-w4hg-h9qr, `ws`, high** — the release audit failed on an advisory nobody had assessed | **Assessed, registered and recorded**: not reachable from anything deployed (decision file + register entry with checkable patterns). The real fix is an `overrides` bump, **deferred to the backlog as `#wsovr`**, because the only fix npm offers is a major downgrade of the deploy chain |
| 2 | low | The tenancy catalogue reads **`1 stale`** on production and UAT before the apply, exit 1 under `--strict` | **Not a defect, and predicted before it was run.** The named function is created by the pending `0457`; dev, where `0457` is applied, reads `0 stale`. Section 3 states the expected after-reading |
| 3 | low | **18 of the 40 test plans end `Manual verification by: pending:`** | **Accepted on Lutan's instruction**, given with the release itself (*"make note of gaps in testing"*). Itemised in *Test gaps* below, and no note promises any of it works |
| 4 | low | Dev's sign-in redirect allow-list still carries `https://cooperjaidee.org/auth/callback` and `https://lannacare.org/auth/callback` — production addresses on the dev project | **Accepted, not a stop.** `check-deployed-hosts.mjs` exits 0 (it checks that every deployed address *has* an entry, not that no extra one exists), and `site_url` was corrected at `0.51.0` (`#dvsit`). An extra allow-list entry widens where a dev sign-in may be sent back to; worth tidying, not worth holding a release |

## Test gaps

**Lutan asked for this by name.** Of the 40 plans read for this cut, **18 end
`Manual verification by: pending:`** — none is a failure, and each is something nobody has looked at
yet.

| Plan | What is outstanding |
|---|---|
| `backlog-page-name-first` | Lutan to look at the new rows, and at the page on a phone |
| `backup-tile-truth` | The Daily backup tile on production, after this release **and** one 03:00 run |
| `bakeoff-exit-code` | One production `--reading` run from the main checkout |
| `console-way-back` | The link on a phone, after this deploy |
| `cooper-page-content` | Lutan reads the page once his photograph is uploaded on production |
| `dead-calendar-token` | The planner runs `calendar-cron` on production and records which row is dead |
| `drive-move-production` | Lutan's production dry run, step 3 of `docs/drive-move-production-run.md` |
| `home-page-two-things` | The wording, English and Thai, and the page at phone width |
| `linefooter-qr` | A phone scan, once the Director has entered the shelter's LINE id |
| `plan-day-list-turn-boundary` | The next `/plan-day` run — this session read the old wording, so it cannot prove the new one |
| `product-faq` | Lutan to read the page on a phone, in both languages |
| `product-site-findable` | The console marker and the new description |
| `receipt-series-correct` | A product administrator with two-step, items 1 and 2 of that plan |
| `receipts-form-always` | The two items under its *Left for manual verification* |
| `receipts-step-shows` | The console on a deployed build, with a product-admin login and two-step |
| `shelter-providers-app` | A person to look at the page on a phone, and at two shelters once Microsoft is on |
| `translation-model-bakeoff` | Lutan's production run and the managers' marking |
| `ups-shutdown` | Installing the service, and the two things only a real power cut can show |

**What the pattern says, which matters more than the count.** Five wait on **a phone or a person
reading wording** — `/releases` itself, the product FAQ, the home page, the backlog page, the
sign-in buttons page. Four wait on **a production run only Lutan can start** (the Drive move, the
bakeoff reading, Cooper's photograph, the LINE id). Three wait on **a product-admin login with
two-step**, which Claude does not have. Two wait on **the real world** — a power cut, a 03:00 job.
Two wait on **a second shelter or Microsoft being on**. One waits on **the next `/plan-day`**.

**Nothing in this release promises any of it works.** Every one of those PRs wrote its
release-notes line `n/a` with the outstanding step named, which is the release-note truth rule doing
its job across eighteen plans at once — the reason the ten notes that *did* ship are all things a
reader can see today.

**Three gaps carried from earlier releases are still open, and one reading would close two of
them:** `0.50.0`'s eight notes and `0.51.0`'s fourteen have **never been read on a rendered
`/releases` page**, and this release adds ten more. **One sitting with the page, as Admin and as an
ordinary login, closes all three.** Separately, **the four System status tiles added at `0.51.0`
have still not been seen on production by anyone**, and four PRs' visible effect still waits on
`STATUS_READ_TOKEN`.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **The ten new notes on a rendered page**, as Admin and as an ordinary login — the first reading of `/releases` since `0.49.3`, which also closes `0.50.0`'s eight and `0.51.0`'s fourteen | `/releases` on production, signed in |
| 2 | That the release email reads correctly to its one recipient — subject starting `[Production]`, sender *CooperJaidee Production*, and the ten notes legible in it | Lutan's inbox |
| 3 | `/releases` at phone width | A real phone |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the three items above; the list is not empty, so only the person who looked may tick it

Manual verification by: pending: the three items above — nobody has read a rendered `/releases` page since `0.49.3`, and nobody has looked at it at phone width. **Item 2's mechanical half IS checked and recorded in the release record** (the mail arrived, `[Production]` subject, sender *CooperJaidee Production*, one recipient, all ten notes legible in the body); what is outstanding is a person judging that it reads well. **Only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-02
