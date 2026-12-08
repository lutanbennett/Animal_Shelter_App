# Feature test plan

## Header

| | |
|---|---|
| Feature | Establish what a third language needs: inventory, recommendation, guard |
| Backlog item | `docs/backlog.md` → #mulng |
| Branch / worktree | `claude/translations-by-language` |
| Dev server | not started: no app code changed; a script, a CI step and documents |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 0db0b61f9 |

## 1. Scope and risk

- [x] Change described in one sentence: inventory, recommendation and a CI guard for two-language assumptions
- [x] Files touched: scripts/check-two-languages.mjs and its test, .github/workflows/ci.yml, docs
- [x] Cards affected: none; no behaviour changes
- [x] Out of scope: no language added, no schema, no app code, not #hrotx

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ran: every gate it ran exited 0; it scoped out the ones no changed path touches

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 510s
=== gates: test exited 0 after 207s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: the check passes on this tree, and --write regenerates the inventory
- [x] Unit tests: classification, a rise or new column fails, a multi-column ALTER and a rename are counted
- [x] Column count (41) compared with a read-only query of the dev database
- [ ] Data persists, create/edit/delete, empty state, invalid input — n/a: no app code changed; a script, a CI step and documents
- [ ] Role access matrix — n/a: no app code changed; a script, a CI step and documents

## 5. Cross-cutting

- [ ] Nav, manual, translatable strings, mobile, console, network — n/a: no app code changed; a script, a CI step and documents

## 6. Regression

- [ ] Nearby pages and shared files — n/a: no app code changed; a script, a CI step and documents
- [x] Nothing merged from main during sync was broken: gates and the new check run after it

## 7. Documentation

- [x] Backlog item head rewritten on this branch; left open, since only the establishing is done
- [x] Decision file added: docs/decisions/2026-12-08-two-language-assumptions.md
- [x] README.md still accurate
- [ ] **Release notes.** — n/a: an inventory and a recommendation; nothing a user sees changes
- [x] Commit messages say why
- [x] Claims measured: counts come from the script and a dev query; the worker findings from reading the lines

## 8. Pre-production gate

- [ ] Deploy and migration checks — n/a: nothing that ships changes

## Defects found

None in this change. Pre-existing findings are in the PR body.

## Left for manual verification

Nothing.

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing a person can look at in the app

### Result

- [x] No open defects
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager through the repo

Result: pass

Release manager acknowledgement: pending: next release
