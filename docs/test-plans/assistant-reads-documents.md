# Feature test plan: assistant-reads-documents

## Header

| | |
|---|---|
| Feature | Research: can the assistant read a document? Decision file and item retitle only |
| Backlog item | `docs/backlog.md` #updct (retitled, still open) |
| Branch / worktree | `claude/assistant-reads-documents` |
| Carries a migration? | no |
| Tested at SHA | b6b8d1503 |

## 1. Scope and risk

- [x] Change is described in one sentence: a decision file answering whether the assistant can read documents (not today), and #updct retitled to match
- [x] Files touched: `docs/decisions/2026-12-04-upload-centre-read-the-model-first.md`, `docs/backlog.md` (one item), this plan
- [x] Cards affected: none; admin and signed-out public not affected
- [x] Out of scope: any code, any assistant configuration, the upload centre itself

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — nothing to merge at branch creation; no code touched
- [x] `node scripts/gates.mjs` — all four gates skipped by design (docs-only diff), as CI skips them:

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] No migration in this change — n/a: no migration, no schema

## 4. Functional checks

- [ ] Functional and role checks — n/a: no UI surface, documentation only

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console — n/a: no UI surface

## 6. Regression

- [ ] Regression — n/a: no code changed

## 7. Documentation

- [x] Decision recorded in `docs/decisions/2026-12-04-upload-centre-read-the-model-first.md`
- [ ] Backlog item ticked — n/a: #updct stays open; retitled and its waiting tag re-stamped instead
- [ ] README — n/a: not affected
- [ ] **Release notes.** — n/a: nobody using the app would notice a research note

## 8. Pre-production gate

- [ ] Pre-production gate — deferred: release manager at the next release

## Left for manual verification

| What | Why |
|---|---|
| Read the production model line on the Pi (command in the decision file) | needs the Pi, not reachable from a worktree |

Result: pass

Automated checks by: Claude  Date: 2026-12-04
Manual verification by: n/a: documentation only, nothing to look at
