# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Trial shelters, second half: the sample-row registry and sample set, the two wipes, the seven-day notice |
| Backlog item | `docs/backlog.md` → `#sndpt` |
| Branch / worktree | `claude/trial-shelters-wipes` @ `C:\Development\Animal_Shelter_trial-shelters-wipes` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3009` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-11-29 |
| Carries a migration? | yes (`0452_trial_sample_rows.sql`) |
| Tested at SHA | `7bf0f4436` (gates); test deploy built from `9d1cb6540` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a registry of the rows the sample seeder writes, the sample set, two wipes that read that one list in opposite directions (each with export first, a dry run naming every row and a refusal of every shelter but the named trial), and a soft-expiry mail to the product administrators that never skips silently
- [x] Files/areas touched listed: `supabase/migrations/0452_trial_sample_rows.sql`, `supabase/harness/trial_sample_rows.sql`, `scripts/trial-sample.mjs`, `scripts/trial-wipe.mjs`, `scripts/lib/{trial-shelter,trial-sample-content,keep-and-clear}.mjs`, `scripts/reset-test-data.mjs` (imports the moved keep list; refusal untouched), `scripts/lib/shelter-export.mjs` + `docs/tenancy-shared-tables-registry.json` (export fault fixes), `worker/trial-notice.mjs` + test, `worker/index.mjs`, `src/lib/status/scheduled-jobs.ts`, `scripts/lib/scheduled-jobs.mjs`, `scripts/check-production.test.mjs`, the two service-role registries
- [x] Cards affected identified: none. No card, policy or page changes; the registry is reachable by no login; `is_trial` and the new column are read only by operator scripts and the Worker (harnesses below). Admin and the signed-out public are unaffected
- [x] Out of scope written down (decision file): how a trial visitor signs in (needs Lutan's decision); clearing `audit_log` on reuse; Drive files; console buttons for the wipes; Lutan's production presses

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (it brought in the drive-mirror stream's merge)
- [x] `node scripts/gates.mjs` — the first run failed `test` on `check-production.test.mjs` (it hard-coded 4 expected Worker writers; this branch adds a fifth). Fixed to read the list's length; that file then passed 10/10. The full re-run is below

```
=== gates: typecheck exited 0 after 7s
=== gates: lint exited 0 after 143s
=== gates: test exited 0 after 36s
=== gates: build exited 0 after 45s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one (`check-migration-numbers.mjs`: ok, 0452 against highest 0451)
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (only 0452 pending)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed (ok)
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`create table if not exists`, `add column if not exists`)
- [x] Existing rows still read correctly after the change (shelters gains a nullable column; the console and `product_admin_shelters()` unchanged)
- [x] Constraints and defaults exercised in a `begin; … rollback;` harness: `supabase/harness/trial_sample_rows.sql` asserts anon and authenticated hold no right on the registry, RLS is on with no policy, and no policy, function or view reads the registry or `trial_notice_sent_for` (HARNESS OK); `supabase/harness/shelter_trial_flag.sql` re-run: no policy or other function reads `is_trial` (HARNESS OK)
- [x] Down-migration stated in the file header (drop the table, drop the column)
- [x] Production apply plan stated: `0452` applies with the release that carries this PR, before the Worker deploy (the Worker reads `trial_notice_sent_for`); additive

## 4. Functional checks

- [x] Happy path works end to end, on dev against `trial-wipe-proof`: seed (51 rows recorded) → reuse wipe applied (removed exactly the user's 4 rows; 8 sample animals and 51 registry rows stayed) → sample wipe applied (removed exactly 47 sample content rows; the user's cat in a sample cattery stayed; sample zone and enclosures kept and listed)
- [x] Data persists — every result read back from the database after the commit
- [x] Create / edit / delete all exercised: seed (create), set-null link cleared on a kept donation (edit), both deletes
- [x] Empty state: a seed into a shelter that holds content refuses and names the tables; a wipe of an unseeded shelter refuses
- [x] Invalid input is rejected with a readable message: `lanna` (refused by name), `test-shelter-2` (not a trial key), no mode, `--apply` without `--confirm`/`--export-dir`, a re-seed, a wrong `--confirm` (3 against 4: export taken, transaction rolled back, 9 residents still there), a failed export (twice), a NO ACTION reference into the sample (named, nothing ran)
- [x] Boundary cases: notice unit tests cover none due / due / already mailed for this date / date moved (re-arms) / mail off / no recipient / every send refused / no database settings (8 tests, `worker/trial-notice.test.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | no page or control added | n/a: no app surface |
| any card | `trial_sample_rows` | no table right | harness: none held |
| signed out | `trial_sample_rows` | no table right | harness: none held |

- [ ] Every login above tested — n/a: no page, route or control was added; access to the one new table is proved by the harness for anon and authenticated
- [ ] A login that should not have access is blocked server-side — n/a: covered by the harness (no grant to anon or authenticated, RLS on, no policy)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page added
- [ ] Manual updated — n/a: operator scripts and a mail to the product administrators; no shelter-facing screen
- [ ] Translatable strings go through the translation path — n/a: no UI strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] Nearest neighbours still work: `reset-test-data.mjs` still refuses UAT (`--env uat` → refused) after its keep list moved; `check-scheduled-jobs` judges every Worker stage (now including `runTrialNotice`: sends mail, skips a closed shelter); `check-hard-coded-security` prints `no coded security outside the Admin bypass`; `check-service-role-sites`: every service-role call recorded
- [x] Shared lib touched (`shelter-export.mjs`) exercised by running the real export three times through the wipe (179.7 KB encrypted file each)
- [x] Nothing merged from `main` during `sync` was broken (gates after sync)

## 7. Documentation

- [ ] Backlog item ticked — n/a: not every DONE WHEN clause is true (Lutan's production presses and his sign-in answer are open); the item's title and tail were rewritten on the `backlog` branch to say so, retagged `waiting:lutan` with a proof line
- [x] Non-obvious design choices in `docs/decisions/2026-11-29-trial-shelters-wipes.md`
- [x] `README.md` still accurate (no section describes the trial tooling; the decision files are its record)
- [ ] **Release notes.** n/a: nothing a user can see works yet — the trial shelters do not exist on production until Lutan's presses, and the notice only mails on an environment with mail on; release-note truth rule
- [x] Commit messages say why, not just what
- [x] Claims measured: every proof line above was read back from the database or a tool's output

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test: `node scripts/deploy.mjs --env test` (plan first; no other deploy running), version `f9794335-2493-4b11-9be9-6d55327ff3f3`
- [x] Smoke-tested on the deployed test Worker: its 14:15 UTC cron tick recorded `trial-expiry` as `failed, 1 trial(s) past their end date NOT notified (trial-wipe-proof): mail is off here, RELEASE_MAIL_ENV is "", not UAT or Production` in `scheduled_writer_runs` — the never-silent path, read back from the database. Sending cannot be proved on test (mail is off there by design); it is covered by the unit tests and left for manual verification. The proof shelter was then archived so test stops reporting it
- [ ] Timezone-sensitive behaviour proved — n/a: the notice compares instants (`trial_ends_at <= now`); the end date is stored as 23:59:59 UTC by the first half, and the unit tests use fixed instants
- [ ] Boundary assertions cover both edges — n/a: the one boundary (ends_at equal to now counts as due; sent_for equal to ends_at counts as mailed) is covered by the unit tests on both sides
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed

### Deploy safety

- [ ] Production project ref read from the deploy line — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added; the notice uses `RELEASE_MAIL` and the service key already there

### Migration ordering

- [x] Both a migration and code that reads it: yes — apply `0452` to production BEFORE the Worker deploy
- [ ] `apply-migrations.mjs --env production --dry-run` clean — deferred: release manager
- [ ] Destructive migration backup — n/a: additive
- [x] Apply plan stated: `0452` on `dbkodyyxxhtygxcxmfcu`, before the Worker deploy

### Rollback

- [x] Rollback: the Worker stage is removed by redeploying the previous build; `0452` is additive and can stay. It does not undo a wipe: a committed wipe is recovered only from its export

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | `shelter-export.mjs` refused on every database (`platform_content` unregistered; 0448/0450's front-door blank-shelter rows) | fixed |
| 2 | low | `check-production.test.mjs` hard-coded the number of Worker writers | fixed |
| 3 | medium | On test, every cron run since 11:30 UTC stops before finishing its heartbeat (dies late in the run, around the translations step); pre-existing, not this branch | deferred to backlog (`#trcrn`); my stage runs before the point where it dies, as its recorded row shows |
| 4 | — | Both wipes keep `audit_log`; a reused sandpit's next Admin could read the last customer's history | accepted: Lutan's ruling, on the backlog item |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The trial-ended email reads well in a real inbox (it can only send where mail is on: UAT or production) | the product administrator's inbox, first real trial end |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the first real trial-ended email

Manual verification by: pending: the trial-ended email in a real inbox

### Result

- [ ] Open defects are either fixed or explicitly accepted above — pending: defect 3 is another area's, filed
- [ ] Checklist pasted into the PR — pending: at PR creation
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
