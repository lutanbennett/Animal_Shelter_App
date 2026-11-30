# Feature test plan — shelter-offboarding

## Header

| | |
|---|---|
| Feature | Offboarding a shelter that leaves: one runbook, a readable export beside the database one, and the Pi's Drive mirror skipping a closed shelter |
| Backlog item | `docs/backlog.md` → `#offbd` (**left open**: the address (b) and retention are Lutan's, pending) |
| Branch / worktree | `claude/shelter-offboarding` @ `C:\Development\Animal_Shelter_shelter-offboarding` |
| Dev server | `next dev` on port 3009 (`preview_start` name `dev`), used for the console Close and Reopen presses |
| PR | opened after this commit |
| Tested by / date | Claude / 2026-11-30 |
| Carries a migration? | no |
| Tested at SHA | `1f024c56f` (after sync with `origin/main`) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the item's handover: an ordered runbook (`docs/shelter-offboarding.md`), the dump in a form a person can open (`shelter-export.mjs --readable`), a written answer for each of (a)–(e) and retention, and nothing left running against a closed shelter
- [x] Files/areas touched listed — `scripts/shelter-export.mjs`, `scripts/lib/shelter-export.mjs`, `scripts/check-shelter-export.mjs`, `scripts/decrypt-backup.mjs`, `scripts/pi/drive-mirror.mjs`, `src/lib/releases.ts` (one note), `README.md`, `docs/shelter-offboarding.md`, `docs/shelter-onboarding-runbook.md` (a pointer), `docs/decisions/2026-11-30-offboarding-a-shelter.md`, this plan
- [x] Cards affected identified — none. No page, action or card changed; the console presses used are the existing Close and Reopen (product administrator at aal2, outside the card system). The signed-out public is unaffected beyond what Close already did
- [x] Anything explicitly **out of scope** written down — a press to clear a closed shelter's stored Google connection (needs a migration; for a schema stream); deciding the address (b) and retention (Lutan's); the alert code in `src/lib/status/alerts.ts` (another stream's this batch, not edited); a guard for the Pi's jobs like `check-scheduled-jobs.mjs` (for the planner)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in; one conflict in `src/lib/releases.ts` (two new notes on the same line), both kept
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck exited 0 after 45s
=== gates: lint exited 0 after 153s
=== gates: test exited 0 after 37s
=== gates: build exited 0 after 133s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration in this PR
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration in this PR
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end — on dev with a throwaway shelter `trial-offbd`: `--prove --readable` printed `ok` for (a), (b), (c) and the new (d) and `PROOF PASSED`; the real console press closed it; the resolver returned `{"id":null,"site":null,"archived":true}` for its address; a signed-in aal2 request with no shelter header read 0 of its residents; `--out --readable` wrote both encrypted files; `decrypt-backup.mjs` opened both; Windows `Expand-Archive` unzipped the readable copy and its `README.txt` names the shelter; Reopen put the address back (`archived: false`). Full output in the decision file, "Proof"
- [x] Data persists — reload the page and the change is still there — after Close and after Reopen, read back from the database rather than the screen: `archived_at` set then null, and 8 residents, the Drive row and the address present while closed
- [x] Create / edit / delete all exercised (whichever the feature has) — the feature's two writes are Close and Reopen, both pressed; the export writes files only, both written and opened
- [x] Empty state renders sensibly (no rows yet) — a table with no rows for the shelter is left out of the readable copy and the README says so ("any table with no rows for you")
- [x] Invalid input is rejected with a readable message, not a crash — `decrypt-backup.mjs` now names what it decrypted and refuses anything that is neither a dump nor an export; `shelter-export.mjs` refuses unknown flags before reading anything (existing `#sflag` check, `--readable` added to its list); a row of another shelter in the readable copy stops the export with `REFUSED` (`foreignRows`, asserted in `check-shelter-export.mjs`)
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — `check-shelter-export.mjs` round-trips a value with a comma, quotes, CR/LF, a JSON object, a null and Thai through CSV and zip unchanged; Thai residents' names read back correctly through Windows' own `Import-Csv`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| a product administrator at aal2 (throwaway `--label offbd` login, outside the card system) | Product admin → Close / Reopen | presses work | Closed, then Reopened, both read back |
| a signed-in login with no shelter header (as every login is for a closed shelter) | `residents` of the closed shelter | 0 rows | 0 rows |
| signed out | the closed shelter's address | no shelter | resolver returned `id: null, archived: true` |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — read through the database as an authenticated aal2 login with no shelter header: 0 rows; the resolver, which the Worker asks, returns no shelter

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no page or nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: offboarding is an operator procedure, not a screen shelter staff use; the runbook is its document
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no new app strings; the release note is translated through the release path like every other
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI change
- [ ] Browser console clean — no errors or React warnings — n/a: no UI change; the Close and Reopen presses are existing screens driven headless
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no UI change

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — Product admin's shelter list, a shelter's Close tab and a closed card's Reopen, driven in headless Chrome; `check-shelter-export.mjs` passes; `node --test scripts/pi/drive-mirror-shelters.test.mjs` passes; `check-scheduled-jobs.mjs` all `ok`
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — the shared library touched is `scripts/lib/shelter-export.mjs`; its existing callers (the SQL export and `--prove` checks (a)–(c)) were run and passed in the same proof; `decrypt-backup.mjs`'s backup path still requires `PGDMP` for a dump and names it
- [x] Nothing merged from `main` during `sync` was broken by this branch — the gates above ran after the merge

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: left open on purpose; the address (b) and the retention answer are Lutan's and pending, and they are clauses of its DONE WHEN
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `2026-11-30-offboarding-a-shelter.md`
- [x] `README.md` still accurate — "Exporting one shelter" gained the `--readable` paragraph and the pointer to the runbook
- [x] **Release notes.** — `unreleased` gained one Admin-only line (`admin: true`): a leaving shelter can now be handed its records as spreadsheets as well as a database copy. True from the merge: the export runs from `main` with no deploy
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — the mirror fault was measured (its query against dev included the closed shelter before the fix and not after); the `decrypt-backup.mjs` fault was read in the code and then proven fixed by opening both files; the Worker jobs' behaviour is `check-scheduled-jobs.mjs` output

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: the only deployed change is one release-note line and a Pi script; nothing the Worker serves behaves differently
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no page changed
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing derives a date; the export stamps a UTC time in a file name and the README only
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no threshold or band
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — deferred: release manager (the gates block above and the decision file's proof block are pasted output)
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or environment variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — deferred: release manager (no schema; reverting the merge reverts all of it; the mirror change takes effect only when the Pi is next released)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | The Pi's Drive mirror walked closed shelters: a shelter that left and revoked access would fail the mirror and raise a `driveMirror:<key>` alert nightly | fixed (`scripts/pi/drive-mirror.mjs`; live on the Pi's next release) |
| 2 | medium | `decrypt-backup.mjs` refused anything that was not a `pg_dump` archive, so no shelter export could be opened with it (the onboarding runbook's step) | fixed |

## Left for manual verification

| What | Why Claude could not | Who |
|---|---|---|
| Open the readable copy in Excel and read a Thai name | Opened with Windows' own unzip and `Import-Csv`; Excel itself was not opened | Lutan, at the first real handover |

## Sign-off

Automated checks by: Claude  Date: 2026-11-30

Manual verification by: pending: Lutan opening a readable copy in Excel at the first real handover

Result: pass
