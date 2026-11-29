# Feature test plan

## Header

| | |
|---|---|
| Feature | The Pi's nightly Drive mirror walks every shelter with a connected Drive, each into its own folder, decrypting stored connections on the Pi; a connected shelter it could not copy is named and fails the run |
| Backlog item | `docs/backlog.md` → `#mrmlt` (left open, see §7) |
| Branch / worktree | `claude/drive-mirror-multi-shelter` @ `C:\Development\Animal_Shelter_drive-mirror-multi-shelter` |
| Dev server | n/a: the change is a Pi script and a comment; no page renders it |
| PR | see the PR this plan ships in |
| Tested by / date | Claude / 2026-11-29 |
| Carries a migration? | no (reads `shelters` and `shelter_drive_credentials`, 0404, as they are) |
| Tested at SHA | `39a544775` (gates, §2); the commit adding this paste changes only this file |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: one nightly run covers every connected shelter, a shelter it could not cover is named, and `status.json` says which shelters were covered and when each last succeeded
- [x] Files/areas touched listed: `scripts/pi/drive-mirror.mjs`, `scripts/pi/drive-mirror-shelters.mjs` + `.test.mjs` (new), `src/lib/status/pi-jobs.ts` (one comment), `src/lib/status/pi-jobs.test.mjs` (one test), `docs/pi-hosting.md`, `docs/decisions/2026-11-29-drive-mirror-multi-shelter.md`. Of `src/lib/status/`, only `MIRROR_SPEC`'s file was touched, and not in shape; `health.ts`/`alerts.ts` untouched
- [x] Cards affected identified: none. No page, route or gate changes; the mirror runs as a Pi service, not as a login
- [x] Anything explicitly **out of scope** written down: `#pimir`'s reboot proof (Lutan's); a per-shelter tile on System status (the `shelters` map is there for it, nothing reads it yet); the alert mail (`#upsml`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (backlog files only)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` `0`:

```
=== gates: typecheck exited 0 after 21s
=== gates: lint exited 0 after 276s
=== gates: test exited 0 after 101s
=== gates: build exited 0 after 132s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration; the script only reads rows
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: a real run against dev into a scratch folder copied the fallback shelter's Drive into `<dest>/lanna` (35 files) and wrote `status.json` with a `shelters` map (output below)
- [ ] Data persists — n/a: nothing is saved in the app
- [ ] Create / edit / delete all exercised — n/a: no such actions
- [x] Empty state renders sensibly: nine dev shelters with no Drive were listed `not-connected` and did not fail the run
- [x] Invalid input is rejected with a readable message, not a crash: `test-shelter-2`, which has a connection dev cannot decrypt (no `DRIVE_CREDENTIALS_KEY` in `.env.local`), was **named**, kept out of the copy, and failed the run with exit 1; `--shelter` refuses with a sentence; incomplete rows, no Drive folder, unsafe keys (`_mirror`, `../x`) and a half-set platform identity each give a named failure (`drive-mirror-shelters.test.mjs`, 7 tests)
- [x] Boundary cases checked: a staged row on the fallback shelter is not its account yet; a non-fallback shelter with no row is never given the fallback's account; `pi-jobs.test.mjs` shows a run with one shelter not copied is amber naming it, and red once old even though the other shelter copied

The dev run, unedited except that per-file "cannot be exported" lines are filtered out:

```
drive-mirror: test-shelter-2: NOT COPIED: its stored Google connection could not be read: DRIVE_CREDENTIALS_KEY is not set, so a shelter's stored Google credentials cannot be read or written. Set it as a secret in this environment.
drive-mirror enq-proof-mwp6uc6h: not-connected: no Google Drive connected
drive-mirror lanna: ok
drive-mirror pcf-proof: not-connected: no Google Drive connected
drive-mirror pcf-proof2: not-connected: no Google Drive connected
drive-mirror proof-b: not-connected: no Google Drive connected
drive-mirror rehearsal-2026-11-20: not-connected: no Google Drive connected
drive-mirror test-shelter-2: failed: its stored Google connection could not be read: DRIVE_CREDENTIALS_KEY is not set, so a shelter's stored Google credentials cannot be read or written. Set it as a secret in this environment.
drive-mirror trial-proof: not-connected: no Google Drive connected
drive-mirror trial-wipe-proof: not-connected: no Google Drive connected
drive-mirror tstrmmx14xtwh: not-connected: no Google Drive connected
drive-mirror FAILED: not copied: test-shelter-2: its stored Google connection could not be read: DRIVE_CREDENTIALS_KEY is not set, so a shelter's stored Google credentials cannot be read or written. Set it as a secret in this environment.
exit 1
```

`--plan` against UAT (one shelter, key present), which copied nothing:

```
drive-mirror --plan lanna: walk: token ok, folder 17VR4_…
exit 0
```

**What was NOT observed, said plainly:** a second shelter's Drive actually being copied. On dev the second connected shelter could not be decrypted (no key locally), and UAT and production each have one shelter. The decrypt-and-walk path for a second shelter is proved by unit test against the decision rule, and the walk itself is the same code that copied `lanna`. It was not run end to end against a second real Drive.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | — | no page, route or gate changed | — |

- [ ] Every login above tested — n/a: no login reaches this; it is a Pi service
- [ ] A login that should not have access is blocked server-side — n/a: no new route

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe the mirror
- [ ] Translatable strings — n/a: no user-visible strings
- [ ] Mobile viewport (375px) — n/a: no page
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work: `pi-jobs.test.mjs` (14 tests, including the two pinned to the Pi's real 2026-11-29 status file) passes, so the existing tile reads the old and new shapes alike
- [x] Any shared file touched checked from a second page: `check-hard-coded-security.mjs` ("no coded security outside the Admin bypass") and `check-no-lanna-literal.mjs` ("no unrecorded Lanna literal") both clean locally
- [x] Nothing merged from `main` during `sync` was broken by this branch (backlog files only)

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#mrmlt`'s own proof (a second shelter folder appearing on production after a second shelter connects, with nothing edited on the Pi) cannot happen until there is a second shelter; the code half is done and the note goes on the `backlog` branch
- [x] Non-obvious design choices added as a new file in `docs/decisions/`: `2026-11-29-drive-mirror-multi-shelter.md` (where the key lives and why, the status contract, gone-detection per shelter, `--plan`)
- [x] `README.md` still accurate (it does not describe the mirror); `docs/pi-hosting.md` updated
- [ ] **Release notes** — n/a: nothing a shelter user can see; the mirror is a Pi service and its tile reads the same fields as before
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned**, except the one marked not established in the decision file: whether the Pi's own env file carries the key

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: the mirror runs only on the production Pi (`/mnt/lanna-mirror`); the test clone has no mirror service
- [ ] **On the production Pi, after the release that carries this reaches it:** `node scripts/pi/drive-mirror.mjs --env-file .env.deploy.production --dest /mnt/lanna-mirror --plan` prints `lanna: walk: token ok` — pending: Lutan, after the next production Pi deploy (the Pi read was refused to this session)
- [ ] Timezone-sensitive behaviour proved — n/a: no dates derived
- [x] **For a boundary or banding change, the assertions cover both sides**: connected vs not-connected, staged vs live, fallback vs other shelter
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** (the per-file skip lines filtered out, as stated)
- [ ] Public pages re-checked after a cache purge — n/a: no public page

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists — n/a: none new. `DRIVE_CREDENTIALS_KEY` is already registered `where: "both"` and set in production's deploy file; until a second production shelter connects it is not read

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated: redeploy the Pi at the previous release. `state.json` entries this run stamped with `base` are read by the old script as before (it ignores the extra field)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Whether the production Pi's own `.env.deploy.production` carries `DRIVE_CREDENTIALS_KEY` is not established | accepted: irrelevant until a second production shelter connects, and then it fails loudly by name; `--plan` answers it |
| 2 | low | `--plan` first ran on into a real copy (`exitWith` returns by design) | fixed before commit: the run is now its own function |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | `--plan` on the production Pi after the release | the Pi, Lutan |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the production Pi `--plan` check

Manual verification by: pending: Lutan, the production Pi `--plan` after the next release

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's own diff and the body names it
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
