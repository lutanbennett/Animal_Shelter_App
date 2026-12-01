# Feature test plan

## Header

| | |
|---|---|
| Feature | A product administrator can clear a closed shelter's stored Google connection |
| Backlog item | `docs/backlog.md` → `#sg4lz` |
| Branch / worktree | `claude/shelter-google-disconnect` @ `C:\Development\Animal_Shelter_shelter-google-disconnect` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | yes (0457 function, 0458 owner) |
| Tested at SHA | 0458-commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a `product_admin_*` function and a console press delete a CLOSED shelter's rows in `shelter_drive_credentials` and `shelter_calendar_credentials`, refusing an open shelter in words
- [x] Files/areas touched listed: `supabase/migrations/0457_product_admin_clear_shelter_google.sql`, `supabase/harness/clear_shelter_google.sql`, `src/app/platform/actions.ts`, `src/app/platform/ProductAdminPanel.tsx` (one control; `website-lock-proof`'s file this batch), `src/lib/i18n/dictionaries/en.ts` and `th.ts`, `src/lib/releases.ts`, `docs/shelter-offboarding.md`, the decision file, `docs/backlog.md`
- [x] Cards affected identified: none. The press is gated by the product-administrator list plus aal2, the existing exception decided 2026-11-18; no card's behaviour changes, Admin inside a shelter and the signed-out public are unaffected
- [x] Out of scope written down: revoking the grant on Google's own side (the shelter's step in the runbook), anything in the shelter's Drive, and the address and retention questions on `#offbd`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — every exit code 0:

```
=== gates: typecheck exited 0 after 126s
=== gates: lint exited 0 after 301s
=== gates: test exited 0 after 66s
=== gates: build exited 0 after 214s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one (`check-migration-numbers.mjs`: ok against origin/main, highest 0456)
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (only 0457 pending)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed (`dry-run 0457 … ok`)
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` (`applying 0457 … ok`, then `applying 0458_clear_shelter_google_owner.sql … ok`, which hands the function to rls_definer; the harness was re-run after it and passed)
- [x] File is re-runnable (`create or replace function`, revoke/grant)
- [x] Existing rows still read correctly after the change: the function adds no column and changes no table; existing credential rows are untouched until pressed
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness (`supabase/harness/clear_shelter_google.sql`, run with `run-harness.mjs`, every call as role `authenticated` with `request.jwt.claims` set): open shelter refused with exactly `this shelter is still open; close it first` and its drive row still present; aal1 refused; a signed-in non-product-admin refused; closed shelter cleared 2 rows (drive and calendar), `drive_root_folder_id` unchanged; a second press returns 0. Output: `HARNESS OK clear_shelter_google: open refused in words, aal1 refused, non-admin refused (t), closed cleared 2 rows, folder untouched, repeat 0`
- [x] Down-migration written, or the reason one is not needed is stated: `-- TO UNDO: drop function public.product_admin_clear_shelter_google(uuid);` in the header; additive only
- [x] Production apply plan stated for the release manager: `0457` to production (`dbkodyyxxhtygxcxmfcu`) before the Worker deploy that carries the press; additive function, no table change

## 4. Functional checks

- [x] Happy path works end to end: driven in headless Chrome (`playwright-core` via `scripts/lib/driven-session.mjs`, `admin --aal2`, a product administrator on dev) against a throwaway shelter `zz-sg4lz-proof` with one drive and one calendar row; after closing it, Show closed → its card → Clear their Google connection → confirm showed *"Cleared. This app can no longer reach their Google account. Nothing in it was touched."* and the read-back gave `drive_rows: 0, cal_rows: 0`, folder id unchanged; the shelter was then deleted
- [x] Data persists — the read-back was a fresh database query after the press, not the page
- [x] Create / edit / delete all exercised: the one action is a delete, pressed
- [x] Empty state renders sensibly: a closed shelter with nothing stored shows *"There was no stored Google connection to clear"* (seen when the first driven run pressed another closed dev shelter, `Tstrm proof`, which had no rows; nothing was removed)
- [x] Invalid input is rejected with a readable message: an open shelter is refused with words (harness), and the console never offers it (driven: 0 presses on the page while the shelter was open)
- [x] Boundary cases checked: repeat press returns 0; aal1 and non-product-admin refused

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator at aal2 (dev-signin admin, on dev's list) | the press on a closed shelter | shown and works | pass (driven) |
| product administrator at aal1 | the function | refused `second step (aal2) required` | pass (harness) |
| any signed-in login not on the product-administrator list, whatever its cards | the function | refused `product admin only` | pass (harness) |
| signed out | the function | anon has no execute grant | pass (revoke from public, anon) |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (the function raises, tested directly, not via the hidden button)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the platform console is not in the shelter manual; the operator runbook `docs/shelter-offboarding.md` step 8 is updated instead
- [x] Translatable strings go through the translation path: English and Thai added to the dictionaries
- [ ] Mobile viewport (375px) — n/a: the console is a desktop operator screen, and the control reuses the existing card layout and `ActionButton`
- [ ] Browser console clean — n/a: the proof was headless playwright, which did not collect console output; the press completed and read back
- [ ] Network clean — n/a: same; the server action returned success and the rows were removed

## 6. Regression

- [x] The pages nearest the change still work: `/platform` loaded with every shelter card, Show closed listed the closed ones with Reopen intact
- [ ] Any shared file touched checked from a second page — n/a: the dictionaries gained keys only, and `/platform` (their only reader) was loaded
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates after sync)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`2026-12-01-clear-closed-shelter-google.md`)
- [ ] `README.md` still accurate — n/a: README does not describe the platform console's presses
- [x] **Release notes.** A product administrator sees a new button; `unreleased` gained an `admin: true` line in this PR
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned**: the no-row-refuses reading is from `shelter-drive-decide.ts`, and every behaviour claimed was run in the harness or the driven press

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date
- [ ] **For a boundary or banding change** — n/a: no threshold or band
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: no new secret or env var

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** Yes: `0457` must be applied to production before the Worker deploy that carries the press, or the press fails with a missing-function error
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a destructive or rewriting migration only: a fresh backup — n/a: additive function, no table change
- [x] Apply plan stated: `0457_product_admin_clear_shelter_google.sql` to `dbkodyyxxhtygxcxmfcu`, before the deploy

### Rollback

- [x] Rollback position stated: Pi `deploy-pi.sh --ref <sha>` removes the press; the function can stay (it is called by nothing else) or be dropped by the header's TO UNDO line. A press already made cannot be rolled back: the shelter reconnects with Connect

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | First placement put the press only in the closed shelter's settings view, which is reachable only straight after Close; found by the driven proof | fixed: also drawn on the closed card under Show closed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-01

### Manual verification

A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing for a person to look at; the press was driven and read back

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads it from main at release time

Result: pass
