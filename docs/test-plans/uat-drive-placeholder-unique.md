# Feature test plan — uat-drive-placeholder-unique

## Header

| | |
|---|---|
| Feature | The UAT refresh's not-null Drive placeholder is built **per row**, so a `unique` Drive id column stops colliding and a refresh stops dying at `memes` |
| Backlog item | `docs/backlog.md` → `#uatrf` (Refresh UAT from production). **No task was added**: the fault was found on the console by Lutan on 2026-12-22 and he chose the fix in chat; `CLAUDE.md` forbids writing to the backlog without his yes and he has not been asked |
| Branch / worktree | `claude/uat-drive-placeholder-unique` @ `C:\Development\Animal_Shelter_uat-drive-placeholder-unique` |
| Dev server | not started — the change is in `worker/`, which the dev server does not run; it is covered by `node --test worker/uat-refresh.test.mjs` |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-22 |
| Carries a migration? | no |
| Tested at SHA | `949072b4c` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — `drivePlaceholder(entry, row)` replaces the bare `DRIVE_PLACEHOLDER` constant where the scrub writes a not-null Drive id, so each row gets `uat-file-not-copied-<row key>`
- [x] Files/areas touched listed — `worker/uat-refresh.mjs` (the helper, the write, the refusal), `worker/uat-refresh-plan.mjs` (comment only), `worker/uat-refresh.test.mjs` (one assertion updated, one test added), a decision file, this plan. **No migration, no `src/`, no app page**
- [x] Cards affected identified — **none.** The UAT refresh is a platform-console operation gated by `is_product_admin()` and aal2, outside the card system by design (`0538`, `0569`). This PR changes neither gate
- [x] Anything explicitly **out of scope** written down — (a) **the production Worker deploy, which is Lutan's and without which nothing changes**; (b) the stale `uat-file-not-copied` row already on UAT, which needs no cleanup (§3); (c) the other three unique columns' *existing* UAT rows; (d) anything about which tables are copied or in what order

**The fault, measured rather than inferred.** A production refresh failed at `memes`, **112 of 129 tables copied**, with `23505 duplicate key value violates unique constraint "memes_drive_file_id_key"`, `Key (drive_file_id)=(uat-file-not-copied) already exists`. Every row of a `driveNotNull` column was given one shared constant; `memes.drive_file_id` is also `unique`, so the second row of the batch violated it.

**Four columns have that shape, found by reading the migrations rather than by waiting for each to break:** `memes` (`0223`), `reels` (`0322`) and `pending_photos` (`0218`) each declare `drive_file_id text not null unique`; `document_uploads` has a unique index on `(shelter_id, drive_file_id)` (`0479`). Only `memes` had broken — the other three sit earlier in the plan and had passed, so each holds 0 or 1 row on production today. **Latent, not safe.**

**Why it was not simply skipped.** `memes` is entry 113 of 129 and `bill_lines`, `bill_remittances`, `bill_remittance_bills` and `meter_readings` all come after it, so nothing after `memes` reached UAT — which is what the bills rehearsal (`#blimp` t40) is waiting for. **And Continue would not have got past it:** `product_admin_continue_uat_refresh()` (`0569`) seeds only tables recorded `done`, and `memes` was `failed`, so it is retried and fails identically — the duplicate is inside the batch, not between runs.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a by shape: cut from `origin/main` at `949072b4c` minutes earlier and nothing merged in between
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck exited 0 after 109s
=== gates: lint exited 0 after 168s
=== gates: test exited 0 after 118s
=== gates: build exited 0 after 199s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] `node --test worker/uat-refresh.test.mjs` — **22 pass, 0 fail**
- [x] **The regression test was proved to fail without the fix**, not merely written — see §4

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `--status` reviewed — n/a to this PR, and stated because the change is about a database: it writes no schema and applies nothing. The constraints it respects (`0218`, `0223`, `0322`, `0479`) are long applied on all three
- [ ] Applied to dev — n/a: no migration
- [x] File is re-runnable — n/a for a migration, and the equivalent property was checked for the **data**: a table that failed is deleted and re-inserted whole when its page restarts (`0569`'s own header, `writeSql`), so **re-running the refresh is safe and the stale `uat-file-not-copied` row clears itself**
- [x] Existing rows still read correctly after the change — **no data migration is needed and that was reasoned from the mechanism, not assumed.** Rows copied by earlier refreshes keep the old shared value; on the non-unique columns that is harmless, and the three other unique columns hold at most one row each, so nothing is in violation today
- [ ] Constraints and defaults exercised against real rows — pending: the real exercise is the next production refresh, which needs the Worker deploy. The four constraints are exercised in the unit test against the real plan entries
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration. **Reverting this PR restores the shared constant and the fault**

## 4. Functional checks

- [x] Happy path works end to end — the new test walks **all four** affected tables, feeds each two rows with different production Drive ids, and asserts the two placeholders differ
- [x] **The regression test fails without the fix.** The write was temporarily reverted to the bare constant and the suite re-run: **pass 20, fail 2**, the new test reporting

```
AssertionError [ERR_ASSERTION]: memes: the two rows must not share a Drive id, or the unique constraint fires
```

  then the file was restored from a copy and the suite re-run: **22 pass, 0 fail**, `git diff --stat` back to 3 files / 48 insertions / 6 deletions. **A regression test that cannot fail is decoration; this one was shown to fail for the right reason**
- [x] **The guard was shown not to have been loosened** — the same test puts a real production id back into the column and asserts `scrubRefusal` still answers *"still names a production Drive file"*, for each of the four tables. `scrubRefusal` now asserts the exact value expected **for that row**, which is stricter than the old exact-constant check; a prefix match would have been weaker and was not taken
- [ ] Data persists — n/a: the Worker writes to UAT, which this PR does not reach without a deploy
- [ ] Create / edit / delete all exercised — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: no screen
- [ ] Invalid input is rejected with a readable message — n/a: no input. The refusal path is the equivalent and is tested above
- [x] Boundary cases checked — **the two that matter are named rather than glossed.** (a) `rowKey` lowercases and strips to `[a-z0-9-]`, so two rows whose keys differ only in stripped characters would still collide; all four tables key on `id` (a UUID), where that cannot happen, and if it ever did the result is the same loud `23505`, not a silent wrong value. (b) The suffix lengthens the stored id; every one of these columns is `text` with no length limit

### Role access matrix

Analysed by card. **This PR changes no access.** The UAT refresh is a platform-console operation, gated by `is_product_admin()` **and** aal2 — outside the card system by design, and untouched here.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator, aal2 | Refresh UAT from production | starts or continues a refresh | n/a: no gate changed in this PR |
| any shelter login, any card | that page | refused | n/a: no gate changed in this PR |
| signed out | that page | refused | n/a: no gate changed in this PR |

- [ ] Every login above tested — n/a: this PR changes no access rule, no page and no gate
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual describes the app; this is operator tooling for a test environment
- [ ] Translatable strings go through the translation path — n/a: no user-facing string. The placeholder is a Drive id, never shown as words
- [ ] Mobile viewport (375px) — n/a: no screen changes
- [ ] Browser console clean — n/a: no screen changes
- [ ] Network clean — n/a: no screen changes

## 6. Regression

- [x] The pages nearest the change still work — the whole `worker/uat-refresh.test.mjs` suite passes, including *a whole run copies every table into UAT, scrubbed, and records it done* and *a missed scrub fails the table and the run, and that table is never written*
- [x] Any shared file touched checked from a second, unrelated place — `DRIVE_PLACEHOLDER` is still exported and still the stem; every other reader was found by grep before editing (`uat-refresh-plan.mjs`'s comment and the 2026-12-18 decision file, both prose) so nothing compares against the bare constant any more
- [x] Nothing merged from `main` during `sync` was broken by this branch — the four gates ran on this tree at `949072b4c` plus these commits

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — **not ticked, deliberately.** This closes no existing task; the fault was found on the console today, and nothing is written to the backlog without his yes
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-22-uat-drive-placeholder-is-per-row.md`: why per row for *every* not-null Drive column rather than only the four unique ones, why the refusal got stricter, and why Continue could not have worked
- [x] `README.md` still accurate — unchanged; it does not describe the UAT refresh
- [ ] **Release notes.** — n/a: nobody using the app would notice. This fixes an operator copy into a test environment; no shelter user, Admin or product administrator sees anything change on production. **And the truth rule applies twice over:** the fix does not even take effect until the production Worker is deployed, so a note claiming it worked would be false today
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned** — the failing run and its error come from the console screen; the four unique constraints from `grep` over `supabase/migrations/`; the plan position of `memes` and what follows it from `worker/uat-refresh-plan.mjs`; Continue's behaviour from `0569`'s SQL and `nextWork()`; and the regression test's value from actually making it fail

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager, at the next release
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: the UAT refresh runs on **production's** Worker only. `worker/uat-refresh.test.mjs` asserts that in as many words (*the refresh trigger is on production only … production names UAT as its target*), so there is no test-site path to deploy to
- [ ] Smoke-tested on `test.lannacare.org` — n/a: as above, no surface on test
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date or time is read or written by this change. The refresh cron is unchanged
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no band or boundary
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block, the failure message and the pass counts
- [ ] Public pages re-checked after a cache purge — n/a: no public page

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [x] Any new secret/env var exists in the production Cloudflare environment — **none added.** No `wrangler.jsonc` change; `UAT_REFRESH_PROJECT_REF` already exists and is unchanged

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a destructive migration: a production backup exists — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — revert the PR and the shared constant returns, with it the fault. **What it does not cover:** UAT rows written by a refresh running the fixed code keep their suffixed ids; they still match no Drive file, so nothing breaks, but they are not identical to what the old code would have written

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | **A UAT refresh dies at `memes`, and everything after it in the plan — including the bills tables the rehearsal needs — never copies.** One shared placeholder on a `unique` column | **fixed in this PR**, for all four affected columns rather than the one that broke |
| 2 | medium | **`reels`, `pending_photos` and `document_uploads` carry the same fault and have not fired**, because each holds 0 or 1 row on production today | **fixed by the same change.** Named here because "it only broke on `memes`" would have been the wrong scope, and because the row counts are a reading of production *today*, not a property |
| 3 | low | **"Continue the failed refresh" cannot get past this**, though the button's name invites the belief that it skips the failed table | accepted and documented in the decision file. Not changed: the resume behaviour is correct for every other failure, and renaming or re-scoping it is a separate question for Lutan |
| 4 | medium | **Nothing takes effect until the production Worker is deployed**, which is Lutan's step | accepted and stated at the top of the PR. Until then every refresh still stops at `memes` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **A real UAT refresh runs past `memes` to completion** — 129 of 129 tables. This is the only check that exercises the real constraints against real row counts, and it needs the production Worker deploy first | the platform console, Refresh UAT from production, after the next production Worker deploy |
| 2 | **The bills tables arrive on UAT** (`bill_lines`, `bill_remittances`, `bill_remittance_bills`, `meter_readings`) — they are after `memes` in the plan and are what `#blimp` t40 is waiting for | UAT, once that refresh finishes |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-22

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: both rows, and neither can be done before the production Worker deploy

Manual verification by: pending: a real UAT refresh running past `memes` to 129 of 129, and the bills tables arriving on UAT. Both wait on the production Worker deploy, which is Lutan's

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects
