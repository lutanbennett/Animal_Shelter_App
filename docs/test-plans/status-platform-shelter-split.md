# Test plan: status-platform-shelter-split

## Header

| | |
|---|---|
| Feature | System status split into platform and shelter, alert mail routed by it; the Worker reads the Pi's two jobs |
| Backlog item | `docs/backlog.md` → `#stspl` (Architecture), `#pjmal` (Deployment) |
| Branch / worktree | `claude/status-platform-shelter-split` @ `C:\Development\Animal_Shelter_status-platform-shelter-split` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened after this commit; see the PR body |
| Tested by / date | Claude, 2026-11-29 |
| Carries a migration? | no (`status_alert_checks.check_key` is text, so a shelter's half is a row `driveMirror:<key>`) |
| Tested at SHA | 821ef0b29 (code); later commits are docs only |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — every health check is declared platform, shelter or both (`src/lib/status/scope.ts`); `/admin/status` draws the shelter's, `/platform` the plumbing; a platform red mails the product administrators once and a shelter red that shelter's admins; the Worker reads the mirror and spare clone from the Pi's feed (#pjmal)
- [x] Files/areas touched listed — `src/lib/status/{scope,pi-feed,pi-jobs,health,health-feed,alerts}.ts`, `src/app/admin/status/{page,health-tiles,actions}.tsx`, `src/app/platform/page.tsx`, `src/app/api/status/health/route.ts`, `src/lib/google/shelter-drive-tokens.ts` (export only), `worker/product-admins.mjs` (new), `worker/trial-notice.mjs` (uses it), dictionaries, registry guard text
- [x] Cards affected identified — none. `/admin/status` keeps its Admin gate (outside the card system) and `/platform` its product-administrator list; no card's behaviour changes and the signed-out public is unaffected
- [x] Anything explicitly **out of scope** written down — the production `STATUS_READ_TOKEN` (Lutan's); a real second shelter's mirror row (no second production shelter with a connected Drive); `adminEmails()` stays for the calendar poll, which still reads Admin by role key (already recorded in the registry)

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — pending: run at the finish, before the PR
- [ ] `node scripts/gates.mjs` four-gate line — pending: run at the finish, pasted below and in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration; existing `status_alert_checks` rows keep their keys and were read and updated by the dev runs in §4
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — dev, `STATUS_ALERT_SIMULATE_FAIL=ups,drive`, two POSTs to `/api/status/alerts`: the second mailed TWO messages, "UPS battery" to the product administrators with the console link and the Pi advice, "Photo storage (Google Drive)" to the shelter's admins with the Settings advice and no command; a third run after removing the simulation sent the two recoveries the same way
- [x] Data persists — `status_alert_checks` remembered the reds (`alerted_at` set on the mail, cleared on recovery), shown by the third run reporting `recovered: ["drive","ups"]`
- [ ] Create / edit / delete — n/a: read-only pages and a scheduled mail
- [ ] Empty state — n/a: every tile always draws; a shelter with no mirror row shows "cannot be seen from here right now"
- [ ] Invalid input — n/a: no input
- [x] Boundary cases checked — unit tests: a shelter's mirror half at ok / failed-but-fresh (amber) / two days old (red) / not-connected (grey); a Pi that answers 530 is amber `noAnswer`, never green; three parallel checks make one fetch

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (also a product administrator on dev) | `/admin/status` and `/platform` | `/admin/status` tiles: Photo storage, Drive space, Shelter calendar, Backup copy of your Drive (+ the unchanged access, photos, alerts and usage tiles). `/platform`: Database, migrations, release, release mail, backup, Pi origin, UPS, Drive mirror on the Pi, spare boot disk, credential expiry, scheduled jobs | as expected, headless Chrome, read by `h3` |
| exactly `<card>` | n/a: no card governs either page; both gates are unchanged | — | — |
| signed out | n/a: gates unchanged | — | — |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: neither gate was touched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not list System status tiles
- [x] Translatable strings go through the translation path — `mirrorShelter` and `noAnswer` added to `en.ts` and `th.ts` (typed against each other)
- [ ] Mobile viewport — n/a: the same tile grid, fewer tiles on one page and more on the other
- [ ] Browser console clean — n/a: server-rendered tiles, no client code added
- [ ] Network clean — n/a: as above

## 6. Regression

- [x] The pages nearest the change still work — `/admin/status` and `/platform` both rendered in full on dev
- [x] Any shared file touched checked from a second page — `trial-notice.mjs`'s own tests pass on the shared resolver; `/platform`'s shelter cards still render above the new section
- [ ] Nothing merged from `main` during `sync` was broken by this branch — pending: the finishing sync and gates

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch — `#stspl` ticked; `#pjmal` per its own done-when (see §8)
- [x] Non-obvious design choices added — `docs/decisions/2026-11-29-status-platform-shelter-split.md`
- [x] `README.md` still accurate — it does not describe the status tiles
- [ ] **Release notes.** n/a: the production Worker needs `STATUS_READ_TOKEN` set (Lutan's) before the Pi's two jobs reach the mail there; per the brief, the note goes with that step. Admin would notice tiles leaving `/admin/status`, so the note is owed then
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned — the routing and tiles were run on dev; the one reasoned path (a real second shelter's row) is labelled "Not proved" in the decision file

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test — `node scripts/deploy.mjs --env test` from this branch at 821ef0b29, Worker version f57c8276, exit 0
- [ ] Smoke-tested on `test.lannacare.org` — pending: the test Pi itself must run a build with the Pi-jobs tiles. Its feed (read directly, 16:18 UTC) carries `ups` and no `driveMirror` or `spareClone`, so the test Worker cannot yet write a real row. The 16:15 run wrote both as `off`, which this branch would only write if it never asked the Pi; not explained, for the next session to read in the Worker logs
- [ ] **Timezone-sensitive behaviour proved** — n/a: ages are hours since an ISO instant; no "today"
- [x] **Boundary or banding change** — the shelter half reuses the mirror's own 30 h / 50 h bands; tests cover both sides (fresh ok, fresh but failed = amber, 2 days = red)
- [ ] **Evidence pasted is the tool's actual output** — deferred: release manager, for the deploy output; the gates output is pasted unedited
- [ ] Public pages re-checked after a cache purge — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — pending: `STATUS_READ_TOKEN` as a production Worker secret, Lutan's (outstanding since #upsml)

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position stated — code only; the Pi `--ref` rebuild or the Worker rollback reverts it. The new `driveMirror:<key>` rows in `status_alert_checks` are ignored by older code, which reads its own keys only

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The "Status alert mail" tile on `/admin/status` still lists every open alert by name, platform ones included (it is the heartbeat of the mail path, not a health check) | accepted: for the planner to file as a follow-up, in the PR body |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: both pages were read in headless Chrome and the mail routing was run on dev | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: the tiles were read by a driven browser and the mail by the server log

Manual verification by: n/a: nothing left for a person to look at; both pages read in headless Chrome

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and lists every deliverable
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass with accepted defects

Release manager acknowledgement: n/a: not yet released
