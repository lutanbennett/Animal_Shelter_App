# Feature test plan

## Header

| | |
|---|---|
| Feature | Writes on the product front door: `holds_app_role()` and `write_requests` with no shelter (`0450`) |
| Backlog item | `docs/backlog.md` → `#pfwrt` |
| Branch / worktree | `claude/platform-front-door-writes` @ `C:\Development\Animal_Shelter_platform-front-door-writes` |
| Dev server | `next dev` on 3002 with `DEV_SHELTER_ID=""` and `PLATFORM_HOST=localhost`, so localhost is the front door |
| PR | opened from this branch; number in the PR's own page |
| Tested by / date | Claude, 2026-11-29 |
| Carries a migration? | yes, `0450_holds_app_role_on_the_front_door.sql` |
| Tested at SHA | the branch head CI runs on |

**What was pressed and what was reasoned.** Pressed: the SQL harness (before and after), and a product-administrator save on the
no-shelter dev server, both read back from the database. Reasoned: that test needs no deploy (test reads dev, and no app code changed).
Not done by Claude: the press on `cooperjaidee-test.lannacare.org` with the real sign-in, which is `#pltst` G7's and a person's.

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: on a host with no shelter, a login in the app can claim a write request, so the product console can save; with a shelter, nothing changes
- [x] Files/areas touched listed: `supabase/migrations/0450_…`, `supabase/harness/front_door_writes.sql`, `docs/hard-coded-security-registry.json`, `scripts/check-null-shelter-id.mjs`, decision file. No `src/` or `worker/` change
- [x] Cards affected identified: none. No card grants or loses anything. Admin unaffected (its shelter-scoped `is_admin()` is unchanged). The signed-out public is unaffected (`claim_write_request` still refuses with no login)
- [x] Out of scope written down: pointing the front door at a shelter (forbidden by `#fdsgn`), the production deploy, G7's own presses, the UAT deploy (UAT deploys only a released `main`, so this waits for the release)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates, each its own exit code, every one `0`. Closing lines as this run printed them:

```
=== gates: typecheck exited 0 after 49s
=== gates: lint exited 0 after 157s
=== gates: test exited 0 after 35s
=== gates: build exited 0 after 130s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one (`check-migration-numbers.mjs`: ok against origin/main, highest 0449)
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (450 applied, 1 pending)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed (`0450 … ok`)
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`create or replace`, `drop policy if exists`, `drop not null` and grants are idempotent)
- [x] Existing rows still read correctly after the change: no existing `write_requests` row had a null shelter (measured 0 before), and with Lanna's header a Lanna login still sees its own rows (harness step 3)
- [x] Constraints and defaults exercised against real rows in a `begin; … rollback;` harness, `supabase/harness/front_door_writes.sql`, with `role=authenticated` claims and `set local role authenticated` (it fails if `is_trusted_caller()` is true). Asserted: the front door claims a write (`status = claimed`); with no shelter `user_roles`, `roles` and `residents` show 0 rows and `is_admin()` is false; with Lanna only Lanna rows show on all three, and Lanna residents do show; the answer stays per shelter both ways (Lanna Admin on test-shelter-2 is false; a test-shelter-2-only login on Lanna is false and sees 0 user_roles); `authenticated` cannot call `private.holds_any_app_role()`. Before `0450`: `1 FAIL: holds_app_role() false on the front door`. After: `ALL PASS`
- [x] Down-migration: written in the file's comments (TO UNDO). Not needed as a file: the change is a function body, a new private function and a relaxed NOT NULL
- [x] Production apply plan stated for the release manager: `0450` with the release that carries this PR, on production's project, before or after the deploy (no code reads anything new)

## 4. Functional checks

- [x] Happy path works end to end: on the no-shelter dev server a product administrator at aal2 added a line on `/platform/content`; "saved" shown
- [x] Data persists: the `platform_content` row and the `write_requests` row (`productContent.save`, `shelter_id` null, completed, `ok: true`) read back from the database
- [ ] Create / edit / delete all exercised — n/a: the fix is the claim every write shares; one create proves the shared path, and edit/delete use the same claim function
- [ ] Empty state renders sensibly — n/a: no UI change
- [ ] Invalid input is rejected with a readable message — n/a: no UI or input change
- [ ] Boundary cases checked — n/a: covered by the harness's both-direction shelter cases; no input handling changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (Lanna) on the front door | claim a write | yes | pass (harness 1) |
| admin (Lanna) on test-shelter-2 | `holds_app_role()` | false, unchanged | pass (harness 4) |
| a test-shelter-2-only login on Lanna | Lanna's `user_roles`, `holds_app_role()` | 0 rows, false | pass (harness 4) |
| exactly `website_photos` + product administrator, no shelter | save on `/platform/content` | saves | pass (driven) |
| signed out | `claim_write_request` | refused, no login | unchanged code path (raises before the new check) |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (harness step 4 runs as the database caller, not through the UI)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no user-facing behaviour described in the manual changed
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI change
- [ ] Browser console clean — n/a: no UI change; the driven save showed the saved message
- [ ] Network clean — n/a: no UI change

## 6. Regression

- [x] The pages nearest the change still work: the harness proves the shelter-context answer is unchanged, and every shelter write goes through that same function
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates after sync)

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` on this branch — n/a: `#pfwrt`'s last DONE WHEN clause is the press on test, which is a person's; the item was retitled on the backlog branch to say so
- [x] Non-obvious design choices added: `docs/decisions/2026-11-29-holds-app-role-on-the-front-door.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: no shelter user can reach the product front door, and a product administrator will notice it only after the press on test that G7 still owes; a note now would promise something no person has seen work there
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decision file were measured, not reasoned (each reading re-run against dev; the brief's hinge corrected from a measurement)

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager. Not needed for this PR: test reads dev, `0450` is applied there, and no app code changed
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — deferred: release manager. Nothing here derives a date
- [ ] Boundary or banding change covers both edges — deferred: release manager. Both shelter directions are in the harness
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked after a cache purge — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — deferred: release manager. None added

### Migration ordering

- [ ] Migration and code that reads it — deferred: release manager. No code reads anything new; order does not matter
- [ ] `--env production --dry-run` run and clean — deferred: release manager
- [ ] Backup for a destructive migration — deferred: release manager. Not destructive: relaxes a NOT NULL, replaces a function, adds one
- [ ] Apply plan stated — deferred: release manager. `0450`, production project, any time in the release

### Rollback

- [ ] Rollback position stated — deferred: release manager. The file's TO UNDO comment; a rebuild does not revert it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | The diagnosis's single layer was two: `write_requests.shelter_id` NOT NULL also refused the claim | fixed in `0450` |
| 2 | low | `dev-signin.mjs --cards` dies with PGRST116 when the throwaway role exists on two shelters | deferred to backlog `#dvdup` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Sign in with Google, pass the second step, save one thing (G7) | `cooperjaidee-test.lannacare.org` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the G7 press on `cooperjaidee-test.lannacare.org`

Manual verification by: pending: Lutan's press on cooperjaidee-test.lannacare.org (#pltst G7)

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: done when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
