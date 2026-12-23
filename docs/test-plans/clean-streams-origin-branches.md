# Feature test plan: clean-streams-origin-branches

## Header

| | |
|---|---|
| Feature | The clean-streams skill's branch sweep lists branches left only on `origin` |
| Backlog item | none: found during a sweep, and Lutan asked for the fix in chat on 2026-12-23 |
| Branch / worktree | `claude/clean-streams-origin-branches` @ `C:\Development\Animal_Shelter_clean-streams-origin-branches` |
| Dev server | not started: no screen |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | `72294332d` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked: the sweep's pattern is `origin/claude/*` instead of `remotes/origin/claude/*`, which matched nothing
- [x] Files/areas touched listed: `.claude/skills/clean-streams/SKILL.md`, `scripts/clean-streams-branch-sweep.test.mjs` (new), this plan
- [x] Cards affected identified: none, and neither admin nor the signed-out public is affected
- [x] Anything explicitly **out of scope** written down: `worktree.mjs` is not changed, and no branch is deleted by this PR

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: exit 0
- [x] `node scripts/gates.mjs`, closing lines as printed:

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 203s
=== gates: test exited 0 after 157s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Every line of this section — n/a: no migration

## 4. Functional checks

- [x] Happy path works: on the real repository the old pattern listed 0 `origin` branches and the new one 5; `git ls-remote --heads origin 'refs/heads/claude/*'` also gave 5. The corrected line was run as read out of the file, not retyped
- [ ] Data persists — n/a: no data
- [ ] Create / edit / delete all exercised — n/a: no data
- [ ] Empty state renders sensibly — n/a: no screen
- [ ] Invalid input is rejected — n/a: no input
- [x] Boundary cases checked: a branch that exists only on `origin`, and one that exists only locally, are both listed (the test)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any | nothing in this PR | no app surface | n/a: no app surface |

- [ ] Every login above tested — n/a: no app surface
- [ ] A login that should not have access is blocked server-side — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile viewport, console and network — n/a: no app surface

## 6. Regression

- [x] The pages nearest the change still work: the other commands in the skill are unchanged, read in the diff
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched
- [x] **Every fault leaves a test.** `scripts/clean-streams-branch-sweep.test.mjs` runs the patterns the skill prints in a throwaway repository. Run against the old skill it exits 1, naming the missing `remotes/origin/claude/origin-only`; against the fixed one it exits 0
- [x] Nothing merged from `main` during `sync` was broken by this branch: the gates ran after the sync

## 7. Documentation

- [ ] Backlog item ticked — n/a: there is no item for this
- [ ] Non-obvious design choices added in `docs/decisions/` — n/a: the reason is written in the skill, beside the command it explains
- [x] `README.md` still accurate: it does not mention this command
- [ ] **Release notes.** — n/a: nobody using the app sees a Claude skill or its test
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned**: the 0, 5 and 5 above are command output

## 8. Pre-production gate

- [ ] Every line of this section — n/a: nothing here is built, deployed or applied

## Defects found

None open.

## Left for manual verification

Nothing: there is no surface for a person to look at.

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-23

- [ ] The manual list above is empty — n/a: nothing to look at

Manual verification by: n/a: no surface a person could look at

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass
