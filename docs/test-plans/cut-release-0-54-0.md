# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Cut release `0.54.0` — **MAJOR, and it MAILS**, on Lutan's instruction *"lets do a major release, email to be sent and take note of gaps in test"* |
| Backlog item | `docs/backlog.md` → n/a: a release cut closes no backlog item; it publishes what streams already merged |
| Branch / worktree | `claude/cut-release-0-54-0` @ `C:\Development\Animal_Shelter_cut-release-0-54-0` |
| Dev server | n/a: the cut changes release data and `package.json`; there is no page behaviour to drive |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-06 |
| Carries a migration? | no — **the release carries ten** (`0482`–`0491`), all ten pending on production and on UAT, all ten already applied to dev; the apply plan is in section 8 |
| Tested at SHA | `b9e03be61` — the tree the gates ran against, committed as the cut itself; every later commit on this branch is this plan and nothing else |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — move the eleven notes in `unreleased` into a new `0.54.0` entry dated 2026-12-06 with `major: true`, empty `unreleased`, set `package.json` to match
- [x] Files/areas touched listed — `src/lib/releases.ts`, `package.json`, `package-lock.json`, and this plan. Nothing under `src/app/`, `worker/` or `supabase/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed **by the cut**. Of the eleven notes, three are `admin: true`, one is tagged `cards: ["website"]`, one `cards: ["adoption_news"]`, and six are plain strings — counted from the cut file, not from the note texts. Two notes are *about* new console presses and one about a new card's inbox, but the cut neither creates nor grants anything
- [x] Anything explicitly **out of scope** written down — **no note was added to `unreleased` before this cut**, so the eleven are exactly what the streams wrote. **No repair, tidy-up or owed item was built here** (`0.41.1`'s rule: a release ships the commits already on `main` and writes none). Four things found and deliberately left, each in *Defects found*: **`0482`'s consumer header is stale** and its app half is in this release; the **Send Email hook is registered on neither production nor UAT** (measured today, not read off a plan); **dev's sign-in redirect allow-list still carries two production addresses**, fifth release running; and the **`translations-unlisted` CI scanner's multi-column blind spot** from `0.53.1`, which this release does not close

## 2. Automated gates

- [x] `node scripts/worktree.mjs new cut-release-0-54-0` branched from `origin/main` at `6f40ab492` and exited 0
- [x] `node scripts/worktree.mjs sync` — **not needed: `main` did not move while the pre-deploy checks ran.** `origin/main` and `origin/backlog` are level in both directions (`0`/`0`), checked after the daily fold-in
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, every exit code `0`.** Written to a file and read back, never piped through `tail`:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 67s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 120s
=== gates: test — npm test
=== gates: test exited 0 after 68s
=== gates: build — npm run build
=== gates: build exited 0 after 187s
gates: typecheck=0 lint=0 test=0 build=0
```

- [x] `node scripts/check-release-guards.mjs` — **exit 0, every assertion `ok`**, including that an unreleased note refuses a deploy and that *could not ask* is a refusal for `assert-schema`
- [x] `node scripts/cut-release.mjs 0.54.0 2026-12-06 major --verify` — **all 17 assertions passed**, pasted in section 4. **The default `origin/main` base was correct here and was not improvised**: the runbook's base-building step applies only when the cut *adds* a note, and this cut added none, so `[11 vs 11]` is the honest count
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit. Merge-on-green applies, and `audit` runs for real on this PR because a cut always changes `package.json`

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: **this PR carries no migration.** The release carries ten, `0482`–`0491`, and they are the release manager's apply. Their consumer headers were **read rather than assumed**, and two of the readings changed an answer:

| File | `-- consumer:` says | Shipped in this release? |
|---|---|---|
| `0482_adoption_update_submissions.sql` | *"none yet. The app half (#adupd, stream adopter-update-form) …"* | **yes, and the header is STALE** — that stream is #2094, in THIS release, and five files under `src/` read the table |
| `0483_adoption_update_channel_website.sql` | `adoption-updates/options.ts`, `website-updates/actions.ts` | yes |
| `0484_shelter_own_words.sql` | `site/content.ts`, `app/page.tsx`, `PublicFooter.tsx`, `SitePageView.tsx`, the Website form and actions | yes |
| `0485_trial_sample_wipe_press.sql` | `platform/actions.ts`, `ProductAdminPanel.tsx`, `scripts/shelter-export.mjs` | yes |
| `0486_shelter_colour_scheme.sql` | `site/theme.ts`, `site/content.ts`, `app/layout.tsx`, the Website form and actions | yes |
| `0487_shelter_export_requests.sql` | `platform/actions.ts`, `ProductAdminPanel.tsx`, `scripts/pi/shelter-export-job.mjs` | yes |
| `0488_remove_shelter_press.sql` | `platform/actions.ts`, `ProductAdminPanel.tsx`, `scripts/remove-shelter.mjs` | yes |
| `0489_blood_test_due.sql` | `none` (with a write-time claim naming the report stream) | **no, and the header is RIGHT** — `grep` across `src/`, `worker/` and `scripts/` finds **nothing** reading `blood_test_next_due` |
| `0490_translations_per_language.sql` | `scripts/check-map-rooms.mjs` | yes (a script, not a page) |
| `0491_health_schedule_card.sql` | `permissions/catalogue.ts`, `permissions/cards.ts` | yes for the card; **nothing reads its `vaccination_due` view**, measured the same way |

- [x] **So nine of the ten have code in this release that reads them, and all ten must be applied BEFORE any deploy.** The two views nobody reads (`blood_test_next_due`, `vaccination_due`) are the measured proof that the health-report page does not exist yet — which is why its note is deferred rather than written (section 4)
- [x] `node scripts/check-release-order.mjs --worker-deployed 0396699a0` — **`ok, both directions checked`** on **production, test and UAT**: nothing must follow the Worker and nothing must precede it

## 4. Functional checks

- [x] **The mail is asserted as a PRESENCE with a control, not inferred from `major: true`.** This is his instruction's one irreversible half, so it is proved the way `0.53.0` proved it and `0.53.1` proved the mirror:

```
ok   new entry's major flag matches  [true]
ok   mail PRESENCE: majorReleasesSince(previous) is exactly the new version  [["0.54.0"]]
ok   control: from further back, an older major release is still found  [0.53.0 in ["0.54.0","0.53.0"]]
```

  A function that answered *everything* would satisfy the presence on its own; the control from further back is what makes the single-element array mean something.

- [x] **A major release currently mails ONE person, and that is stated rather than left to be discovered.** The shelter's own address (`lannacareforanimals@gmail.com`) is not on the production admin list and is expected to be skipped with `E_RECIPIENT_NOT_ALLOWED`, so *"mails every admin"* overstates the lever. **Lutan is the recipient.**
- [x] **THIS IS THE FIRST MAILING RELEASE SINCE `RELEASE_MAIL_ENV: "Production"` WAS SET (2026-11-06, `0.43.3`), SO IT IS THE PROOF FOR `#w4k9n` (e).** `0.42.0` and `0.43.0` went out titled *"[UAT] Lanna Care release …"* from *"Lanna Care UAT"*. The subject must start `[Production]` and the sender name must not say UAT; **if it still says UAT that is a fault to record, not a thing to explain away.** `wrangler.jsonc` was read today: production carries `RELEASE_MAIL_ENV: "Production"` and `RELEASE_MAIL_FROM: "releases@lannacareforanimals.org"`
- [x] **All 17 `--verify` assertions passed**, unedited:

```
ok   new entry is the newest and has the requested version  [0.54.0]
ok   new entry has the requested date  [2026-12-06]
ok   new entry's major flag matches  [true]
ok   new entry has a title
ok   version is newer than the previous release  [0.53.1 -> 0.54.0]
ok   unreleased is empty after the cut  [0]
ok   base unreleased was not empty
ok   every note carried across character-identical, with its role tags, same order
ok   nothing invented (note count equal)  [11 vs 11]
ok   every earlier entry present and unchanged
ok   releases are in compareVersions order, newest first
ok   latestRelease is the new entry
ok   package.json version equals the newest entry  [0.54.0]
ok   package-lock.json top-level and root-package versions equal package.json (the three agree)  [lock 0.54.0 / root 0.54.0 / package.json 0.54.0]
ok   no [object Object] or undefined in the entry
ok   mail PRESENCE: majorReleasesSince(previous) is exactly the new version  [["0.54.0"]]
ok   control: from further back, an older major release is still found  [0.53.0 in ["0.54.0","0.53.0"]]

all 17 assertions passed
```

- [x] **Six deferred-note candidates were each answered, and three were MEASURED rather than taken from their plans.** `check-deferred-notes.mjs` named six; `cut-release.mjs` refuses to write while any is unanswered, and the durable answers are here because the flag is a gate rather than a record:

| Candidate | Its stated reason | Decided |
|---|---|---|
| `blood-due-schema` (#2113) | no user-visible surface; *"the report half carries the note"* | **Step still OPEN — measured, not read off the plan.** Nothing in `src/`, `worker/` or `scripts/` reads `blood_test_next_due`, so the report page does not exist. `upcoming-health-report` is the *other* schema half, not the report. No note |
| `upcoming-health-report` (#2115) | the page the new card opens does not exist yet | **Same open step, measured the same way** — nothing reads `vaccination_due` either. **The card itself does appear in Who does what now**, and its own plan judged that too thin to promise a report nobody can open (the release-note truth rule). No note |
| `drive-to-platform` (#2117) | the user-visible figure came from *running* the script, and is wrong for a shelter | **Permanent `n/a` for this release.** The Drive-space tile's 400 GB is filed as `#shqta`; a note would promise a correct number the code does not yet produce, which is `#518`'s trap. The note belongs in the PR that closes `#shqta` |
| `product-site-drive-home` (#2122) | the production move is still outstanding | **Step still OPEN.** `#pdsit` was handed back; a visitor sees the same pictures either way. No note |
| `shelter-export-job` (#2104) | the Pi unit install is a manual step, still outstanding | **Step still OPEN.** Promising users a nightly export that is not installed would be false. No note; it goes in the PR that installs it |
| `record-0-53-1` (#2089) | internal record and handover | **Permanent `n/a`.** No user, Admin or product-administrator surface exists for it, now or later |

- [x] **The release-notes line on this plan is `n/a`, and that is the honest state** — a cut's purpose is to *empty* `unreleased`, so a tick is a claim the diff contradicts (the runbook's standing correction, which has cost two releases already)
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: the cut publishes eleven notes the streams wrote and adds none of its own; `unreleased` is emptied, not gained

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: the cut touches no page, no nav entry, no manual topic and no dictionary. The eleven notes' own Thai is each stream's, not the cut's
- [x] **Note audiences were read, because a wrong tag hides a note from the people it is for** — **three `admin: true`** (the console front door, the trial Wipe press, the closed-shelter Remove press), **one `cards: ["website"]`** (the colour schemes), **one `cards: ["adoption_news"]`** (the website-updates inbox), and **six plain strings** (the designed mail, the price on the product site, the Add a file kinds, the shelter own-words settings, the shared-page picture, and the public update form). Counted by reading the cut file rather than the note texts: 3 + 1 + 1 + 6 = 11, which matches `--verify`. **No note is tagged `roles`**, which is closed to new notes

## 6. Regression

- [x] `releases.ts` is data read by `/releases`, the release mail and `majorReleasesSince`; all three are covered by the 17 assertions and the four gates. **On a mailing release the mail path is live rather than dormant**, which is why the presence assertion has a control beside it
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This plan is the cut's record; the release record and the handover follow in this same worktree after the cut PR merges (paperwork rule 2 — one worktree and one PR per release)
- [ ] `docs/decisions/` entry — n/a: the cut makes no design choice. The six deferred-note decisions are recorded in section 4 and carried into the release record, which is where the next release manager looks

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of this branch at gates time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line

### On the deployed build

- [ ] Deployed to test — deferred: release manager, `deploy.mjs --env test`
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager, `/api/version` and `/api/releases/current` on all six hosts
- [ ] **The release mail arrived, and its title and sender read `[Production]`** — deferred: release manager, after Lutan's production Worker deploy. **Do not stop at `sent 1`**: that is the relay accepting it. `lannacareforanimals@gmail.com` skipped with `E_RECIPIENT_NOT_ALLOWED` is expected and is not a delivery failure
- [ ] Timezone-sensitive behaviour proved — n/a: a release cut derives no date from the clock; the entry's date is an argument passed to the script and asserted by `--verify`
- [ ] Boundary or banding change — n/a: no threshold, band or rounding rule here. The one boundary is the version bump, asserted in section 4
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the assertion block, the gates block and the hook reading are verbatim
- [ ] Public pages re-checked after a cache purge — deferred: release manager, after the Pi builds and `purge-cache.mjs`. **Production's `PUBLIC_SITE` is `open` since 2026-11-25, and Lanna's own console Website setting is NOT** — read signed out on 2026-12-05, when `lannacareforanimals.org` answered *"Our site is under construction"*. That matters here because **five of the eleven notes are about public pages** (the colour schemes, the footer words, the shared-page picture, the price page, and the public update form), so a signed-out visitor sees none of them until Lutan opens that setting

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s)` seen — deferred: release manager. **Predicted `23`**, unchanged since `0.49.1`; a different figure means a secret has started reaching the Worker bundle
- [x] Any new secret/env var exists in the production Cloudflare environment — **no new secret in this release.** `check-wrangler-var-steps.mjs --base 0396699a0` prints *No wrangler.jsonc var changed since 0396699a0*, so **nothing in this release goes live at a Pi build** and `0.49.2`'s `#flrwh` shape cannot occur — **fifth release running with no var change.** `check-credential-expiry.mjs` exits 0 across all three environment files, every token `active no expiry`, nothing lapsing inside 42 days

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No — this PR carries no migration. For the release: **nine of the ten have a consumer shipped in this release** (section 3), so **the apply must precede every deploy**. `check-release-order.mjs --worker-deployed 0396699a0` prints *ok, both directions* for production, test and UAT
- [x] `--env production --dry-run` run and clean — **and the prediction this line carried WAS WRONG. CORRECTED 2026-12-06 by the release manager, after the dry run.** What it said: *"Expect ZERO dry-run failures, and this time that was MEASURED rather than reasoned."* What happened: **`0486_shelter_colour_scheme.sql` failed on BOTH databases** — `column "footer_name" does not exist`, at its line 73, inside the `public_site_content` view it recreates. **`0484` adds that column.** Each file is dry-run in its own `begin … rollback`, so a file depending on an earlier *pending* file fails on something a real apply would have committed, and the runner said so itself. All ten then applied `ok` on UAT and on production. **Why the prediction was wrong, which is the part worth keeping:** the grep behind it asked after cross-file references to **tables, views and functions** — `0483`'s mention of `0482`'s table inside a `comment on column` string, `0485`'s own `trial_export_log`, `0490`'s already-applied `translations` — and **never asked after COLUMNS**, so the one dependency in the release sat in the one category the method skipped. The method is still a grep; it must cover identifiers, not objects. **A dry-run failure is still a REAL finding until both files have been read, and must be read before applying**
- [x] Destructive or rewriting migration — **read today: none of the ten rewrites or deletes an existing row at apply time.** Four add columns or tables (`0482`, `0484`, `0486`, `0487`), three add functions and policies (`0485`, `0488`, `0491`), two drop and recreate a view (`0489`, `0491`), and `0483` swaps one CHECK constraint for a wider one. **`0490` deserved the closest reading and is still safe**: its `delete from translations` statements are inside the body of `queue_translations()` — runtime trigger behaviour, not an apply-time rewrite — and its new unique key `(table_name, row_id, column_name, target_lang)` is **strictly weaker** than the `(table_name, row_id, column_name)` it replaces, so no existing row can violate it, and the new constraint is added **before** the old one is dropped
- [x] Apply plan stated — `0482`–`0491`, to **UAT first as the rehearsal and production second**, from the main checkout, **before any Pi build and before any Worker deploy**, then `--status` read back as `0 pending` and `assert-schema.mjs` printing `holds every migration` on each

### Rollback

- [x] Rollback position stated, including what it does not cover — `./scripts/pi/deploy-pi.sh --ref 0396699a0` on each of the three Pi clones rebuilds `0.53.1`; `npx wrangler rollback --env production` reverts only the Worker fallback. **Neither reverts a migration**, and none of the ten needs reverting: all are additive or constraint-widening. **The email is the one thing that CANNOT be rolled back** — that is what makes this release's irreversible half his decision and not a judgement to make and mention

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | **none — a reading that looks like a fault** | **`npm run audit:prod` exits 1 with *7 vulnerabilities (3 moderate, 4 high)*, and the release is still clean** | **Measured, not waved past.** `npm run audit:register` **exits 0**: *1 high/critical advisory, all registered and still unreachable* — `GHSA-5j98-mcp5-4vw2` (`glob` CLI command injection), **the same single registered advisory as `0.52.1`, `0.53.0` and `0.53.1`**, with `ws` still absent from the tree. The raw figure counts the `glob`/`minimatch`/`terser` chain per dependent. **The register check is the one that judges; `audit:prod`'s exit code alone would have stopped a clean release** |
| 2 | **low — a stale header, and the SECOND release running** | **`0482` says `-- consumer: none yet. The app half (#adupd, stream adopter-update-form) …`, and that stream is #2094, in THIS release** — five files under `src/` read the table | **Found by reading the headers rather than trusting them, and deliberately NOT fixed here** — editing an applied migration's header is out-of-scope work on a release branch (`0.41.1`). It changes nothing operationally: `0482` must be applied before the deploy either way. **`0.53.1` recorded exactly this for `0479`/`0480`, so it is now a pattern rather than an incident**: a schema half written one batch before its app half, merged into the same release. Worth the planner's attention as a wording convention, not a one-off correction |
| 3 | **low — carried, FIFTH release running** | Dev's sign-in redirect allow-list still carries `https://lannacare.org/auth/callback` and `https://cooperjaidee.org/auth/callback` — production addresses on the dev project | **Accepted, unchanged.** Read again today in `check-deployed-hosts.mjs`'s output, which exits 0 because it checks that every deployed address *has* an entry, not that no extra one exists. Worth tidying while someone is in that dashboard; not worth holding a release |
| 4 | **low — carried, measured today on BOTH projects** | **The Send Email hook is registered on neither production nor UAT**, so the emailed sign-in link and the auth-mail sender name are still invisible to users three releases after their code shipped | **Accepted and recorded, not held for.** `hook_send_email_enabled = false` with no hook URI on production (`dbkodyyxxhtygxcxmfcu`) and on UAT (`fsjagxmxjosauwmxwype`) — and **UAT needed its own token to read, because it is on a second Supabase account; production's token answers `403` there.** Worth knowing: a session reading both with one token would record a false absence. It is a dashboard registration plus two Worker secrets, and it is Lutan's hands |
| 5 | **medium — carried from `0.53.1`, and not closed by this release** | **The blocking CI job `translations-unlisted` cannot see a `_th` column added by a multi-column `alter table`**, because its scanner requires the first `add column` after `alter table` to be the `_th` one | **Filed, not fixed — a release does not write code** (`0.41.1`). Named in `0.53.1`'s record as defect 2. **This release adds `0490`, which restructures `translations` itself**, so the live half's reading after the apply is worth more attention than usual, and it is section 8's post-apply step |

| 6 | **low — dev only, and the runner diagnoses it itself** | **Dev/test reads 493 applied rows against 492 files**: a row for `0482_shelter_own_words.sql`, which is `0484_shelter_own_words.sql` under its old number, left behind when the file was renumbered. (That name is a stale ROW, not a file in the tree, which is why `check-test-plan` warns that this plan names a migration that does not exist — the warning is correct and the plan is right.) `apply-migrations.mjs --status` says so unprompted — *"nothing is missing"* — and offers `--forget` | **Recorded, NOT acted on.** Nothing in the release depends on it, no deployed environment has it, and `--forget` mutates the migration ledger of the database every stream shares — so it is not a release manager’s call to make mid-release. **Written down here because it will read as drift at verification and must not be misread as a fault this release caused.** Worth one `--forget` by whoever next works on dev |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **The eleven notes read correctly on a rendered page** — as Admin (three are `admin: true`), as a login holding `website`, as one holding `adoption_news`, and as an ordinary login. **This now covers 68 unread notes** — `0.50.0`'s 8, `0.51.0`'s 14, `0.52.0`'s 10, `0.52.1`'s 6, `0.53.0`'s 12, `0.53.1`'s 7 and this release's 11. **The last reading was `0.49.3`, seven releases ago, and one sitting still closes all of it.** **This release can narrow it the way `0.53.0` did, because it MAILS**: reading the eleven in the delivered message closes everything except the per-audience filtering | `/releases` on production, and the delivered mail |
| 2 | **`/releases` at phone width** — nobody has looked since `0.49.3` | `/releases`, 375px |
| 3 | **The three colour schemes on a real public page** (Ocean, Meadow, Berry), and that a test site keeps its test colours | production, Website → Contact, then `/` |
| 4 | **A shelter's own footer name, browser-tab title and search description**, English and Thai, with a blank box falling back to the standard wording | production, Website settings |
| 5 | **The shared-page picture carries the shelter's own logo**, and the standard home wording names no town | production, share a page |
| 6 | **The public update form** — an adopter sends news and photos with no account, from the Adopt page and from an animal's own page, and **nothing appears on the website until somebody at the shelter has read it** | production public pages |
| 7 | **Operations → Updates from the website** — read one, choose the animal, press Attach to this animal, and tick the box to publish; and that a message from an unknown email address is held back and marked | production, as a login holding `adoption_news` |
| 8 | **The console front door** — no My shelters button beside Open the console, a Sign in here button on a shelter card that takes you straight in, and a You have access badge where the shelter is closed or has no address | `cooperjaidee.org` console, as a product administrator |
| 9 | **The trial Wipe press and the closed-shelter Remove press** — Count first, then the press, both needing aal2. Both plans end `pending:` on Lutan pressing them | platform console — Lutan's hands |
| 10 | **The designed mail** — a supplier order and a status alert read in Gmail, Outlook and on a phone, and still clear with images off. Its plan asks Lutan to paste the three auth templates | a real mailbox — Lutan's hands |
| 11 | **The price on the product site**, English and Thai, on About and in the Questions page. Its plan ends `pending:` on the Thai wording | `cooperjaidee.org` |
| 12 | **The Add a file button taking bills, utility and maintenance bills, stock receipts and photos** — its plan asks for a person using an old bill and photo control | production, a resident's screen |
| 13 | **A Thai reader** on the new public-page and front-door strings — `shelter-own-words` and `front-door-flag` both end `pending:` on exactly that, and no Claude session can close it | production public pages, Thai |
| 14 | **The four System status tiles added at `0.51.0`** — **still unseen, sixth release running** | Settings → System status, production |
| 15 | **The Send Email hook, registered** (defect 4) — until it is, the emailed sign-in link and the auth-mail sender name are code-only on production and UAT | Supabase dashboard, both projects — Lutan's hands |
| 16 | **Excel opening the two backlog workbooks**, and whether the 20 new descriptions read as he would put them | Lutan's machine |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-06

### Manual verification

Manual verification by: pending: the sixteen items above. Item 1 is the oldest gap in the pile and is now **seven releases and 68 notes** deep — but **this release mails, so reading the eleven in the delivered message narrows it**, which `0.53.1` could not do at all. Items 3 to 8, 11 and 12 are this release's own eleven notes, each needing a person at a screen. Items 9 and 10 are Lutan's hands on a console and a mailbox. Item 13 needs a Thai reader. Items 14 and 15 are carried. **Only the person who looked may tick this line**

### Result

Result: pass
