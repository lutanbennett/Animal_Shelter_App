# Test plan: wsadd-terms

## Header

| | |
|---|---|
| Feature | Drive API terms read and script ownership recorded (#wsadd task t4) |
| Backlog item | `docs/backlog.md` → #wsadd |
| Branch / worktree | `claude/wsadd-terms` @ `C:\Development\Animal_Shelter_wsadd-terms` |
| Dev server | n/a, documents only |
| PR | this one |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | 531941b71 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the Drive documents are read, each undetermined script is assigned, and options are written into tasks t5, t6 and a new t8
- [x] Files/areas touched listed: one decision file, `docs/backlog-tasks.json`, this plan
- [ ] Cards affected identified — n/a: documents only, no card behaviour changes
- [x] Anything explicitly out of scope written down: no code, no rule or check change, none of Lutan's decisions taken

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs` ran; every gate skipped itself as documents only:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [ ] Happy path, persistence, create/edit/delete, empty state, invalid input, boundaries — n/a: documents only
- [ ] Role access matrix — n/a: no page or permission changes
- [x] `node scripts/check-backlog-tasks.mjs` passes with the ticked and added tasks
- [x] Every "who runs it" row cites a file, header or the Pi's cron and timers, read today

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no UI surface

## 6. Regression

- [ ] Nearby pages and shared files — n/a: no code touched

## 7. Documentation

- [ ] Backlog item ticked — n/a: the story stays open (t5 to t8); only its task t4 is ticked, in backlog-tasks.json
- [x] Non-obvious choices recorded under a dated heading in `docs/decisions/2026-12-11-gws-api-policies-read.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: documents only, nothing a user or Admin would see
- [x] Commit messages say why
- [x] Claims were measured: the Pi's cron and timers were read; the Google pages were read through a fetch agent's summary, and the decision file says so

## 8. Pre-production gate

- [ ] Deploy, smoke test, migration ordering, rollback — n/a: documents only, nothing deploys

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-18

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: documents only, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass
