# Feature test plan — deferred-note-reach

## Header

| | |
|---|---|
| Feature | Unanswered deferred release notes are carried to every cut; the owed export note |
| Backlog item | `docs/backlog.md` → #dfnrg |
| Branch / worktree | claude/deferred-note-reach |
| Dev server | n/a, no page changed |
| PR | this one |
| Tested by / date | Claude / 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | cfc6ed675 |

## 1. Scope and risk

- [x] A deferred note stays listed until answered, and the export note is written
- [x] Areas: two release scripts, a ledger file, a test, one line in `src/lib/releases.ts`, documents
- [ ] Cards affected — n/a: none; the new note is Admin only
- [x] Out of scope: cutting a release; plans older than the 0.53.0 cut; auth-mail-hook's note

## 2. Automated gates

- [x] `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` all four exit 0

```
=== gates: typecheck exited 0 after 163s
=== gates: lint exited 0 after 194s
=== gates: test exited 0 after 79s
=== gates: build exited 0 after 216s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] Happy path: run before committing, the real script listed shelter-leave-export as carried; after its line was ticked it dropped
- [x] A still-blocked plan is shown as waiting, never as owed (`scripts/deferred-notes.test.mjs`, 3 pass)
- [x] The script exits 0; `--self-test` 10 ok; `check-release-guards.mjs` exits 0
- [x] No existing release note altered: the diff of `releases.ts` is one added line
- [ ] Data persists, create and delete — n/a: no stored data
- [ ] Every login tested — n/a: no access or page change

## 5. Cross-cutting

- [ ] Nav, manual, strings, mobile, console, network — n/a: no UI change

## 6. Regression

- [x] cut-release's refusal now counts carried plans too; its guard checks pass

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file added
- [x] README still accurate
- [x] **Release notes.** One Admin-only line added to `unreleased`, for the shelter export
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Deploy checks — n/a: release tooling and one note; ships with the next release's own checks

## Defects found

None.

## Left for manual verification

Nothing.

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing ticked that was not executed

Automated checks by: Claude  Date: 2026-12-08

- [ ] Manual list — n/a: nothing for a person to look at

Manual verification by: n/a: nothing for a person to look at

Result: pass
