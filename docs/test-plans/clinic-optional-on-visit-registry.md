# Test plan: declare 0524's definer function in the security registry

## Header

| | |
|---|---|
| Feature | One `database.declared` entry for 0524, so `hard-coded-security` passes on main |
| Backlog item | `docs/backlog.md` → #cvopt |
| Branch / worktree | `claude/clinic-optional-on-visit-registry` @ `C:\Development\Animal_Shelter_clinic-optional-on-visit` |
| Dev server | n/a, no screen changes |
| PR | see the PR this file arrives in |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | 830c89e83 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `docs/hard-coded-security-registry.json` only
- [x] Cards affected identified: none; the function and its gate are unchanged
- [x] Out of scope written down: any change to the function itself

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [ ] `node scripts/gates.mjs` — n/a: it skipped all four gates for this docs-only change, output below

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration in this PR
- [ ] Status — n/a: no migration in this PR
- [ ] Dry run — n/a: no migration in this PR
- [ ] Applied to dev — n/a: no migration in this PR
- [ ] Re-runnable — n/a: no migration in this PR
- [ ] Existing rows — n/a: no migration in this PR
- [ ] Constraints — n/a: no migration in this PR
- [ ] Down-migration — n/a: no migration in this PR
- [ ] Production apply plan — n/a: no migration in this PR

## 4. Functional checks

- [ ] Happy path — n/a: no code or screen changes
- [ ] Data persists — n/a: no code or screen changes
- [ ] Create / edit / delete — n/a: no code or screen changes
- [ ] Empty state — n/a: no code or screen changes
- [ ] Invalid input — n/a: no code or screen changes
- [ ] Boundary cases — n/a: no code or screen changes
- [ ] Every login above tested — n/a: no code or screen changes
- [ ] Blocked logins — n/a: no code or screen changes
- [x] `node scripts/check-hard-coded-security.mjs` prints `no coded security outside the Admin bypass` (it failed on main before)

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: no screen in this PR
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no screen
- [ ] Console — n/a: no screen
- [ ] Network — n/a: no screen

## 6. Regression

- [ ] Nearest pages — n/a: a JSON declaration only
- [ ] Shared files — n/a: a JSON declaration only
- [ ] Nothing from main broken — n/a: a JSON declaration only

## 7. Documentation

- [ ] Backlog item ticked — n/a: a registry entry no user sees
- [ ] Decision file — n/a: a registry entry no user sees
- [ ] README — n/a: a registry entry no user sees
- [ ] **Release notes.** — n/a: a registry entry no user sees
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Deployed build checks — n/a: nothing is deployed or applied by this file
- [ ] Timezone — n/a: nothing is deployed or applied by this file
- [ ] Migration ordering — n/a: nothing is deployed or applied by this file
- [ ] Rollback — n/a: nothing is deployed or applied by this file

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | #2319 and #2320 were merged with `hard-coded-security` red (trimmed output hid it) | fixed here |

## Left for manual verification

None.

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-12

- [ ] The manual list above is empty — n/a: nothing to look at

Manual verification by: n/a: nothing to look at

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — n/a: linked in the PR body
- [ ] Handed to the release manager — pending: the release

Result: pass

Release manager acknowledgement: pending: the release
