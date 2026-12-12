# Feature test plan

## Header

| | |
|---|---|
| Feature | The `0.56.0` release record and the handover after it |
| Backlog item | n/a: release paperwork, not a backlog item (`docs/release-procedure.md` §8 and paperwork rules 2–4) |
| Branch / worktree | `claude/cut-release-0-56-0` @ `C:\Development\Animal_Shelter_cut-release-0-56-0` (the cut's own worktree, reused per paperwork rule 2) |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch at gates time, cut from `eb2d4c5bd` |

## 1. Scope and risk

- [x] Change is described in one sentence — add `docs/releases/2026-12-11-0-56-0.md` and rewrite `docs/release-handover.md` as the delta after `0.56.0`
- [x] Files/areas touched listed — those two files and this plan. Nothing else; no code, no schema
- [ ] Cards affected identified — n/a: documents only
- [x] Anything explicitly **out of scope** written down — **the record describes a release that has already shipped and verified; it is not a gate.** Nothing in this PR changes what is live. **The shelter-logo-on-mail finding is NOT fixed here**, nor is the `#trxsh` reference, nor the `terser` advisory: a release writes no commits beyond its cut, and all three were handed to the Backlog session to file

## 2. Automated gates

- [x] `node scripts/gates.mjs` — **all four gates SKIPPED, exit 0, because only documents changed.** By design (paperwork rule 1), and **`skipped` is not a pass** — nothing was compiled, linted, tested or built, on purpose:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

**`--all` would force them.** It was not used: there is no code in this diff for them to judge, and the release's own code was gated on the cut (`typecheck=0 lint=0 test=0 build=0`).

- [x] `node scripts/check-release-handover.mjs` — **exit 0**, *the handover names 0.56.0*
- [x] `node scripts/worktree.mjs sync` run before the gates, so the branch carries `origin/main` including the backlog merge that landed after the hold was released
- [x] `node scripts/check-docs-only.mjs` — this PR is documents only, so CI gates everything except `test-plan` on it. **`audit` and the heavy jobs will read `skipped`, and `skipped` is not a pass**
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies, and the record PR is explicitly **not a gate**

## 3. Schema and data — *skip if no migration*

n/a: no migration, no data. The release's own seven (`0516`–`0522`) are applied to all three databases, with every recorded checksum matching, and are recorded in the file this PR adds.

## 4. Measurements

**Every figure in the record is a command's own output, and the record says so wherever something was read from a FILE rather than measured.** The places that matters:

- **`0520`'s plpgsql bodies** were read line by line to predict no dry-run failure — a reading of the file, stated as such, and then confirmed by both runs
- **`0519`'s check constraints** cannot fail on existing rows because the same statement defaults the columns to `null` — read in the file, not proved against rows
- **`0521`'s uniqueness** is proved by a clean apply **on production, which happened before the release** — the strongest evidence available, and the record says where it came from
- **`0520`'s before-picture could not be taken on production** and was taken on UAT instead; the record says so rather than omitting it

- [x] **The verification sweep was run across all eight hosts on BOTH endpoints** — `/api/version` (the app the Pi runs) and `/api/releases/current` (out of the Worker bundle). All eight answer `0.56.0` from SHA `eb2d4c5bd`, all eight served by `pi`
- [x] **The production deploy was confirmed from Cloudflare, not from "it finished"** — `wrangler deployments list --env production` reports `af32056b-1fd9-4927-9a0d-88a7f8f67a07` at **100%**, tag `v0.56.0`, matching the `Current Version ID` in Lutan's own log
- [x] **His log is UTF-16, so it was decoded before grepping** (`tr -d '\000'`); the byte-order mark `377 376` was read first
- [x] **The delivered release email was read in the inbox**, not inferred from `sent 1`: subject, sender name, and the HTML itself. **That is what closed one four-release gap and opened one finding** (record §*What "major, email to be sent" means here*)
- [x] `--drift` re-read on **production, UAT and dev** after the deploys — *No drift* on each

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: documents only
- [x] **The handover is a DELTA and within its ceiling** — **under the 150-line limit**. Anything durable was promoted or cited rather than recopied
- [x] **The test-gap themes are stated once each, not per plan** — Thai (three plans, four notes disclosing it in their own text) and the delivered email (two plans, now answered differently from each other)

## 6. Regression

- [x] Neither file is read by any code path. `docs/release-handover.md` is read by `check-release-handover.mjs`, which ran and exited 0
- [ ] Any other regression surface — n/a: two markdown files and this plan; no code path, route, query or setting is touched

## 7. Documentation

- [x] This PR **is** the documentation
- [ ] `docs/decisions/` entry — n/a: the record and handover are the durable record. The two judgements a future session needs — that reading a *delivered* mail is what finds a caller gap, and that a migration landing on production before its release costs the before-picture — are in the handover §1 and §2, where the next release manager looks
- [x] `README.md` still accurate — unchanged
- [x] Commit messages say why, not just what
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: a release record and a handover are internal documents; no shelter user, Admin or product administrator sees either
- [x] **Claims were measured, not reasoned** — and where a claim is a reading of a file rather than a measurement, §4 names it as such

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header
- [ ] Deployed SHA matches the tested SHA — n/a: documents only; nothing in this PR is deployed
- [x] **Deployed to test** — the release itself is on test, UAT and production and verified before this PR exists
- [x] **Smoke-tested** — eight hosts on both endpoints, all served by the Pi, both cache zones purged and byte-compared, three Server Actions key pairs matched within their environments, three asset checks with the exit code read per clone
- [x] **A release mail WAS expected and was delivered** — `sent 1, skipped 1`, the skip being the known `E_RECIPIENT_NOT_ALLOWED` on the shelter's own address. **Read in the inbox**, subject and sender both correct
- [ ] Timezone-sensitive behaviour — n/a: nothing in this PR reads a clock; the record's dates are the release's own
- [ ] Boundary or banding change — n/a: no threshold, limit or band exists in a document
- [x] **Evidence pasted into the record is the tool's actual output, unedited**
- [x] **Public pages re-checked after the cache purge** — both zones purged with exit 0, every one of the eight hosts re-fetched its stylesheet byte-identical to its own build, **all eight `CF MISS`** (the single-host `CF HIT` of the last two releases did not recur)

### Deploy safety

- [x] `deploy: production → Supabase project dbkodyyxxhtygxcxmfcu (eb2d4c5bd)` read in his decoded log
- [x] `strip-baked-env: removed 23 env var(s)` seen on **all three** deploys — the predicted figure
- [x] No new secret or env var; `--secrets` not needed, established by reading the Worker (23 secrets)

### Migration ordering — *skip if no migration*

n/a: this PR carries none. The release's ordering is in the record: `0522`'s consumer code ships in this release, so the apply preceded every build.

### Rollback

- [x] Rollback position stated, including what it does not cover — reverting this PR removes two documents and changes nothing that is live. **The release's own rollback position is in the record**: `./scripts/pi/deploy-pi.sh --ref d030dfa70` on each clone plus a Worker redeploy from that commit returns everything to `0.55.2`, and **it does not cover the seven migrations, nor the mail**

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **The shelter-logo-on-mail feature is unreached by every mail that is actually sent.** The delivered production mail carries the product mark; `deploy.mjs:657` and `worker/trial-notice.mjs:111` never call `chooseMailLogo`, and the only caller that would is dead for want of two Worker secrets | `scripts/deploy.mjs`, `worker/trial-notice.mjs` | **Found, not fixed. Filed with the Backlog session** with the measurement and two possible shapes. **Not a regression and no note is false.** `shelter-logo-mail-route`'s pending line is answered and **must not be ticked** |
| 2 | **Six of the release's seven migrations reached production before the release**, so the runbook's before-pictures could not be taken there | production's `schema_migrations` | **Accepted and recorded**, with the UAT before-picture taken instead and the cause named (a stream's own pre-production gate plus the runner applying every pending file) |
| 3 | **Three test plans name harness `.sql` files that were never committed** — a `check-test-plan.mjs` warning, not a failure. **Third release running** | `bills-edit-schema`, `suppliers-unique-name`, `record-0-55-2` | **Accepted, recorded, not fixed.** The migrations themselves are correct; filed as worth an item |
| 4 | **`docs/deferred-notes-settled.json`'s `since` is a commit, not a date, and nothing checks it** — advancing it would silently hide every older plan from future cuts | that file | **Caught before the commit and reverted by reading the committed file.** Recorded; worth a guard |
| 5 | **A new MODERATE advisory, `terser` 5.0.0–5.51.2** (sourcemap `sourcesContent`), build-time through `@node-minify/terser` | `npm run audit:prod` | **Accepted for this release and named rather than absorbed.** Not gated; **not assessed** — that is a stream's work |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| **A Thai speaker reading the new strings in four of the ten notes** | a Thai speaker | Nobody in the release can read them, and no release can close it |
| **Pressing Save & approve on a listed translation on production** | Lutan | Production sign-in is Google-only, so no session can sign in as a production user. **Six open rows are Lanna's own and should save; if one refuses, `#trsav` reopens** |
| **Reading the dry-run plan before `delete-stale-suppliers` deletes anything** | Lutan | It is the one genuinely destructive script in the range, and the check is his instruction column |
| Everything else behind sign-in — the VAT box, correct-and-void, meter readings, suburb pickers | Lutan | Claude has no account on `lannacareforanimals.org` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-12

### Manual verification

Manual verification by: pending: the four items above. All four are gaps Lutan asked to be told about rather than things this release could close; **only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass
