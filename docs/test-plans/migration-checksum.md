# Feature test plan — migration-checksum

## Header

| | |
|---|---|
| Feature | `schema_migrations.checksum` (0518) and `apply-migrations --status` flagging an applied file edited after apply |
| Backlog item | `docs/backlog.md` → #mdryr task 1 (ticked in `docs/backlog-tasks.json`; story stays open for the per-environment backfill task) |
| Branch / worktree | `claude/migration-checksum` @ `C:\Development\Animal_Shelter_migration-checksum` |
| Dev server | not started — no UI surface |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | yes — `0518_schema_migrations_checksum.sql` |
| Tested at SHA | `ad0f963c9` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a nullable checksum column on `schema_migrations`, recorded on apply, and `--status` reporting any applied file whose SQL no longer matches
- [x] Files/areas touched listed — `supabase/migrations/0518_schema_migrations_checksum.sql`, `scripts/apply-migrations.mjs`, `scripts/lib/migrations.mjs`, `scripts/migration-checksum.test.mjs`, `docs/backlog-tasks.json`, `docs/decisions/2026-12-11-migration-checksum-built.md`
- [ ] Cards affected identified — n/a: no card, page or access rule changes; a developer script and a ledger column nothing in `src/` reads
- [x] Anything explicitly **out of scope** written down — no CI job (needs a DB credential, option (a) of the decision); no change to `--drift`; UAT and production backfill waits for 0518 to reach them (task added)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line, all `0`:

```
=== gates: typecheck exited 0 after 111s
=== gates: lint exited 0 after 255s
=== gates: test exited 0 after 180s
=== gates: build exited 0 after 396s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs` ok, `0518` after `0517`; the only migration stream in the batch
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — dev 518 applied, 1 pending (0518)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0518 … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0518_schema_migrations_checksum.sql … ok`, recorded with its own checksum; then `--backfill-checksums` stamped the 519 rows
- [x] File is re-runnable — `add column if not exists`
- [x] Existing rows still read correctly after the change — the column is nullable and new; null rows are counted, not flagged (unit test `null is unrecorded, never edited`)
- [x] **Constraints and defaults exercised against real rows** — the real proof on dev: `--status` after backfill read "every applied file with a recorded checksum still matches"; after appending a line to the applied 0518 file it printed `EDITED AFTER APPLY: 1 applied file(s) … 0518_schema_migrations_checksum.sql` with the action to take; the file was then restored byte for byte and `git status` showed it clean
- [ ] Down-migration written — n/a: additive nullable column; old runner versions ignore it
- [x] Production apply plan stated — `0518` on `dbkodyyxxhtygxcxmfcu` with the next release; the runner works with or without the column; then run `--backfill-checksums --env production` once (task `#mdryr`, state event)

## 4. Functional checks

- [x] Happy path works end to end — apply records a checksum; `--status` reports clean; edit is flagged (above)
- [x] Data persists — `--status` re-read the stored checksums from the database in a fresh process each time
- [ ] Create / edit / delete all exercised — n/a: no user data; `--forget`/`--baseline` untouched
- [x] Empty state renders sensibly — before 0518 the report says the column is absent and edits cannot be detected here (code path; dev already had the column when tested)
- [ ] Invalid input is rejected with a readable message — n/a: no new input beyond `--backfill-checksums`, which refuses combination with other mode flags and a database without the column
- [x] Boundary cases checked — CRLF vs LF hashes equal; null checksum; row with no file (unit tests, `scripts/migration-checksum.test.mjs`)

### Role access matrix

- [ ] Every role tested — n/a: no policy or grant changed; `schema_migrations` keeps RLS on with no policies and nothing in `src/` reads it
- [ ] A role that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: developer script, not a shelter feature
- [ ] Translatable strings — n/a: no UI strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — the runner's other modes (`--dry-run`, apply, `--status`, drift section) ran on dev after the change
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked — task 1 ticked in `docs/backlog-tasks.json`; story left open on purpose (new backfill task); no other open item is closed by this
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-11-migration-checksum-built.md` (null rows, backfill trust, report-not-block)
- [x] `README.md` still accurate — it does not describe the runner's flags
- [ ] **Release notes.** — n/a: no shelter user would notice; a developer-only script and an internal ledger column
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — the flag firing was observed on dev, not inferred from the code

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: no app code deployed; a local script and a migration
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no deployed surface
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: the gates block is pasted from the run unedited; no deploy output
- [ ] Public pages re-checked after a cache purge — n/a: public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — n/a: no Worker change
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — yes, the runner script, which works with or without the column, so order does not matter
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive only
- [x] Apply plan stated — with the next release, then `--backfill-checksums` once

### Rollback

- [x] Rollback position stated — reverting the script is safe; the extra column is ignored by everything

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | First version ran one `git show` per file: `--status` took minutes on Windows | fixed — one `git cat-file --batch`; `--status` now about 7 s |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
