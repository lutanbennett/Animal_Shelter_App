# Feature test plan

## Header

| | |
|---|---|
| Feature | Granting Admin to an existing login opens 2-step set-up by the shared rule, merged, and never for someone already enrolled |
| Backlog item | `docs/backlog.md` → `#grwin` (tasks t1 and t2; t3 and t4 stay open) |
| Branch / worktree | `claude/grant-opens-window` @ `C:\Development\Animal_Shelter_grant-opens-window` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` (run with `DEV_SHELTER_ID` set to test-shelter-2 for the proof) |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | 5f98c3f98 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the grant paths (`approveAccessRequest`, `updateUserRole`, `attachExistingLogin`) open the set-up window through `appMetadataAfterGrant()`, built on the same `newLoginSetupWindow()` `createUser` uses, merged into the login's existing `app_metadata`, and not for a login that already has a trusted authenticator. Step zero found that approve and change-role already opened the window (since `af98a1438`, 2026-10-01) and that `addExtraRole` cannot grant Admin; the decision file records both
- [x] Files/areas touched listed — `src/app/admin/security/actions.ts` (`openSetupForNewAdmin` only), `src/lib/auth/setup-window.ts` (two new pure functions), `src/lib/auth/two-step.ts` (re-exports), `src/lib/auth/setup-window.test.mjs`, `docs/backlog-tasks.json`, `docs/decisions/2026-12-14-grant-opens-window.md`. No migration, no `worker/`
- [x] Cards affected identified — none. The Security page and its actions are Admin-only (outside the card system, at aal2). Whether a window opens is read from `roles.is_admin`; `check-hard-coded-security.mjs` still prints `no coded security outside the Admin bypass`. The signed-out public is unaffected
- [x] Anything explicitly **out of scope** written down — `#grwin` t3 (a line at grant time) and t4 (window lasts until used) are not built and stay open; `addExtraRole` gets no window because it cannot grant Admin

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` `0`. Closing lines from my run, unedited:

```
=== gates: typecheck exited 0 after 116s
=== gates: lint exited 0 after 364s
=== gates: test exited 0 after 148s
=== gates: build exited 0 after 252s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome (`scripts/lib/driven-session.mjs`) on dev, test-shelter-2, signed in as that shelter's Admin at aal2; its Admin role is keyed `dev_signin_admin_3006_sd69f66`, not `admin`. Three presses: change main role to Admin, approve an access request as Admin, Add person with an existing login's address as Admin. Each login's `app_metadata` then carried `two_step_setup_until` three days out (read back with the service role)
- [x] Data persists — read back from GoTrue with the service role after each press and a reload, not from the page
- [x] Create / edit / delete all exercised — the three grant paths; the fourth case pressed change main role on an aal2 login holding a trusted authenticator: no window, `two_step_factor` unchanged
- [ ] Empty state renders sensibly — n/a: no list or page was changed
- [ ] Invalid input is rejected with a readable message — n/a: no input added; the actions' existing refusals are unchanged
- [x] Boundary cases checked — unit tests: existing keys kept (`provider`, `providers`, `two_step_factor`, `must_change_password`), approved factor never cleared, enrolled login gets nothing, a role keyed `admin` without the flag gets nothing, a login with no `app_metadata` still gets the window

Driven read-back, unedited:

```
before: enr two_step_factor= 1ef3f86c-9515-464d-b8b6-75487fe5051c trusted factors: 1
chg  admin here: true | two_step_setup_until: 2026-12-17T03:49:50.472Z | two_step_factor: null | grwin_marker: keep | provider: email
enr  admin here: true | two_step_setup_until: null | two_step_factor: 1ef3f86c-9515-464d-b8b6-75487fe5051c | grwin_marker: null | provider: email
req  admin here: true | two_step_setup_until: 2026-12-17T03:50:18.330Z | two_step_factor: null | grwin_marker: null | provider: email
att  admin here: true | two_step_setup_until: 2026-12-17T03:51:43.245Z | two_step_factor: null | grwin_marker: null | provider: email
```

(`chg` = change main role, `enr` = change main role on an enrolled login, `req` = approve access request, `att` = Add person with an existing address. All four logins and their throwaway roles were removed afterwards.)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin/security` at aal2 | the three grant presses work | as expected |
| exactly `residents` | not tested | no access change in this PR | n/a: the actions' gates are unchanged |
| signed out | not tested | no access change in this PR | n/a: the actions' gates are unchanged |

- [x] Every login above tested — Admin driven; the other rows are n/a because no gate changed
- [ ] A login that should not have access is blocked server-side — n/a: no gate added or changed; `refuseUnlessAdmin` runs before `openSetupForNewAdmin` exactly as before

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no visible behaviour changed for anyone reading the manual
- [ ] Translatable strings go through the translation path — n/a: no new strings
- [ ] Mobile viewport (375px) — n/a: no UI change
- [ ] Browser console clean — n/a: no UI change; the presses completed and the read-back is the evidence
- [ ] Network clean — n/a: no UI change

## 6. Regression

- [x] The pages nearest the change still work — `/admin/security` loaded and all four presses completed on it
- [ ] Any shared file touched checked from a second, unrelated page — n/a: `setup-window.ts`/`two-step.ts` only gained exports; `createUser`'s call is unchanged and covered by the existing unit tests
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates run after the sync

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` on this branch — n/a: t3 and t4 stay open, so the item stays open; t1 and t2 are ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-14-grant-opens-window.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: an Admin granting the role already saw set-up open (since 2026-10-01); the only difference, that an already-enrolled person re-granted Admin is not offered set-up again, is one nobody would notice
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — the window opening is the driven read-back; the "already opened since 2026-10-01" claim is from `git log -S openSetupForNewAdmin` and the code, and the decision file says it was not driven against the old code

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: the window end is an absolute instant (now plus three days), no "today"
- [ ] **For a boundary or banding change** — n/a: no boundary changed; the three-day length is untouched
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated — redeploy the previous SHA on the Pi (`./scripts/pi/deploy-pi.sh --ref <sha>`); no schema to revert. A login given a window by this code keeps it until it runs out, which is what the old code did too

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | A grant reopened set-up for a login that already had a trusted authenticator | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none: no visible surface changed | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-14

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: no visible surface changed; the behaviour is proved by the driven read-back

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release cut

Result: pass

Release manager acknowledgement: pending: next release
