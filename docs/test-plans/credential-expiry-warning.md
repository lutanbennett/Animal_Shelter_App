# Feature test plan

## Header

| | |
|---|---|
| Feature | Credential expiry tile on System status, plus a release-time script for the deploy-side tokens |
| Backlog item | `docs/backlog.md` → `#cftkx` |
| Branch / worktree | `claude/credential-expiry-warning` @ `C:\Development\Animal_Shelter_credential-expiry-warning` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3011` |
| PR | see the PR this file is in |
| Tested by / date | Claude, 2026-11-29 |
| Carries a migration? | no |
| Tested at SHA | 5dc0f459e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: Settings → System status asks Cloudflare, with each token the app holds, whether it still works and when it lapses (amber at 42 days, red at 14, alert mail on red), and `scripts/check-credential-expiry.mjs` does the same at release time for the deploy-side tokens.
- [x] Files/areas touched listed: `src/lib/status/credentials.ts` (new), `health.ts`, `alerts.ts`, `health-feed.ts`, `src/app/admin/status/page.tsx`, en/th dictionaries, `scripts/check-credential-expiry.mjs` (new), `docs/release-procedure.md`, `docs/env-reads-allowlist.json`, `src/lib/releases.ts`.
- [x] Cards affected identified: none. System status is Admin-only (`requireAdminUser`), which sits outside the card system; no card's behaviour changes. Signed-out public unaffected.
- [x] Anything explicitly **out of scope** written down: the three tunnel tokens (held nowhere here), `SUPABASE_ACCESS_TOKEN` (no cheap expiry read found), Google tokens (no date; existing heartbeats cover them). All in the decision file.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` four gates all `0`

```
=== gates: typecheck exited 0 after 12s
=== gates: lint exited 0 after 192s
=== gates: test exited 0 after 42s
=== gates: build exited 0 after 68s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven in headless Chrome as the dev Admin login on :3011. Tile read back as text in each state (see Evidence).
- [ ] Data persists — n/a: the tile stores nothing; the alert run's rows in `status_alert_checks` are the existing mechanism and were read back as the mail in the dev log
- [ ] Create / edit / delete — n/a: read-only tile, no create/edit/delete
- [x] Empty state renders sensibly: no token held → grey "off" with "This server holds no Cloudflare token" (unit test `no token held is grey`; dev's own `.env.local` holds none)
- [ ] Invalid input — n/a: no input
- [x] Boundary cases checked: unit tests at exactly 42 days (amber), 43 (green), 14 (red), negative days (expired), unreachable (amber), refused/disabled/expired (red), and the soonest of two tokens deciding

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /admin/status with the new tile | sees it | sees it (driven) |
| exactly any card | n/a | unchanged: the page's guard is `requireAdminUser`, untouched | not re-tested, guard not changed |
| signed out | n/a | unchanged: redirected to sign-in | not re-tested, guard not changed |

- [ ] Every login above tested — n/a: the page's access guard is unchanged; only a tile inside it was added
- [ ] Blocked server-side — n/a: the page's access guard is unchanged

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual updated — n/a: System status's manual topic lists no individual tiles
- [x] Translatable strings go through the translation path: en and th dictionary keys added (`admin.status.tiles.credentials`)
- [ ] Mobile viewport — n/a: the tile reuses the page's existing `Tile` layout, same as the ten beside it
- [ ] Browser console clean — n/a: server-rendered tile with no client code
- [x] Network clean: the only outbound call is Cloudflare's verify endpoint; refused answers are judged, not thrown

## 6. Regression

- [x] The pages nearest the change still work: /admin/status loaded with all other tiles rendering, and the alert run (Run the alert check now) completed twice
- [ ] Shared file loaded from a second page — n/a: no shared nav/manual file touched; the dictionary keys are new and additive
- [x] Nothing merged from `main` during `sync` was broken by this branch: the merge brought backlog files only

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added: `docs/decisions/2026-11-29-credential-expiry-warning.md`
- [x] `README.md` still accurate (it does not list System status tiles)
- [x] **Release notes.** An Admin will see a new tile; `unreleased` gained an `admin: true` line in this PR. Nothing is outstanding before it is true: the tile reads the tokens each environment already holds.
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Token states were read live by the script; the tile states and both mails were driven and read back.

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — deferred: release manager (none expected: days are counted from UTC instants)
- [ ] Boundary assertions both edges — deferred: release manager (unit tests already cover 14/42 on both sides)
- [ ] Evidence unedited — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] Supabase ref line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret exists in production — deferred: release manager (no new secret; `CREDENTIAL_EXPIRY_SIMULATE_DAYS` must never be set)

### Migration ordering — *skip if no migration*

- [ ] Both migration and code — deferred: release manager (no migration)
- [ ] Production dry-run — deferred: release manager (no migration)
- [ ] Backup fresh — deferred: release manager (no migration)
- [ ] Apply plan — deferred: release manager (no migration)

### Rollback

- [ ] Rollback position — deferred: release manager (code only; a Pi `--ref` rebuild reverts it fully)

## Evidence

Live read, `node scripts/check-credential-expiry.mjs` in the main checkout, 2026-11-29 (names and dates only):

```
test (.env.deploy.test)
  CLOUDFLARE_API_TOKEN               ok        active no expiry
uat (.env.deploy.uat)
  CLOUDFLARE_API_TOKEN               ok        active no expiry  [same token as test/CLOUDFLARE_API_TOKEN]
  CLOUDFLARE_PURGE_TOKEN             ok        active no expiry
production (.env.deploy.production)
  CLOUDFLARE_API_TOKEN               ok        active no expiry  [same token as test/CLOUDFLARE_API_TOKEN]
  CLOUDFLARE_PURGE_TOKEN             ok        active no expiry
  CLOUDFLARE_ANALYTICS_TOKEN         ok        active no expiry
No token dead or lapsing within 14 days (warns from 42).
```

Tile, driven (dev, `CLOUDFLARE_ANALYTICS_TOKEN` set to a dummy value; "Simulated" states use the dev-only `CREDENTIAL_EXPIRY_SIMULATE_DAYS`, which replaces Cloudflare's answer with an active token expiring in n days):

- Real Cloudflare call, dummy token: **Not working** — "CLOUDFLARE_ANALYTICS_TOKEN: Cloudflare no longer accepts it (refused)."
- Simulated 100 days: **OK** — "working, expires 9 Mar 2027 (100 days from now)."
- Simulated 30 days: **Look at this** — "expires in 30 days … Simulated (CREDENTIAL_EXPIRY_SIMULATE_DAYS)."
- Simulated 7 days: **Not working** — "expires in 7 days … Simulated."

Alert path, dev log (mail printed, not sent): two runs with the refused token → run 1 "no mail", run 2 one mail `Subject: [localhost:3011] Not working: Credential expiry` naming the setting, no value; then two runs at simulated 100 days → `Subject: [localhost:3011] Working again: Credential expiry`. **Not proved on a deployed Worker**: the mail binding there is the same `send()` path every other tile already uses.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The first mail wording pointed admins at "Lutan's Desktop", but the mail goes to every admin of every shelter | fixed: now "The person who runs the deployment keeps the list" |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: nothing for a person to look at; every state was driven and read back

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: done when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass
