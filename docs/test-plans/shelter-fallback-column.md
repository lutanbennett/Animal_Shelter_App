# Feature test plan — shelter-fallback-column

## Header

| | |
|---|---|
| Feature | `shelters.uses_environment_google` replaces the hard-coded `FALLBACK_SHELTER_KEY = "lanna"`, so a shelter's key can be renamed without its Google fallback silently stopping |
| Backlog item | `docs/backlog.md` → `#shfbk` (ticked) |
| Branch / worktree | `claude/shelter-fallback-column` @ `C:\Development\Animal_Shelter_shelter-fallback-column` |
| Dev server | not started — no UI surface; the proofs ran the real decide functions against the dev database |
| PR | pending: the PR does not exist at this commit |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | yes — `0467_shelter_uses_environment_google.sql` |
| Tested at SHA | `d70732b59` (docs-only commits follow) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the literal is replaced by a column, the SQL guard kept, the rename proved safe
- [x] Files/areas touched listed — `supabase/migrations/0467_*`, `src/lib/google/shelter-{drive,calendar}-{decide,credentials}.ts`, `shelter-google-connect.ts`, `src/lib/shelter-settings.ts`, `src/lib/status/alerts.ts`, `scripts/lib/connect-shelter-calendar.mjs`, `scripts/connect-shelter-calendar.mjs`, `scripts/pi/drive-mirror*.mjs`, their tests, `docs/shelter-settings-registry.json`
- [x] Cards affected identified — none: nothing grants or denies anything; it picks which Google account the server acts as. Admin and the public are unaffected
- [x] Anything explicitly **out of scope** written down — `#cvkey` (unblocked, not built); the other `'lanna'` handles listed in the decision file

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in; already up to date
- [x] `node scripts/gates.mjs` closing lines, as printed:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 145s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 434s
=== gates: test — npm test
=== gates: test exited 0 after 83s
=== gates: build — npm run build
=== gates: build exited 0 after 292s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` — `0467` after `0466`; the brief names this the only slot this batch
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — dev had 0465 and 0466 pending as well
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — all three `ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0467_shelter_uses_environment_google.sql … ok` (0465 and 0466 went with it, as the runner applies every pending file)
- [x] File is re-runnable — `if not exists`, `create or replace`, and a backfill guarded by `not exists (… uses_environment_google)`
- [x] Existing rows still read correctly after the change — dev holders list read back: exactly `lanna` true, 25 others false
- [x] Constraints exercised against real rows on dev — setting the flag on a second shelter was refused by `shelters_one_env_google_idx` (23505) and the flag stayed on `lanna` alone
- [x] Down-migration written, or the reason one is not needed is stated — in the file's header (restore the 0463 body, drop the index and column); additive, old code ignores the column
- [x] Production apply plan stated — apply `0467` to `dbkodyyxxhtygxcxmfcu` BEFORE the code deploys, since the code selects the column; Lutan's release

## 4. Functional checks

- [x] Happy path works end to end — flagged shelter resolves Drive `env`, Calendar `configured/env`, folder = environment's
- [ ] Data persists — n/a: no UI; the flag was read back from the database
- [ ] Create / edit / delete all exercised — n/a: no UI surface
- [ ] Empty state renders sensibly — n/a: no UI surface
- [x] Invalid input is rejected with a readable message — an unflagged shelter is refused: "This shelter has not connected a Google Drive account yet."
- [x] Boundary cases checked — rename and rename-back of the flagged shelter's key; second holder refused; null or undefined flag treated as not flagged (`=== true`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | no policy or grant changed | n/a: nothing in access changed |
| exactly one card | n/a | no policy or grant changed | n/a: as above |
| signed out | n/a | no policy or grant changed | n/a: as above |

- [ ] Every login above tested — n/a: no access rule changed; `check-hard-coded-security` reports no coded security outside the Admin bypass
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — the decide functions' 51 unit tests pass (Drive staged, Drive connect, Calendar decide, calendar readers, mirror planner, connect-calendar script)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared UI file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — sync brought nothing

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch — `#shfbk`; `#cvkey` deliberately not ticked
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-02-shelter-uses-environment-google.md`
- [x] `README.md` still accurate — it does not name the fallback key
- [ ] **Release notes.** — n/a: no shelter user, Admin or product administrator would notice; behaviour is identical, only the way it is decided changed
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the proofs ran against dev and the output is summarised in the decision file

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date
- [ ] **Boundary or banding change** — n/a: no threshold or cutoff
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager, for the deploy output; the gates block above is unedited
- [ ] Public pages re-checked — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — yes: production apply of `0467` must precede the deploy, written in the apply plan
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] Destructive or rewriting migration backup — n/a: additive column and index, plus one function body
- [x] Apply plan stated — `0467` on production before the deploy

### Rollback

- [x] Rollback position stated — restore the 0463 `audit_scaffold_shelter()` body, drop the index and column; code rollback via the Pi `--ref` does not revert the migration, and old code ignores the column

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | key-named protected lists remain in `scripts/lib/trial-shelter.mjs` and `scripts/remove-shelter.mjs` | deferred to backlog (planner files it) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
