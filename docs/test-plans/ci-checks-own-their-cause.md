# Test plan: CI checks own their cause

## Header

| | |
|---|---|
| Feature | NUL bytes out of a source file with a guard; public-views failures name their probable owner |
| Backlog item | `docs/backlog.md` → `#nulbn`, `#ckdev` |
| Branch / worktree | `claude/ci-checks-own-their-cause` |
| Dev server | not started: no page behaves differently |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 5c5439f0a |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/app/platform/content/page.tsx`, `.github/workflows/ci.yml`, `scripts/check-no-nul*.mjs`, `scripts/check-public-views*.mjs`, `scripts/lib/public-view-owner.mjs`
- [ ] Cards affected identified — n/a: no card or access behaviour changes
- [x] Out of scope: no assertion's verdict changes; `readonly-checks.mjs` is not touched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit 0:

```
=== gates: typecheck exited 0 after 106s
=== gates: lint exited 0 after 132s
=== gates: test exited 0 after 84s
=== gates: build exited 0 after 220s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: `check-no-nul.mjs` passes on the tree; `check-public-views.mjs` against dev ran 667 assertions, all ok
- [x] Failure path: both new tests drive the real scripts to a failure and match the message
- [x] The content page's TypeScript token values are identical before and after; `git ls-files --eol` reads `i/lf`
- [ ] Data persists, create/edit/delete, empty state, invalid input — n/a: no data or form changes
- [x] Boundary cases: a binary file holding a NUL passes; a name no migration creates is worded as such

### Role access matrix

- [ ] Every login tested — n/a: no access change
- [ ] Blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [ ] Manual updated — n/a: CI tooling
- [ ] Translatable strings — n/a: no UI string
- [ ] Mobile viewport — n/a: no UI change
- [ ] Browser console clean — n/a: the page's token values are unchanged, so it was not loaded
- [ ] Network clean — n/a: no request changes

## 6. Regression

- [x] `check-public-view-owner.mjs` (the existing skip rules) still passes
- [ ] Shared file loaded from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken: gates ran after it

## 7. Documentation

- [x] Backlog items ticked on this branch
- [x] Decision file `docs/decisions/2026-12-08-ci-checks-own-their-cause.md`
- [ ] `README.md` still accurate — n/a: it describes neither check
- [ ] **Release notes.** — n/a: CI tooling, no shelter user would notice
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested build and deployed-build checks — n/a: nothing here changes what a deployed build does
- [ ] Deploy safety — n/a: no env var or deploy change
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: reverting the merge is the whole rollback

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR's diff
- [ ] Handed to the production release manager — n/a: read from the repo at release time

Result: pass
