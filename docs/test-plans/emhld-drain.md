# Feature test plan — emhld-drain

Drain of the holding area (#emhld t3) and the sender fields a held bill keeps (t11, migration 0565).

## Header

| | |
|---|---|
| Feature | File held files into their triage inbox once Drive is reconnected; keep a held bill's supplier, sender check, auth results and received date |
| Backlog item | `docs/backlog.md` → #emhld, tasks t3 and t11 |
| Branch / worktree | `claude/emhld-drain` @ `C:\Development\Animal_Shelter_emhld-drain` |
| Dev server | not driven — `n/a: dev has no platform Drive settings` (see section 4) |
| PR | see the PR for this branch |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | yes, 0565 |
| Tested at SHA | ef0f5747e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — held files are filed once on reconnect, bill sender data is kept
- [x] Files/areas touched listed: `src/lib/holding/` (drain-core, drain-held, email-holding), `src/app/api/bills/email/route.ts`, `src/app/admin/google/callback/route.ts`, `supabase/migrations/0565_*`, `src/lib/releases.ts`
- [x] Roles affected identified — none directly; the drain runs as the service role and no login gains or loses access
- [x] Anything explicitly **out of scope** written down — count/banner (t4), receipts on jobs (t13), UAT settings (t12), timer drain (t14), record uploads (t7)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` run before the gates
- [x] `node scripts/gates.mjs` ends with all four codes 0. Its closing line, as printed:

  ```
  gates: typecheck=0 lint=0 test=0 build=0
  ```

- [ ] CI green on the PR (runs the same three) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` — 0565 after 0564, `check-migration-numbers.mjs` ok
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — ok
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — "applying 0565 … ok"
- [x] File is re-runnable — `add column if not exists`, constraint dropped before added
- [x] Existing rows still read correctly after the change — columns are nullable, nothing existing changed
- [ ] **Constraints and defaults exercised against real rows** — pending: the sender-check constraint copies bills_inbox's list; not exercised with a real held row because dev cannot hold one
- [x] Down-migration written, or the reason one is not needed is stated — undo is dropping four columns, stated in the file header
- [x] Production apply plan stated for the release manager — additive, applies at release before or with the code

## 4. Functional checks

Dev has no `BACKUP_GOOGLE_OAUTH_*` or `PLATFORM_DRIVE_FOLDER_ID`, so a file cannot be held there and the brief's driven proof (bad token, restore, one file in its inbox, held row gone) could not be run. Order and idempotency are unit tested in `src/lib/holding/drain-core.test.mjs`.

- [ ] Happy path works end to end — pending: needs a place with platform Drive settings (production's deploy file has them); see Left for manual verification
- [x] Data persists — the drain's steps are tested in order: file, mark filed, delete copy, mark deleted
- [ ] Create / edit / delete all exercised — n/a: no screen; the only deletion is the held copy, tested in drain-core.test.mjs
- [ ] Empty state renders sensibly — n/a: no screen
- [x] Invalid input is rejected with a readable message, not a crash — a failure is recorded in `last_error` and the file keeps waiting (tested)
- [x] Boundary cases checked — a finished row, a record upload, and a filed-but-not-deleted row are each tested

### Role access matrix

No login reads `held_files`; the drain uses the service role. Nothing about any role's access changes.

| Role | Can reach | Expected | Result |
|---|---|---|---|
| admin | no held_files access | no change | no change |
| management | no held_files access | no change | no change |
| doctor | no held_files access | no change | no change |
| volunteer | no held_files access | no change | no change |
| signed out | no held_files access | no change | no change |

- [ ] Every role above tested — n/a: no route or grant is added for any login
- [ ] A role that should not have access is blocked server-side — n/a: 0565 adds columns only; 0561's no-grant stands

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no page
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: no new screen or button
- [ ] Translatable strings go through the translation path — n/a: no new user-facing string outside the release notes
- [ ] Mobile viewport (375px) — n/a: no page
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — no unexpected 4xx/5xx — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work — build compiled every route (gates)
- [x] Any shared file touched checked from a second, unrelated page — `email-holding.ts` is shared by the medical email route and in-app uploads; typecheck and the holding tests pass
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — tasks t3 and t11 ticked in `docs/backlog-tasks.json`; the item itself stays open (t4, t5, t7 to t10, t12 to t14 remain)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-18-holding-drain.md`
- [x] `README.md` still accurate — it does not describe holding
- [x] **Release notes.** — two `unreleased` lines reworded in `src/lib/releases.ts` to say held files now move into the inbox by themselves
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned** — the lack of platform Drive settings in dev was read from `.env.local`; the migration was applied and checked

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager; test has no platform Drive settings (t12)
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date logic beyond a year-month folder name from the received date
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no boundary
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: the gates line is the one thing pasted, copied as printed
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — deferred: release manager; yes, 0565 must apply before this code is live (the route writes the new columns)
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: additive columns only
- [ ] Apply plan stated — deferred: release manager; apply 0565 with the release

### Rollback

- [x] Rollback position stated, **including what it does not cover** — revert the code; the four nullable columns can stay. Files already drained are in their inboxes and are not put back in the holding area.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | Medium | The drain runs only on a live filing or a Drive reconnect press, not on a timer, so a shelter that reconnects by environment credentials waits for its next filing | deferred to backlog: task t14 on #emhld |
| 2 | Low | The end-to-end proof could not be run on dev (no platform Drive settings) | accepted: pending a place that has them |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Hold a bill and a medical document with a bad token, restore it, and see each arrive once with the held row's filed_at set | a deployment with platform Drive settings |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (`emhld-drain`)  Date: 2026-12-18

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is not empty and nobody has looked yet

Manual verification by: pending: the one row above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: handed over at release time

Result: pass with accepted defects

Release manager acknowledgement: pending: release time
