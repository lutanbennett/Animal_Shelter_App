# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Cut release `0.53.1` — **minor, and it MAILS NOBODY**, on Lutan's instruction *"Let's do a minor release no email, take note of any test gaps"* |
| Backlog item | `docs/backlog.md` → n/a: a release cut closes no backlog item; it publishes what streams already merged |
| Branch / worktree | `claude/cut-release-0-53-1` @ `C:\Development\Animal_Shelter_cut-release-0-53-1` |
| Dev server | n/a: the cut changes release data and `package.json`; there is no page behaviour to drive |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-05 |
| Carries a migration? | no — **the release carries six** (`0476`–`0481`), all six pending on production and on UAT, all six already applied to dev; the apply plan is in section 8 |
| Tested at SHA | `f99189574` — the tree the gates ran against, committed as the cut itself; every later commit on this branch is this plan and nothing else |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — move the seven notes in `unreleased` into a new `0.53.1` entry dated 2026-12-05 with `major: false`, empty `unreleased`, set `package.json` to match
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed **by the cut**. Of the seven notes, one is `admin: true`, two are tagged `website`, one `approve_product_translations`, and three are plain strings. One note is *about* a new card (`approve_product_translations`, from `0477`), but the cut neither creates nor grants it
- [x] Anything explicitly **out of scope** written down — **no note was added to `unreleased` before this cut**, so the seven are exactly what the streams wrote. **No repair, tidy-up or owed item was built here** (`0.41.1`'s rule: a release ships the commits already on `main` and writes none). Three things found and deliberately left: the **Send Email hook is not registered** on production or UAT (measured, section 4); **`docs/release-procedure.md:804`** still points at a `.env.local` the production Pi clone does not have (`#rbenv`, filed for the planner); and **dev's sign-in redirect allow-list still carries two production addresses**, now fourth release running

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-53-1` branched from `origin/main` at `80a672f31` and exited 0
- [x] `node scripts/worktree.mjs sync` — needed, because `main` moved by one commit while the pre-deploy checks ran (`518ed5c24`, *"Backlog: adopters cannot find the update portal (#adupd)"*). **It touches `docs/backlog.md` and `docs/backlog-names.json` only**, so it carries no code and no note, and the 22-PR list and the seven notes both stand
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, every exit code `0`.** Written to a file and read back, never piped through `tail`, which is the trap `0.52.1` hit three times:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 47s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 83s
=== gates: test — npm test
=== gates: test exited 0 after 61s
=== gates: build — npm run build
=== gates: build exited 0 after 206s
gates: typecheck=0 lint=0 test=0 build=0
```

- [x] `node scripts/check-release-guards.mjs` — **exit 0, every assertion `ok`**, including that an unreleased note refuses a deploy and that *could not ask* is a refusal for `assert-schema`
- [x] `node scripts/cut-release.mjs 0.53.1 2026-12-05 minor --verify` — **all 17 assertions passed**, pasted in section 4. **The default `origin/main` base was correct here and was not improvised**: the runbook's base-building step applies only when the cut *adds* a note, and this cut added none, so `[7 vs 7]` is the honest count
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real on this PR because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: **this PR carries no migration.** The release carries six, `0476`–`0481`, and they are the release manager's apply, recorded in section 8. Their consumer headers were read rather than assumed:

| File | `-- consumer:` says | Shipped in this release? |
|---|---|---|
| `0476_platform_content_translations.sql` | `src/lib/site/product-content.ts`, `src/app/platform/content/actions.ts` | yes (#2072/#2076) |
| `0477_approve_platform_translation.sql` | the translations screens, `permissions/cards.ts`, `catalogue.ts` | yes (#2076) |
| `0478_platform_translation_refusal_keys.sql` | translations actions, `i18n/dictionaries/{en,th}.ts` | yes |
| `0479_document_uploads.sql` | *"none yet — the upload centre's app half, a later batch"* | **yes, and the header is now out of date** — that later batch is #2082/#2087, in THIS release |
| `0480_document_uploads_policies_by_card.sql` | same as `0479` | **same correction** |
| `0481_hero_words.sql` | `site/content.ts`, `app/page.tsx`, the Website form and actions | yes (#2084) |

- [x] **So every one of the six has code in this release that reads it, and all six must be applied BEFORE any deploy.** `0479`/`0480`'s headers were written expecting a later release and the app half landed in the same one; that is a stale header, not a loose end, and it changes nothing about the order
- [x] `node scripts/check-release-order.mjs --worker-deployed c6c9becde` — **`ok, both directions checked`** on **test, production and UAT**: nothing must follow the Worker and nothing must precede it

## 4. Functional checks

- [x] **The absence of mail is asserted with a control, not inferred from `major: false`.** This is his instruction's one irreversible half, so it is proved the way `0.52.1` proved it and `0.53.0` proved the mirror:

```
ok   new entry's major flag matches  [false]
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.53.0 in ["0.53.0"]]
```

  A function that answered *nothing* would satisfy the absence on its own; the control is what makes the empty array mean something.

- [x] **All 17 `--verify` assertions passed**, unedited:

```
ok   new entry is the newest and has the requested version  [0.53.1]
ok   new entry has the requested date  [2026-12-05]
ok   new entry's major flag matches  [false]
ok   new entry has a title
ok   version is newer than the previous release  [0.53.0 -> 0.53.1]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [7 vs 7]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.53.1]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.53.1 / root 0.53.1 / package.json 0.53.1]
ok   no [object Object] or undefined in the entry
ok   mail ABSENCE: majorReleasesSince(previous) is empty  [[]]
ok   control: from further back, an older major release is still found  [0.53.0 in ["0.53.0"]]

all 17 assertions passed
```

- [x] **Five deferred-note candidates were each answered, and two were MEASURED rather than taken from their plans.** `check-deferred-notes.mjs` named five; `cut-release.mjs` refuses to write while any is unanswered, and the durable answers are here because the flag is a gate rather than a record:

| Candidate | Its stated reason | Decided |
|---|---|---|
| `auth-mail-hook` (#2073) | the Send Email hook is not registered and its two Worker secrets are not set | **Step still OPEN — measured today, not read off the plan.** `GET /v1/projects/<ref>/config/auth` answers `hook_send_email_enabled = false` with no hook URI on **both** production (`dbkodyyxxhtygxcxmfcu`) and UAT (`fsjagxmxjosauwmxwype`). No note; it goes in the PR that registers the hook |
| `signin-link-any-browser` (#2074) | the link only works once that same hook is registered | **Same open step, same measurement.** No note |
| `fix-rbdoc-pointer` (#2068) | nobody using the app can see a runbook or a record | **Permanent `n/a`.** No user, Admin or product-administrator surface exists for it, now or later |
| `record-0-53-0` (#2066) | internal record and handover | **Permanent `n/a`**, same reasoning |
| `trial-host-actions` (#2085) | *"not live until the production Worker deploy"* | **This was the one live question, because this release IS that deploy.** Decided no note anyway: **no trial shelter exists on production** (`0.53.0`'s record, *What this record cannot say*), so nobody can notice a Server Action fix on a host class with no shelter behind it. A note is owed by whichever release first has a shelter behind a trial host |

- [x] **The release-notes line on this plan is `n/a`, and that is the honest state** — a cut's purpose is to *empty* `unreleased`, so a tick is a claim the diff contradicts (the runbook's standing correction, which has cost two releases already)
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes seven notes the streams wrote and adds none of its own; `unreleased` is emptied, not gained

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, no nav entry, no manual topic and no dictionary. The seven notes' own Thai is each stream's, not the cut's
- [x] **Note audiences were read, because a wrong tag hides a note from the people it is for** — one `admin: true` (the questions page), two `cards: ["website"]` (the logo, the headline), one `cards: ["approve_product_translations"]` (the product-site translation queue), three plain strings (the Add a file button, the lab/visit reports, the My-shelters sign-in). **No note is tagged `roles`**, which is closed to new notes

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates. No behaviour is reachable from the cut that the assertions do not read
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2 — one worktree and one PR per release)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The five deferred-note decisions are recorded in section 4 and carried into the release record, which is where the next release manager looks

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line

### On the deployed build

- [ ] Deployed to test — deferred: release manager, `deploy.mjs --env test`
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager, `/api/version` and `/api/releases/current` on all six hosts
- [ ] Timezone-sensitive behaviour proved — n/a: a release cut derives no date from the clock; the entry's date is an argument passed to the script and asserted by `--verify`
- [ ] Boundary or banding change — n/a: no threshold, band or rounding rule here. The one boundary is the version bump, asserted in section 4
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the assertion block, the gates block and the hook reading are verbatim
- [ ] Public pages re-checked after a cache purge — deferred: release manager, after the Pi builds and `purge-cache.mjs`. **Production's `PUBLIC_SITE` is `open` since 2026-11-25**, so each shelter's own console Website setting decides whether its pages are public — which matters here because **two of the seven notes are about public pages** (the shelter's own logo, and the home-page headline)

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, unchanged since `0.49.1`; a different figure means a secret has started reaching the Worker bundle
- [x] Any new secret/env var exists in the production Cloudflare environment — **no new secret in this release.** `check-wrangler-var-steps.mjs --base c6c9becde` prints *No wrangler.jsonc var changed since c6c9becde*, so **nothing in this release goes live at a Pi build** and `0.49.2`'s `#flrwh` shape cannot occur — **fourth release running with no var change.** `check-credential-expiry.mjs` exits 0 across all three environment files, every token `active no expiry`, nothing lapsing inside 42 days

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No — this PR carries no migration. For the release: **all six have a consumer shipped in this release** (section 3), so **the apply must precede every deploy**. `check-release-order.mjs --worker-deployed c6c9becde` prints *ok, both directions* for test, production and UAT: nothing must follow the Worker and nothing must precede it
- [ ] `--env production --dry-run` run and clean — deferred: release manager. **Expect exactly ONE dry-run failure, `0480`, and apply anyway.** Each file is dry-run in its own `begin … rollback`, so a file depending on an earlier *pending* file fails on something a real apply would have committed — the runbook's documented artefact (`0076_shelter_friends.sql`, 2026-09-24), and the trap is that a red dry-run normally means *do not apply*. **Which files that is was read, not guessed:** only `0480` references a table a pending file creates (`document_uploads`, from `0479`). `0477` inserts into `permission_activities`, `card_grants` and `card_features`, all existing; `0478` uses `create or replace function` and updates the existing `public.translations`. **So `0477` and `0478` are expected to PASS, and a failure in either is a REAL finding, not an artefact to wave past.** Report which it was either way
- [ ] Destructive or rewriting migration — pending: release manager to confirm. **Read today: none of the six rewrites existing rows.** `0481` adds nullable text columns (its own header states the undo), `0476`/`0479` add tables, `0477`/`0480` add functions and policies, `0478` adds dictionary keys. **The newest production dump is `lannacare-production-2026-12-02T1034Z.dump.age`, 15 kept** — written 2026-12-02, so a fresh backup exists either way
- [x] Apply plan stated — `0476`–`0481`, to **UAT first as the rehearsal and production second**, from the main checkout, **before any Pi build and before any Worker deploy**, then `--status` read back as `0 pending` and `assert-schema.mjs` printing `holds every migration` on each

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref c6c9becde` on each of the three Pi clones rebuilds `0.53.0`; `npx wrangler rollback --env production` reverts only the Worker fallback. **Neither reverts a migration.** All six of this release's migrations are additive, so there is nothing to restore and no `TO UNDO` to run. **And unlike `0.53.0`, there is no email to unsend** — which is the whole of the difference his instruction made

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | **none — a reading that looks like a fault** | **`npm run audit:prod` exits 1 with *7 vulnerabilities (3 moderate, 4 high)*, and the release is still clean** | **Measured, not waved past.** `npm run audit:register` **exits 0**: *1 high/critical advisory, all registered and still unreachable* — `GHSA-5j98-mcp5-4vw2` (`glob` CLI command injection), **the same single registered advisory as `0.52.1` and `0.53.0`**, with `ws` still absent from the tree. The raw figure counts the `glob`/`minimatch`/`terser` chain per dependent. **The register check is the one that judges; `audit:prod`'s exit code alone would have stopped a clean release** |
| 2 | **low — carried, FOURTH release running** | Dev's sign-in redirect allow-list still carries `https://lannacare.org/auth/callback` and `https://cooperjaidee.org/auth/callback` — production addresses on the dev project | **Accepted, unchanged.** Read again today in `check-deployed-hosts.mjs`'s output, which exits 0 because it checks that every deployed address *has* an entry, not that no extra one exists. Worth tidying while someone is in that dashboard; not worth holding a release |
| 3 | **low — a stale header, not a loose end** | **`0479` and `0480` say `-- consumer: none yet (… a later batch)`, and that later batch is in THIS release** (#2082/#2087) | **Found by reading the headers rather than trusting them, and deliberately NOT fixed here** — editing an applied migration's header is out-of-scope work on a release branch (`0.41.1`). It changes nothing operationally: both must be applied before the deploy either way, which section 8 states. Worth a one-line correction by whoever next touches those files |
| 4 | **low — carried, measured today** | **The Send Email hook is registered on neither production nor UAT**, so the emailed sign-in link and the auth-mail sender name are still invisible to users two releases after their code shipped | **Accepted and recorded, not held for.** `hook_send_email_enabled = false`, no hook URI, on both projects. Both PRs wrote their release-notes line `n/a` naming this step, so **nothing is over-promised** — but it is a dashboard registration plus two Worker secrets, and it is Lutan's hands |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **The seven notes read correctly on a rendered page** — as Admin (one is `admin: true`), as a login holding `website` (two notes), as one holding `approve_product_translations` (one note), and as an ordinary login (who should see only the three plain strings). **This now covers 57 unread notes** — `0.50.0`'s 8, `0.51.0`'s 14, `0.52.0`'s 10, `0.52.1`'s 6, `0.53.0`'s 12 and this release's 7. **The last reading was `0.49.3`, six releases ago, and one sitting still closes all of it.** `0.53.0` narrowed it to the per-audience filtering by reading its twelve in the delivered mail; **this release cannot even do that, because it sends no mail**, so all seven are unread anywhere | `/releases` on production |
| 2 | **`/releases` at phone width** — nobody has looked since `0.49.3` | `/releases`, 375px |
| 3 | **A shelter's own logo on its public home page, sign-in screens, staff header and meme watermark**, and that a shelter with no logo uploaded shows the CooperJaidee mark and never another shelter's. Its plan leaves *"upload a logo on a second shelter at `/admin/website` and read `/` and `/login` back"* | production, `/admin/website` then `/` and `/login` |
| 4 | **One real blood-work PDF filed through the new Add a file button**, from a resident's own screen, and a clinic visit report filed on a chosen visit. Its plan asks for exactly this and nothing else | production, a resident's screen |
| 5 | **The floating Add a file button offers only the kinds the login's cards allow**, and does not appear at all for a login that can file nothing | production, as two different logins |
| 6 | **The home-page headline boxes** — the line above the headline, the place line and the big headline, each in English and Thai, with a blank box falling back to the standard wording in that language | production, Website → Contact |
| 7 | **Choosing a shelter from My shelters goes straight in, with no second sign-in** | production, `/my` |
| 8 | **The product site's questions page edited from the product console** — change a question and answer, add one, move one, take one off — and its Thai drafted and approved on Management → Translations | `cooperjaidee.org` console, as a product administrator |
| 9 | **A Thai reader on the new public-page labels** — `public-pages-data-driven` ends `pending: Thai label wording needs a Thai reader`, and no Claude session can close that | production public pages, Thai |
| 10 | **The four System status tiles added at `0.51.0` have still not been seen on production** — **fifth release running** | Settings → System status, production |
| 11 | **Four PRs' visible effect still waits on `STATUS_READ_TOKEN`** on the production Worker. Each wrote its note `n/a` for that reason, so nothing is over-promised; the effect stays unseen | production Worker secret |
| 12 | **The Send Email hook, registered** (defect 4) — until it is, the emailed sign-in link and the auth-mail sender name are code-only on production and UAT | Supabase dashboard, both projects — Lutan's hands |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-05

### Manual verification

Manual verification by: pending: the twelve items above. Items 1 and 2 are the oldest gap in the pile and are now **six releases and 57 notes** deep — and this release, sending no mail, adds seven notes that are unread *anywhere* rather than merely unread on the page. Items 3 to 8 are this release's own seven notes, each needing a person at a screen. Item 9 needs a Thai reader. Items 10 and 11 are carried. Item 12 is Lutan's hands in a dashboard. **Only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-05
