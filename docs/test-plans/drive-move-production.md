# Feature test plan

## Header

| | |
|---|---|
| Feature | A guarded production path for the Drive move script |
| Backlog item | `docs/backlog.md` → `#rqv5c` |
| Branch / worktree | `claude/drive-move-production` @ `C:\Development\Animal_Shelter_drive-move-production` |
| Dev server | n/a: operator scripts only, no page |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | 9520dc5dd |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: operator scripts run from a terminal; no card, page or sign-in is involved
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

One sentence: `scripts/drive-move-to-shelter-account.mjs` can now be pointed at production, but only with a fresh local production backup, a typed confirmation for each step, a matching env, and an existing shelter connection.
Touched: `scripts/drive-move-to-shelter-account.mjs`, `scripts/lib/drive-move-guards.mjs` (new), `scripts/drive-move-guards.test.mjs` (new), `scripts/check-drive-leftovers.mjs`, `.gitignore`, `docs/decisions/2026-12-01-drive-move-production-path.md`, `docs/drive-move-production-run.md`.
Out of scope: running anything on production, the Director's Connect press, the backlog title rewrite (done on the `backlog` branch after merge), and `drive-remap-ids.mjs` (unchanged, still refuses production).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`: four gates, each exit code 0, closing lines pasted exactly as the run printed them

```
=== gates: typecheck exited 0 after 306s
=== gates: lint exited 0 after 757s
=== gates: test exited 0 after 97s
=== gates: build exited 0 after 394s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: the copy and go-live were proved on dev (2026-11-22) and UAT (2026-11-23, 912/912) and this change does not touch them; a production run is Lutan's, after the Director connects
- [ ] Data persists — reload the page and the change is still there — n/a: no page
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no page and nothing written in this proof
- [x] Empty state renders sensibly (no rows yet)
- [x] Invalid input is rejected with a readable message, not a crash
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

Empty state: dev dry run, `--env test --shelter lanna` (no connection row, the same shape as production) printed "There is nowhere to move the files to yet … presses Connect …" and stopped; `--shelter test-shelter-2` (live row) printed the already-live refusal. Invalid input and boundaries: `scripts/drive-move-guards.test.mjs`, 6 tests passing: wrong env file, no backup, test-env backup name, empty file, unencrypted dump, old name, fresh name on an old file, future date, same account in another case, mistyped phrase.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | operator script | no sign-in involved | n/a |

- [ ] Every login above tested — n/a: no sign-in; the script runs with the environment's database token
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no URL

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no page
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no user-facing change; the operator steps are in `docs/drive-move-production-run.md`
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no app strings
- [ ] Mobile viewport (375px) — n/a: no page
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared app file touched; the new lib is used by two scripts only
- [x] Nothing merged from `main` during `sync` was broken by this branch

Nearest: dev and UAT behaviour of the move script is unchanged apart from the env-match check, and both dev refusals above ran through the edited script. `check-drive-leftovers.mjs --env test` with no map still prints its usage refusal.

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: the move has not happened; the title is rewritten on the `backlog` branch after merge
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [ ] `README.md` still accurate — n/a: README does not describe the move script
- [ ] **Release notes.** — n/a: an operator script no shelter user or Admin meets in the app; nothing appears, moves or disappears until Lutan's run
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: scripts run from a checkout, not deployed
- [ ] Deployed SHA matches the tested SHA — n/a: nothing deployed

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: nothing in the Worker or app changed
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing deployed
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: the backup age is compared in UTC instants on both sides (name parsed as Z, file time as an instant); unit-tested with fixed instants
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: covered in section 4 by the old and future backup tests; no deployed band
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — n/a: the only pasted output is the gates block, copied from the run
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — n/a: no migration; the move's own backup is enforced by the script
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. — n/a: no deploy; reverting the PR restores the blanket refusal

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-drive-leftovers.mjs`, the run's last step, refused production | fixed in this PR |
| 2 | low | the move maps were not gitignored in a public repo | fixed in this PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The first real production exercise: the dry run, read by Lutan after the Director connects | `docs/drive-move-production-run.md`, step 3 |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan's dry run after the Director's Connect press

Manual verification by: pending: Lutan's production dry run, step 3 of docs/drive-move-production-run.md

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is linked from the PR body, which is how this repo carries it
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass
