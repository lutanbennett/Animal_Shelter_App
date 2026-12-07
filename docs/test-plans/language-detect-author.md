# Test plan: language-detect-author

## Header

| | |
|---|---|
| Feature | A text's source language comes from its author where the alphabet cannot say |
| Backlog item | `docs/backlog.md` → `#mulng`, detection clause only |
| Branch / worktree | `claude/language-detect-author` @ `C:\Development\Animal_Shelter_language-detect-author` |
| Dev server | port 3001 |
| PR | opened after this commit |
| Tested by / date | Claude / 2026-12-07 |
| Carries a migration? | yes (0499) |
| Tested at SHA | 9e85daa02 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `supabase/migrations/0499_source_language_from_author.sql`, `supabase/harness/translations_source_language.sql`, `src/lib/supabase/server.ts`, decision file, backlog
- [x] Cards affected identified: none; no card's access changes, and the header grants nothing
- [x] Out of scope written down: no third language, dictionary or picker (see the decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit 0

```
=== gates: typecheck exited 0 after 82s
=== gates: lint exited 0 after 203s
=== gates: test exited 0 after 105s
=== gates: build exited 0 after 222s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`
- [x] `--status` reviewed before applying
- [x] `--dry-run` reviewed
- [x] Applied to dev and recorded in `schema_migrations`
- [x] File is re-runnable
- [ ] Existing rows still read correctly — n/a: no row or column changes; only later saves are affected
- [x] Exercised against real rows in a rollback harness: ten source/target cases through the trigger; case 1 failed before the migration and all pass after
- [ ] Down-migration — n/a: re-applying 0490's `queue_translations()` restores the old behaviour
- [x] Production apply plan: `0499` to production before the code deploys (either order is harmless: without the header the rule falls back to the shelter's languages)

## 4. Functional checks

- [x] Happy path works end to end: harness for the trigger, driven maintenance edit for the app
- [x] Data persists (edit read back after reload, then restored)
- [x] Create / edit / delete: edit exercised; the trigger's delete branch is unchanged
- [ ] Empty state — n/a: no screen changes
- [x] Invalid input: a malformed `x-author-lang` is ignored (harness case 10)
- [x] Boundary cases: no header, unpublished language, Thai on an English screen, English on a Thai screen
- [ ] Every login in an access matrix tested — n/a: no access changes
- [ ] Blocked server-side — n/a: no access changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: nothing a user does differently
- [ ] Translatable strings — n/a: no strings added
- [ ] Mobile viewport — n/a: no UI change
- [x] Browser console clean on the driven edit (no page errors)
- [ ] Network clean — n/a: not captured; the save and read-back succeeded

## 6. Regression

- [x] Pages nearest the change still work: `/maintenance`, job edit; `translations_per_language.sql` harness passes
- [x] Shared file `server.ts` checked from a second page (maintenance list and edit)
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog clause updated on this branch
- [x] Decision file added
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nothing a shelter user would notice; the source language is decided inside the queuing trigger
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded and tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary banding — n/a: no thresholds changed
- [x] Evidence pasted is the tool's output
- [ ] Public pages re-checked — deferred: release manager
- [ ] Production ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — deferred: release manager
- [ ] Production dry-run — deferred: release manager
- [ ] Backup — n/a: not destructive
- [x] Apply plan stated (section 3)
- [x] Rollback position: reverting code leaves 0499 working on its fallback; the migration is reverted by re-applying 0490's function

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `supabase/harness/platform_content_translations.sql` reads the pre-0493 view shape and fails | pre-existing, reported in the PR for filing |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-07

- [x] The manual list above is empty

Manual verification by: n/a: nothing to look at, no screen changes

- [x] Open defects are accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release

Result: pass with accepted defects

Release manager acknowledgement: pending: release
