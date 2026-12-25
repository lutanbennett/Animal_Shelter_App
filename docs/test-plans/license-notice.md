# Feature test plan: license-notice

## Header

| | |
|---|---|
| Feature | An "all rights reserved" copyright notice |
| Backlog item | none: asked for by Lutan in chat, 2026-12-25 |
| Branch / worktree | `claude/license-notice` @ `C:\Development\Animal_Shelter_license-notice` |
| Dev server | not started, documents only |
| PR | opened from this branch |
| Tested by / date | Claude (backlog session) / 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence: `LICENSE.md`, one README section and a decision file say the code is all rights reserved
- [x] Files/areas touched listed: documents only; no `src/`, `worker/`, script or migration
- [x] Cards affected identified: none
- [x] Out of scope written down: any open licence, a separate security policy file, and a notice inside the app itself

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: documents only, nothing in the app imports them
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/check-docs-only.mjs --base origin/main` answers documents only

## 3. Schema and data

- [ ] Migration — n/a: none

## 4. Functional checks

- [x] The wording matches the draft Lutan approved in chat
- [x] The font licence files the notice mentions exist in `public/fonts`
- [x] GitHub issues are switched on, so the contact route works
- [ ] CRUD, empty state, access — n/a: documents

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: documents

## 6. Regression

- [ ] **Every fault leaves a test.** — n/a: this fixes no fault

## 7. Documentation

- [ ] Backlog item ticked — n/a: there is none
- [x] Decision file added: `docs/decisions/2026-12-25-all-rights-reserved-notice.md`
- [x] `README.md` still accurate, and points at the notice
- [ ] **Release notes.** — n/a: nothing in the app changes
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Deployed and verified — n/a: nothing deploys

## Defects found

None.

## Left for manual verification

None.

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog session)  Date: 2026-12-25

Manual verification by: n/a: Lutan read and approved the wording before it was added, and there is no screen to look at

### Result

Result: pass
