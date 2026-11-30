# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Trial shelters, third part: retire a used sandpit, the reuse wipe disconnects Drive and calendar, replace at conversion |
| Backlog item | `docs/backlog.md` → `#sndpt` |
| Branch / worktree | `claude/trial-sandpit-retire` @ `C:\Development\Animal_Shelter_trial-sandpit-retire` |
| Dev server | `next dev --port 3003` with `DEV_SHELTER_ID=""` and `PLATFORM_HOST=localhost` (platform mode, for the console) |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-11-30 |
| Carries a migration? | yes (`0453_trial_retire_and_replace.sql`, `0454_trial_retire_reads_its_own_rows.sql`) |
| Tested at SHA | `166ed3379` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a finished sandpit is archived and a fresh one takes its address, the reuse wipe clears the Drive and calendar wiring, and converting a trial creates its replacement in the same press
- [x] Files/areas touched listed: `supabase/migrations/0453_*.sql`, `0454_*.sql`, `supabase/harness/trial_retire.sql`, `scripts/trial-wipe.mjs`, `scripts/trial-sample.mjs`, `scripts/lib/trial-shelter.mjs`, `src/app/platform/actions.ts`, `src/app/platform/ProductAdminPanel.tsx`, `src/lib/i18n/dictionaries/{en,th}.ts`, `docs/hard-coded-security-registry.json`, the decision file, `docs/backlog.md`
- [x] Cards affected identified: none. Both presses sit inside the console's `canWrite` and ask the product-admin aal2 gate (outside the card system by Lutan's 2026-11-18 decision); nothing reads `is_trial` or a role key to decide access (harness and `check-hard-coded-security`)
- [x] Out of scope written down (decision file): the no-password sign-in press for answer (d); the reuse wipe clearing `site_content` whole; Lutan's production presses

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs` — output pasted in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration numbers are one above the highest on `main`, in sequence (`check-migration-numbers.mjs --base origin/main`: ok, 0453 and 0454 against 0452)
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed (ok for each)
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] Files are re-runnable (`create or replace`)
- [x] Existing rows still read correctly after the change (functions only; no table or column changed)
- [x] Exercised in a `begin; … rollback;` harness: `supabase/harness/trial_retire.sql`, calling both presses as an authenticated login from a request naming no shelter. It failed against `0453` (*old sandpit still has an address*) and passes against `0454`
- [x] Down-migration stated in each file header
- [x] Production apply plan stated: both apply with the release, before the app deploy that calls them; additive

## 4. Functional checks

- [x] Happy path, driven in headless Chrome as a product administrator at aal2: Retire on `trial-7` → `trial-7` archived, no address; `trial-8` fresh trial holding `trial-7.proof.invalid`, with an Admin role; Convert on `trial-8` → no longer a trial and keeps its address; `trial-9` a trial at `trial-9.proof.invalid`, marked to attach. Each read back from the database
- [x] Data persists — read back after each press
- [x] Create / edit / delete all exercised: shelters and roles created, flags edited, address rows moved, credential rows deleted by the reuse wipe
- [x] Empty state: convert of a trial with no trial-shaped address makes the replacement with no address and says so (seen on dev)
- [x] Invalid input is rejected: retire/convert with no claims, at aal1, on a non-trial shelter, and a second retire, all refused (harness); a reuse wipe with `--confirm 2` against a real count of 1 rolled back with the Drive and calendar wiring intact
- [x] Boundary cases: the next key counts archived shelters, so a retired key is never reused (harness: `trial-<n+1>`, `trial-<n+2>`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator at aal2 | `/platform` Close tab, Convert and Retire | presses work | pass (driven) |
| product administrator at aal1 | the two functions | refused | pass (harness) |
| any card, not a product administrator | the two functions | refused | pass (harness: no claims refused; the gate is `is_product_admin()`) |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (the database functions refuse)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page added
- [ ] Manual updated — n/a: product-administrator console only; no shelter-facing screen
- [x] Translatable strings go through the translation path (English and Thai dictionaries)
- [ ] Mobile viewport — n/a: two buttons added beside an existing one in a wrapping row; not driven on mobile
- [ ] Browser console clean — n/a: driven headless; each press showed its own message and its rows read back
- [ ] Network clean — n/a: driven headless; each server action answered ok

## 6. Regression

- [x] Nearest neighbours still work: `trial-sample.mjs` seeds a console-made sandpit (51 rows on `trial-9`); the keeping wipe is unchanged; `check-hard-coded-security`: no coded security outside the Admin bypass
- [x] Shared lib touched (`trial-shelter.mjs`, comment only) exercised through both scripts
- [x] Nothing merged from `main` during `sync` was broken (nothing came in)

## 7. Documentation

- [ ] Backlog item ticked — n/a: his production presses, the attach token and the sign-in press are still open; the title was rewritten to say only that
- [x] Non-obvious design choices in `docs/decisions/2026-11-30-trial-sandpit-retire.md`
- [x] `README.md` still accurate (it does not describe the trial tooling)
- [ ] **Release notes.** n/a: nothing a user can see works until Lutan creates the sandpits on production; release-note truth rule
- [x] Commit messages say why, not just what
- [x] Claims measured: every proof line was read back from the database or a tool's output

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: nothing here runs in the Worker; the console was driven on `next dev` against the dev database the test site uses
- [ ] Smoke-tested on the deployed build — n/a: as above
- [ ] Timezone-sensitive behaviour proved — n/a: no dates computed
- [ ] Boundary assertions cover both edges — n/a: no date boundary
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed

### Deploy safety

- [ ] Production project ref read from the deploy line — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added; the existing `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` is optional and absent everywhere

### Migration ordering

- [x] Both a migration and code that reads it: yes — apply `0453` and `0454` to production before the app deploy
- [ ] `apply-migrations.mjs --env production --dry-run` clean — deferred: release manager
- [ ] Destructive migration backup — n/a: additive
- [x] Apply plan stated: `0453`, `0454` on `dbkodyyxxhtygxcxmfcu`, before the deploy

### Rollback

- [x] Rollback: redeploy the previous build; the functions can stay. A retire is undone by reopening the archived shelter on the console and moving the address back

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | `0453` read the trial's addresses before scoping to it: Retire moved no address, Convert found none | fixed (`0454`; harness now calls as an authenticated login) |
| 2 | high | `trial-sample.mjs` refused every shelter set up with Seed defaults (`site_content`) | fixed |
| 3 | low | Retire's message was hidden in the card it closed | fixed (opens the fresh sandpit) |
| 4 | low | Convert quoted the attach button's "nothing was recorded" when no token | fixed |
| 5 | low | The reuse wipe clears `site_content` whole | deferred: for the planner to file, only if reuse is ever used |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Convert and Retire buttons and their messages read well on the console | production console, first real trial end |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan, on the production console

Manual verification by: pending: Lutan, at the first real trial end

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: at PR creation
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
