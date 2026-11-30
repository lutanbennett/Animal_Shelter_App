# Feature test plan

## Header

| | |
|---|---|
| Feature | Alert tile and alert recipients follow the audience, and no role is named |
| Backlog item | `docs/backlog.md` → `#sccs7` |
| Branch / worktree | `claude/status-mail-audience` @ `C:\Development\Animal_Shelter_status-mail-audience` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | opened from this branch after this commit |
| Tested by / date | Claude (Sonnet 5.5), 2026-11-30 |
| Carries a migration? | no |
| Tested at SHA | 0b78120b3 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a shelter's System status names only that shelter's open alerts and its own share of the last mail, `/platform` shows them all, and the calendar poll mails the polled shelter's admins through `adminEmailsOf` with `adminEmails()` deleted
- [x] Files/areas touched listed: `src/lib/status/scope.ts` (+ test), `src/lib/status/alerts.ts`, `src/app/admin/status/alert-tile.tsx` (new), `src/app/admin/status/page.tsx`, `src/app/platform/page.tsx`, `src/lib/clinics/calendar-poll.ts`, `src/lib/shelter-settings.ts`, both registries, en/th dictionaries, `src/lib/releases.ts`, a comment in `worker/trial-notice.mjs`
- [x] Cards affected identified: none. No card, grant or `src/lib/permissions/` file changed; `/admin/status` stays Admin-only and `/platform` stays the product-administrator list. Signed-out public unaffected
- [x] Out of scope written down: the `shelterNames()` used in the calendar notice's wording still reads the request's shelter (none on the cron), and `dev-signin.mjs --shelter` fails on a shelter whose Admin role has a key other than `admin`; both are in the PR body for the planner

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (merge `0b78120b3`, backlog files only)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` is `0`:

```
=== gates: typecheck exited 0 after 120s
=== gates: lint exited 0 after 1987s
=== gates: test exited 0 after 61s
=== gates: build exited 0 after 321s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration; the per-audience shares ride in the existing `status_alert_runs.mailed` jsonb
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data): dev's runs recorded before the change have no shares and were read whole on both pages (07:30 run, "reached 1, skipped 3"), as designed — n/a: no migration, but checked anyway as described
- [ ] Constraints exercised in a harness — n/a: no migration, no constraint
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven headless Chrome on dev, `lanna` Admin, `/admin/status` at 03:44 UTC named only "Backup copy of your Drive (lanna)" where `main`'s code at 03:41 named "Scheduled jobs, Backup copy of your Drive (lanna), Backup copy of your Drive (sccs7-other)"; `/platform` named all three
- [x] Data persists: Send a test alert pressed at 03:48, read back from `status_alert_runs` as `mailed.audiences = [shelter:<lanna id> sent=4]`, and shown on reload as "Last mail (test) … reached 4, skipped 0"
- [ ] Create / edit / delete — n/a: the tile reads only; the one write (a test run) is covered by the line above
- [x] Empty state renders sensibly: `proof-b`'s Admin, with no open alert of its own, saw no "not recovered" line at all
- [ ] Invalid input — n/a: no input on this tile
- [x] Boundary cases checked in `scope.test.mjs`: unknown check key, `drive` with no shelter, a page with no shelter key, a run recorded before the shares, a run with no share for this shelter, `shelter:unknown`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin of `lanna` (also a product administrator on dev) | `/admin/status`, `/platform` | own rows on the first, every row on the second | as expected |
| admin of `proof-b` (not a product administrator) | `/admin/status` only | none of `lanna`'s or the platform's rows; not `lanna`'s test; `/platform` draws nothing | as expected |
| exactly one card | n/a: both pages are outside the card system (Admin bypass, product-administrator list); unchanged | n/a: not reachable | n/a: not tested, unchanged gates |
| signed out | n/a: both pages unchanged and redirect to sign-in | n/a: unchanged | `/platform` sent the second login's absent session to `/login` during setup |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side: `proof-b`'s Admin loaded `/platform` directly and the page drew no Alerts section (the page's unchanged product-administrator gate)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe the alert tile's list; the tile's own help line was reworded instead
- [x] Translatable strings go through the translation path: `how` reworded and `howPlatform` added in both `en.ts` and `th.ts`
- [ ] Mobile viewport — n/a: no layout change; the tile is the same component in the same grid
- [ ] Browser console clean — n/a: driven headless, console not captured; no client code changed (`AlertActions` untouched)
- [ ] Network clean — n/a: server-rendered tile, no new requests

## 6. Regression

- [x] The pages nearest the change still work: `/admin/status` and `/platform` both rendered every section during the readings, Health tiles included
- [x] Shared file touched checked by loading another page: `shelter-settings.ts` gained a function; `/admin/status` (which also uses `shelterNames`/`driveRootFolderId` paths through the Drive tiles) loaded and drew its Drive tiles
- [x] Nothing merged from `main` during `sync` was broken: the merge brought only backlog files

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-11-30-alert-tile-and-recipients-by-audience.md`
- [ ] `README.md` still accurate — n/a: README does not describe the alert tile or its recipients
- [x] **Release notes.** One `admin: true` line in `unreleased`: the tile lists only your shelter's alerts and mail, and the calendar cancellation mail goes to your shelter's admins only. Nothing outstanding: no deploy step beyond the ordinary release
- [x] Commit messages say why, not just what
- [x] Claims were measured: the before/after lines, the recorded share and the second login are quoted from runs, with times, in the decision file

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — deferred: release manager (none expected; nothing here derives a date)
- [ ] Boundary or banding change — deferred: release manager (none; no threshold changed)
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] Supabase project ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — deferred: release manager (none added)

### Migration ordering — *skip if no migration*

- [ ] Migration and code together — deferred: release manager (no migration)
- [ ] Production dry-run — deferred: release manager (no migration)
- [ ] Backup for a destructive migration — deferred: release manager (no migration)
- [ ] Apply plan — deferred: release manager (no migration)

### Rollback

- [ ] Rollback position — deferred: release manager (code only; runs written by the new code carry an extra `audiences` key the old code ignores)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | `/admin/status` read its own `shelters.key` as the signed-in user, which no login may read (0382), so it was always null | fixed (`actingShelterKey()`) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none: both views were driven and read on dev | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-11-30

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing for a person to look at; both audiences were driven and read on dev

### Result

- [ ] Open defects — n/a: the one defect found is fixed
- [ ] Checklist pasted into the PR — pending: done when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: at the next release
