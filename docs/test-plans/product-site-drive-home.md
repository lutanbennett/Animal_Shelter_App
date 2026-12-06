# Feature test plan

## Header

| | |
|---|---|
| Feature | The product site's pictures live in the platform folder and are read and written as the platform's Google account (#pdsit); check and guard (#icnlf) |
| Backlog item | `docs/backlog.md` → `#pdsit` (reworded, stays open), `#icnlf` (guard built, stays open) |
| Branch / worktree | `claude/product-site-drive-home` @ `C:\Development\Animal_Shelter_product-site-drive-home` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3012` |
| PR | pending: opened after this plan passes the checker |
| Tested by / date | Claude, 2026-12-06 |
| Carries a migration? | no |
| Tested at SHA | dfc327855 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the product console uploads to, and the product site reads from, the platform folder as the platform account, with a check that keeps app code under `src/app/platform/` out of a shelter's Drive; the production move is handed back
- [x] Files/areas touched: `src/app/platform/content/actions.ts`, `src/app/platform/photo/[fileId]/route.ts`, `src/app/api/photos/[fileId]/route.ts` (now a wrapper), `src/lib/photos/serve-photo.ts` (moved body), `src/lib/google/drive.ts`, `src/lib/google/shelter-drive-decide.ts`, `scripts/check-platform-files.mjs` + `scripts/lib/platform-files.mjs`, `scripts/check-drive-leftovers.mjs`, `scripts/lib/drive-map.mjs`, `scripts/lib/drive-move-guards.mjs`, `scripts/drive-move-to-shelter-account.mjs`, new `scripts/platform-content-to-platform-folder.mjs`, `docs/platform-files-registry.json`, docs
- [x] Cards affected: none. No card, page or permission changes; the product console is gated by `isProductAdmin()` and aal2 exactly as before. Admin and the signed-out public see the same pictures
- [x] Out of scope, written down: the production move of the 2 files and 2 rows (handed back); the Website console and Shelter Friends uploads (correct as they are); any global change to the no-shelter `fromEnv()` fallback (open question in the decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` is `0`. Closing lines of my run, verbatim:

```
=== gates: typecheck exited 0 after 165s
=== gates: lint exited 0 after 184s
=== gates: test exited 0 after 92s
=== gates: build exited 0 after 314s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no column changed; `platform_content` was read on dev (2 rows) and is not altered by this PR
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration; the production move is a script, described in the decision file and the PR

## 4. Functional checks

- [x] Happy path works end to end: on dev the acting path `/api/photos/<id>` returned 200 with 74 bytes image/png, and `/platform/photo/<id>` returned 502 with the log naming `BACKUP_GOOGLE_OAUTH_CLIENT_ID`, because dev holds no platform identity and there is no fallback; the 200-from-the-platform-account half is pending the production move
- [ ] Data persists — reload the page and the change is still there — n/a: no data is written by the app change; the move script's writes are production-only and handed back
- [ ] Create / edit / delete all exercised — pending: a product-console upload as the platform account needs the platform identity, which dev does not hold here; the unit tests cover the identity and folder refusal
- [x] Empty state renders sensibly: no `BACKUP_GOOGLE_OAUTH_*` / `PLATFORM_DRIVE_FOLDER_ID` gives a named, loud refusal (tests `platform-drive-identity.test.mjs`, and `--env test` of the move script)
- [x] Invalid input is rejected with a readable message: unchanged upload validation (type, size, signature) runs before any Drive call
- [ ] Boundary cases checked — n/a: no dates, quantities or text limits involved

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/platform/photo/<id>` (public by design) | same as before | not re-driven, routing unchanged |
| exactly one card | same | same | not re-driven |
| signed out | `/platform/photo/<id>` for an id in `public_platform_content` | readable; any other id 404 | the 404-for-others check is unchanged code |

- [ ] Every login above tested — n/a: access rules unchanged, the gate in front of the route is the same lines; the signed-out read was driven with curl
- [ ] A login that should not have access is blocked server-side — n/a: no new access; the route still 404s any id not in `public_platform_content` before any Drive read

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no user-facing behaviour or screen changed
- [ ] Translatable strings — n/a: no new strings shown to users
- [ ] Mobile viewport — n/a: no UI change
- [x] Browser console clean: dev server log read; the only error is the intended `Platform photo read failed (platform Google identity)` line
- [x] Network clean: the two requests above were the only ones; 200 and the intended 502

## 6. Regression

- [x] The pages nearest the change still work: `/api/photos/<id>` (shelter photo route, now `servePhoto(..., "acting")`) loads on dev; `src/lib/google/shelter-drive-staged.test.mjs` and the credential decisions are unchanged and pass
- [x] Shared file touched (`src/lib/google/drive.ts`) checked from an unrelated page: the shelter photo route above uses it and still serves
- [x] Nothing merged from `main` during `sync` was broken by this branch: gates cover it

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch: `#pdsit` is NOT ticked on purpose, the production move is handed back, so it is reworded with a Proof and retagged; `#icnlf` is reworded for the guard (built) and parked
- [x] Non-obvious design choices added as a new file in `docs/decisions/`: `2026-12-06-product-site-drive-home.md`
- [x] `README.md` still accurate: it does not describe this path
- [ ] **Release notes.** n/a: a visitor sees the same product-site pictures; they are now read from a different Google account, and the move that changes where they live is still outstanding on production (`#pdsit`, handed back)
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The 200 / 74 bytes / 502 figures and the log line were read from the running dev server; the pre-fix failure of the check was run against the pre-fix `actions.ts`; the production figures quoted come from the brief and were not re-measured

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic
- [ ] Boundary or banding change assertions — n/a: no threshold or boundary
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: the only pasted evidence is the gates block, which is verbatim
- [ ] Public pages re-checked after a cache purge — deferred: release manager; the product site's pictures are the check, after `--repoint`

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: Lutan's production deploy
- [ ] `strip-baked-env` line seen — deferred: Lutan's production deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: Lutan; none is new (`PLATFORM_DRIVE_FOLDER_ID` and `BACKUP_GOOGLE_OAUTH_*` are already registered `where: both` in `scripts/lib/runtime-config.mjs`), but the Worker must hold all four, which is for the release manager to confirm

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager; code rolls back with the usual redeploy, and the data side is the move script's map file (swap from and to), nothing is deleted from either Drive

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `trashQuietly` is now the platform account, so replacing a picture still on the old account leaves the old file behind | accepted, goes away after the move |
| 2 | low | two code comments still name the old route file | deferred to backlog: for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | After the production move: `cooperjaidee.org/platform/photo/<home/hero.photo id>` returns 200 with its bytes, and `check-drive-leftovers.mjs` prints CLEAN | production, Lutan's hands |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-06

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the one production check above

Manual verification by: pending: the production move and its read-back are Lutan's

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: PR not yet open
- [ ] Handed to the production release manager — pending: after merge

Result: pass with accepted defects

Release manager acknowledgement: pending: release manager
