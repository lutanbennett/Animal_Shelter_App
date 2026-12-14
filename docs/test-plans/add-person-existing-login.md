# Feature test plan

## Header

| | |
|---|---|
| Feature | Add person attaches an existing login to this shelter's role (#acreq t3); the retired-role fallback is scoped to the acting shelter (#rmxrl t1) |
| Backlog item | `docs/backlog.md` → `#acreq` (t3, its last open task), `#rmxrl` t1 |
| Branch / worktree | `claude/add-person-existing-login` @ `C:\Development\Animal_Shelter_add-person-existing-login` |
| Dev server | `DEV_SHELTER_ID=<test-shelter-2 id> npm run dev -- --port 3002` → `http://localhost:3002` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | b5949fdd6 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: on an address that already has a login, Add person gives that login a main role in this shelter instead of refusing; and removeExtraRole's fallback looks the role up in this shelter only
- [x] Files/areas touched listed: `src/app/admin/security/actions.ts`, `src/app/admin/security/CreateUserForm.tsx`, `src/lib/i18n/dictionaries/en.ts` and `th.ts`, `src/lib/manual/en.ts`, `src/lib/releases.ts`, `docs/` (decision file, backlog ticks, tasks). No migration, no `worker/`
- [x] Cards affected identified: none. Every action on Settings → Security is Admin plus the second step (`refuseUnlessAdmin`), and Admin sits outside the card system; no card's behaviour changes. The signed-out public is not affected
- [x] Out of scope written down: #grwin (opening the set-up window from the grant paths) is not built here; this path calls the existing `openSetupForNewAdmin` exactly as `approveAccessRequest` does. #rmxrl t2 (the production count) stays with the planner. #nwsgn t5 (turning public sign-up off) is Lutan's. No production write

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` is `0`. Closing lines as this run printed them:

```
=== gates: typecheck exited 0 after 67s
=== gates: lint exited 0 after 178s
=== gates: test exited 0 after 63s
=== gates: build exited 0 after 170s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration; the service-role action is the enforcement point for every write on this page
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [x] Constraints and defaults exercised against real rows in a `begin; … rollback;` harness: the 0443 harness (`supabase/harness/`, one main role per shelter) run on dev, `HARNESS OK 0443`. Asserted (step 7) that `product_admin_access_add`, as a product administrator at aal2, adds a login holding a main role in another shelter (it then holds a main role in each), and that a second add in the same shelter re-roles rather than making a second main row. This is the console path the shelter's path was ported from
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: on test-shelter-2's Security page (its Admin, aal2, driven with playwright-core), Add person with the address of a disposable login holding a main role at lanna answered "… already had a login, so they now have access here as Proof main B. No new password …"; no password notice was shown
- [x] Data persists: read back with the service role after the press, the login holds a main row at lanna (unchanged) and a main row at test-shelter-2 with `granted_by` set
- [x] Create / edit / delete all exercised: create (attach) as above; delete through #rmxrl: a disposable login holding the cover role `zz_rmxrl_cover` at BOTH shelters had it removed on test-shelter-2's page through the confirm dialog; read back, test-shelter-2's cover row is gone and lanna's is still there
- [ ] Empty state renders sensibly — n/a: no list or empty state added; the form is unchanged
- [x] Invalid input is rejected with a readable message: adding the same address a second time answered "That person already has access here. Find them in the list below …" and wrote nothing
- [x] Boundary cases checked: the address is matched case-insensitively; a login archived here is refused by the same rule (any row here, live or archived); a login with no role anywhere (an access request) gets the same main row approving would give; the fallback lookup measured with two shelters sharing a key (old 2 rows → error, new 1) and with a key held only by the other shelter (old 1 row from that shelter, new 0)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (test-shelter-2, aal2) | Settings → Security, Add person, remove a cover | can attach an existing login and end a cover in this shelter only | as expected |
| exactly `website_photos` | Settings → Security | refused: the page and every action ask Admin plus the second step, unchanged by this PR | n/a: no gate changed; the action's `refuseUnlessAdmin` is untouched |
| exactly `logins` | Settings → Security | as today: the action asks Admin plus the second step | n/a: no gate changed |
| signed out | Settings → Security | sent to sign-in | n/a: no gate changed |

- [x] Every login above tested: admin driven; the other rows have no changed gate, as stated in each row
- [ ] A login that should not have access is blocked server-side — n/a: the server check (`refuseUnlessAdmin` at the top of `createUser` and `removeExtraRole`) is unchanged and runs before the new code

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`): the Add person step says what happens for an address that already has a login
- [x] Translatable strings go through the translation path: `alreadyHere`, `attachedExisting` and the longer `tempPasswordNote` are in both `en.ts` and `th.ts`; the old `emailTaken` is gone from both
- [ ] Mobile viewport (375px) — n/a: no layout change; the success message is the form's existing paragraph
- [ ] Browser console clean — n/a: driven headless; the presses succeeded and the rows read back, but the console was not captured
- [ ] Network clean — n/a: driven headless; not captured beyond the read-back of the rows

## 6. Regression

- [x] The pages nearest the change still work: Settings → Security on test-shelter-2 loaded, the Add person modal opened and submitted, and a cover was removed through its confirm dialog
- [ ] Shared file checked from a second page — n/a: no shared component changed; the dictionaries gained keys and lost one unused key, which typecheck covers
- [x] Nothing merged from `main` during `sync` was broken by this branch: the gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch: `#acreq` (t3 was its last open task, so its tasks leave `docs/backlog-tasks.json`); `#rmxrl` t1 ticked in the tasks file; nwsgn t5's `blockedBy: acreq.t3` removed
- [x] Non-obvious design choices added: `docs/decisions/2026-12-13-add-person-existing-login.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` in `src/lib/releases.ts` gained a line: Add person now works for someone who already has a login
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decision file were measured, not reasoned: the attach and the cover removal were read back with the service role; the fallback lookups were counted on dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing here derives a date
- [ ] Boundary or banding change — n/a: no threshold or band
- [x] Evidence pasted into this plan is the tool's actual output, unedited
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] Production ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret or env var — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and reader in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Fresh backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position stated: code only, a rebuild of the previous SHA on the Pi reverts it. Rows a shelter's Admin added with it are ordinary `user_roles` rows and stay; they are removed from the Security page like any other

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `dismissAccessRequest` read "holds any role" with `maybeSingle()`, which errors when a login holds two rows (now common: one per shelter), so Dismiss on such a login said "something went wrong" instead of its refusal | fixed (`limit(1)`) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The new Thai wording (`alreadyHere`, `attachedExisting`, the longer note under the form) reads naturally to a Thai reader | Settings → Security → Add person, in Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: row 1, the Thai wording

Manual verification by: pending: row 1 of Left for manual verification, the Thai wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and summarises the proof
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
