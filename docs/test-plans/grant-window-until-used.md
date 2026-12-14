# Feature test plan

## Header

| | |
|---|---|
| Feature | 2-step set-up stays open until it is used, and the granting admin is told the new administrator will be asked to set it up |
| Backlog item | `docs/backlog.md` → `#grwin` (t3, t4; closes the item) |
| Branch / worktree | `claude/grant-window-until-used` @ `C:\Development\Animal_Shelter_grant-window-until-used` |
| Dev server | `http://localhost:3009`, run with `DEV_SHELTER_ID` set to test-shelter-2 for the proof |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | 758b391d4 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — see Feature above
- [x] Files/areas touched listed — `src/lib/auth/setup-window.ts` and `two-step.ts`, `src/app/admin/security/` (actions, page, UsersTable, AccessRequests, verify/actions), `src/lib/platform/create-login.ts`, `scripts/bootstrap-admin.mjs`, `scripts/lib/dev-aal2.mjs`, dictionaries, manual, release note, backlog. No migration, no `worker/`
- [x] Cards affected identified — none. Security is Admin only (outside the card system) and Admin is read from `roles.is_admin`; `check-hard-coded-security.mjs` prints `no coded security outside the Admin bypass`
- [x] Anything explicitly **out of scope** written down — no new step or screen; no change to who may grant Admin or to the binding rule

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` closing lines from my run, unedited:

```
=== gates: typecheck exited 0 after 162s
=== gates: lint exited 0 after 299s
=== gates: test exited 0 after 126s
=== gates: build exited 0 after 330s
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

- [x] Happy path works end to end — headless Chrome (`scripts/lib/driven-session.mjs`), dev, test-shelter-2, whose Admin role is keyed `dev_signin_admin_3006_sd69f66`. Its Admin changed an existing login's main role to Admin; that login signed in, met the QR page, enrolled with a computed code and landed on Security
- [x] Data persists — `app_metadata` read back with the service role after each step, and the Security page reloaded
- [x] Create / edit / delete all exercised — grant opens, enrolment closes, a deleted factor does not reopen
- [ ] Empty state renders sensibly — n/a: no list or page added
- [ ] Invalid input is rejected with a readable message — n/a: no input added
- [x] Boundary cases checked — unit tests (open, enrolled, closed, reset reopens, lapsed dated value, nothing granted, enrolled login gets nothing); the lapsed dated value and "nothing granted" also driven

Driven read-back, unedited:

```
before grant: {"open":null,"until":null,"factor":null,"factors":0}
message: Role updated. This role uses 2-step verification: they will be asked to set it up the next time they open Security.
row after reload: dev-signin-ea96c7e7-3009-sd69f66@example.invalid | Last sign-in 14 Dec 2026, 13:54 | Dev sign-in: admin | · main | 2-step off· Set-up open
after grant: {"open":true,"until":null,"factor":null,"factors":0}
page: Set up 2-step verification
landed: /admin/security
after enrolment: {"open":null,"until":null,"factor":"set","factors":1}
factor gone, nothing granted: Set-up isn't open yet
lapsed dated window: Set up 2-step verification
```

The target login and its throwaway role were removed afterwards.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin/security` at aal2 | grant works | as expected |
| exactly `view_residents`, then made Admin | the set-up page | reaches it only after the grant | as expected |
| signed out | not tested | no gate changed | n/a: gates unchanged |

- [x] Every login above tested — the signed-out row is n/a
- [ ] A login that should not have access is blocked server-side — n/a: no gate added or changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`) — the two-step topic's first step; not loaded in a browser
- [x] Translatable strings go through the translation path — new strings are in `en.ts` and `th.ts`; the Thai was not reviewed by a Thai reader
- [ ] Mobile viewport (375px) — n/a: one line of wrapping text added, no layout change
- [ ] Browser console clean — n/a: not captured in the driven run
- [ ] Network clean — n/a: not captured in the driven run

## 6. Regression

- [x] The pages nearest the change still work — `/admin/security` and `/admin/security/verify`, both driven
- [ ] Any shared file touched checked from a second page — n/a: only new or removed dictionary keys, which typecheck covers
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates run after the merge

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**, its tasks and short name removed
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-14-grant-window-until-used.md`
- [x] `README.md` still accurate — it does not describe the window
- [x] **Release notes.** — one line in `unreleased`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: this change removes the only date in the rule
- [ ] **For a boundary or banding change, both edges covered** — n/a: no date or threshold remains
- [ ] **Evidence pasted into this plan is the tool's actual output** — n/a: no deployed-build evidence yet
- [ ] Public pages re-checked — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Migration and code in one PR?** — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated — redeploy the previous ref. Set-ups opened by the new code would read as shut by the old code; an admin presses Allow set-up

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | An admin who never enrols keeps set-up open indefinitely | accepted: Lutan's decision; shown on Security |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-14

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing left for a person to check

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: linked from the PR body
- [ ] Handed to the production release manager — n/a: the release manager reads it at release time

Result: pass with accepted defects

Release manager acknowledgement: pending: release
