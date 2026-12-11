# Feature test plan: date-inputs-audit

---

## Header

| | |
|---|---|
| Feature | Audit of every date input against the required-and-empty rule (audit only, no behaviour change) |
| Backlog item | `docs/backlog.md` → `#dtreq` |
| Branch / worktree | `claude/date-inputs-audit` @ `C:\Development\Animal_Shelter_date-inputs-audit` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` |
| PR | pending: number known once opened |
| Tested by / date | Claude, 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | 57e0d840b |

## 1. Scope and risk

- [x] Change is one sentence: a new document, `docs/date-inputs-audit.md`, lists every date field, and `#dtreq`'s tasks are updated; it matches the item's first task
- [x] Files touched: `docs/date-inputs-audit.md`, `docs/backlog-tasks.json`, this plan; no code
- [x] Cards affected: none; Admin and the public are unaffected
- [x] Out of scope: every fix, `BillsInbox.tsx`, the correction and void screens, `#bdate`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` printed (docs-only diff, so it skipped all four by design, as CI does):

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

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

- [ ] Happy path — n/a: no UI surface, documents only
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no UI surface
- [ ] Boundary cases — n/a: no UI surface

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | no change | n/a: no UI |

- [ ] Every login above tested — n/a: no UI surface
- [ ] A login without access is blocked — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual updated — n/a: nothing user-visible
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] Nearest checks: `check-backlog-tasks` and `check-backlog-waiting` both ok after the task edit
- [ ] Shared file touched — n/a: only `docs/backlog-tasks.json`, loaded by the backlog checks, which passed
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: the item stays open on purpose; only its audit task is ticked, the fixes remain
- [x] Design choices: the audit document is the record; findings recorded there
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: documents only, nobody would notice
- [x] Commit messages say why
- [x] Claims were measured: counts came from grep over `src/`; server-side saves not opened are marked "not traced" in the audit

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — n/a: documents only, nothing deploys
- [ ] Smoke-tested on test — n/a: documents only
- [ ] Timezone-sensitive behaviour — n/a: no code
- [ ] Banding assertions — n/a: no code
- [ ] Evidence is the tool's actual output — n/a: gates block pasted from the run
- [ ] Public pages re-checked — n/a: no code
- [ ] `deploy: production` line read — n/a: no deploy
- [ ] `strip-baked-env` seen — n/a: no deploy
- [ ] New secret — n/a: none
- [ ] Migration and code ordering — n/a: none
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: none
- [ ] Apply plan — n/a: none
- [ ] Rollback position — n/a: revert the documents

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | none | no defects in this change | n/a |

## Left for manual verification

Nothing; documents only.

Automated checks by: Claude  Date: 2026-12-11
Manual verification by: n/a: documents only, nothing to look at

Result: pass
