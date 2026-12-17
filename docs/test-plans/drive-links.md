# Feature test plan

## Header

| | |
|---|---|
| Feature | Resolve a dead Drive link (repoint, remove) and show the Pi's copy |
| Backlog item | `docs/backlog.md` → #dlnkc t3, #drvid t5 |
| Branch / worktree | `claude/drive-links` @ `C:\Development\Animal_Shelter_drive-links` |
| Dev server | `preview_start dev` → `http://localhost:3008` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | yes (0562) |
| Tested at SHA | 3d670028b |

## 1. Scope and risk

- [x] One sentence: an admin can repoint or remove a dead Drive link, and a row says when the Pi still has the file
- [x] Areas: /management/drive-links, supabase 0562, scripts/pi/drive-mirror.mjs, worker/uat-refresh-plan.mjs, dictionaries, manual
- [x] Card affected: drive_links (files.dead_links edit); admin sees it; signed out is redirected
- [x] Out of scope: restoring files (hand job on the Pi); Pi deploy (arrives with the next Pi release)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 7s
=== gates: lint exited 0 after 88s
=== gates: test exited 0 after 67s
=== gates: build exited 0 after 62s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** and recorded in `schema_migrations` (edited before merge and re-applied; see the decision file)
- [x] File is re-runnable
- [x] Existing rows still read correctly: the Drive links page lists dev's 14 existing dead rows
- [x] Harness `supabase/harness/0562_resolve_dead_drive_links_harness.sql`: anon reads and runs nothing; no card is refused; other shelter refused; bad id refused; profile repointed; attachment repointed, removed and its whole row kept
- [ ] Down-migration — n/a: additive tables and functions; the header says how to undo, including restoring 0278's policy
- [x] Production apply plan: `node scripts/apply-migrations.mjs --env production` for 0562 before the app release; the Pi script follows with the Pi release

## 4. Functional checks

- [x] Happy path: repoint and remove pressed in headless Chrome on dev, read back from the database
- [x] Data persists — page reloaded, both rows gone; attachment holds the new id; removed row kept with who removed it
- [x] Edit and delete exercised (repoint, remove)
- [ ] Empty state — n/a: the page's existing "None." is unchanged
- [x] Invalid input: text that is no link and an id Drive does not have are refused with a sentence
- [x] Boundary: Google-native, bin and folder-for-file cases covered by `src/lib/drive-links/parse.test.mjs`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | page, 14 Repoint buttons | yes | pass |
| exactly `drive_links` | page, both actions | yes | pass |
| exactly `browse_files` | /no-access | refused | pass |
| signed out | /login | refused | pass |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (URL hit directly; harness refuses the RPC)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Manual read at `/manual` — n/a: two text steps in an existing topic, typechecked
- [x] Translatable strings in en and th dictionaries
- [x] Mobile viewport (375px) — no overflow (screenshot taken)
- [x] Browser console clean
- [ ] Network clean — n/a: not captured separately; no page error and no console error

## 6. Regression

- [x] Drive links page itself (list, ledger section) loaded as admin
- [x] Shared files: gates build every page; the uat-refresh plan's tests pass in gates
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog items ticked on this branch
- [x] Decision file `docs/decisions/2026-12-18-resolve-dead-drive-links.md`
- [x] `docs/pi-hosting.md` updated; README unaffected
- [x] **Release notes.** One line in `unreleased`, tagged `drive_links`
- [x] Commit messages say why
- [x] Claims were measured (presses, harness), not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded and is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing derives "today"
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] `deploy: production` ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [x] Migration and code in one PR: apply 0562 to production **before** the deploy
- [ ] Production dry-run — deferred: release manager
- [ ] Destructive migration backup — n/a: additive; one restrictive policy is widened
- [x] Apply plan: 0562, production, before the deploy; Pi script with the next Pi release
- [x] Rollback: redeploy the previous commit; 0562 is safe to leave; a removed link is restored by hand from `drive_removed_links`

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | Repointing a resident photo refused by 0278's restrictive policy | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | After the Pi release, a deleted file shows the Pi line; no error from the gone upload in the mirror log | Management → Drive links, the Pi's journal |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-18

### Manual verification

- [ ] The manual list above was checked by a person — pending: the Pi release

Manual verification by: pending: the Pi line on production after the next Pi release

### Result

- [x] Open defects are fixed
- [ ] Checklist pasted into the PR — n/a: the PR body points at this file
- [ ] Handed to the production release manager — pending: at release time

Result: pass

Release manager acknowledgement: pending: at release time
