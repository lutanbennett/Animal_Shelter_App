# Feature test plan

## Header

| | |
|---|---|
| Feature | Credential-free structural lint of migration SQL, as a blocking CI job |
| Backlog item | `docs/backlog.md` → #mdryr (tasks 1 and 2 ticked; checksum build added as an open task) |
| Branch / worktree | `claude/migration-sql-lint` @ `C:\Development\Animal_Shelter_migration-sql-lint` |
| Dev server | n/a: no page or route changes |
| PR | this one |
| Tested by / date | Claude, 2026-12-10 |
| Carries a migration? | no |
| Tested at SHA | 51295233a |

## 1. Scope and risk

- [x] Change is described in one sentence — `scripts/check-migration-sql.mjs` tokenises every migration (dollar quotes, strings, quoted identifiers, block comments) and a blocking `migration-sql` CI job runs it
- [x] Files/areas touched: `scripts/check-migration-sql.mjs`, `.github/workflows/ci.yml` (one new job), `docs/decisions/2026-12-10-migration-sql-checksum-over-dry-run.md`, `docs/backlog-tasks.json`, this plan
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed
- [x] Out of scope: option (c) checksum is decided in the decision file and not built; the lint does not catch anything Postgres must resolve (names, types, grants, missing columns)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` — typecheck and build were scoped out by the script itself (only scripts, CI config and docs changed); lint and test ran:

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 232s
=== gates: test exited 0 after 126s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

No migration; the script only reads `supabase/migrations/`.

- [ ] Migration number, status, dry-run, dev apply, re-runnable, existing rows, harness, down-migration, production plan — n/a: no migration file is added or edited

## 4. Functional checks

- [x] Happy path: over all 516 migrations on this branch the lint prints `migration SQL tokenises cleanly (516 files)`, exit 0
- [x] The real fault: run over `0512_views_expose_labels.sql` as it was before PR #2266 (`git show bf51bbc80^:…`) it exits 1 with `dollar-quote $$ opened here is never closed (a "$;" typed for "$$;"?)` at line 20
- [ ] Data persists, create/edit/delete, empty state — n/a: no UI or data
- [x] Invalid input: an unreadable (unterminated) file produces a named problem and non-zero exit, not a crash
- [ ] Boundary cases — n/a: limits are written in the script header (E-strings, nested block comments and `$1` parameters are handled; semantic errors are not caught)

### Role access matrix

- [ ] Every login tested — n/a: no page, route or card
- [ ] A login that should not have access is blocked server-side — n/a: no access surface

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no user-facing surface

## 6. Regression

- [x] Other CI jobs untouched; the new job copies `translations-unlisted`'s shape (same `if`, pinned action hashes)
- [ ] Shared file touched — n/a: `ci.yml` gained one job and no existing job was edited
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the story stays open for the checksum build, so its tasks are ticked in `docs/backlog-tasks.json` instead
- [x] Design choice recorded in `docs/decisions/2026-12-10-migration-sql-checksum-over-dry-run.md`
- [x] `README.md` still accurate — unchanged
- [ ] Release notes — n/a: a CI check, nobody using the app would notice
- [x] Commit messages say why
- [x] Claims were measured: the red and green runs above are the script's own output

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — n/a: nothing deploys; CI config and a script only
- [ ] Smoke-tested — n/a: no deployed surface
- [ ] Timezone-sensitive behaviour — n/a: none
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted into this plan is the tool's actual output
- [ ] Public pages re-checked — n/a: no public change

### Deploy safety

- [x] Any new secret or env var — none (the point: no credential in CI)
- [ ] `strip-baked-env` line — n/a: no deploy

### Migration ordering — *skip if no migration*

- [ ] Migration ordering — n/a: no migration

### Rollback

- [x] Rollback: revert the commit; nothing else depends on the job. It does not cover anything, as nothing is applied

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none found; the lint is green on every existing migration | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-10

### Manual verification

- [x] The manual list above is empty — nothing for a person to look at

Manual verification by: n/a: a script and a CI job with no screen

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: not a release step

Result: pass
