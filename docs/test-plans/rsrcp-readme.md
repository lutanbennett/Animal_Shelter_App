# Feature test plan

## Header

| | |
|---|---|
| Feature | README Supabase restore recipe: make `rls_definer`, keep the backup's owners, check them |
| Backlog item | `docs/backlog.md` → `#rsrcp` |
| Branch / worktree | `claude/rsrcp-readme` @ `C:\Development\Animal_Shelter_rsrcp-readme` |
| Dev server | not needed: no app code |
| PR | see GitHub |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | bffe2c28e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the restore recipe creates `rls_definer` and restores each object's owner, so a restored project keeps shelters apart
- [x] Files touched: `README.md`, a comment in `scripts/lib/restore-grants.mjs`, `docs/`
- [x] Cards affected: none; admin and signed-out public unaffected (a disaster-recovery document)
- [x] Out of scope: a run into a real Supabase project; owner checks in `restore-rehearsal.mjs`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 267s
=== gates: lint exited 0 after 233s
=== gates: test exited 0 after 137s
=== gates: build exited 0 after 267s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: the README's steps 1 to 5 run into an empty local stand-in; 0 pg_restore errors, privileges match, owners match the source (table in `docs/decisions/2026-12-28-restore-keeps-owners.md`)
- [x] The old recipe run the same way fails: 167 errors, 0 definer functions on `rls_definer`, and a shelter A login reads shelter B's residents
- [x] A login sees only its own shelter on the restored copy, with `request.jwt.claims` set as `authenticated` and as `anon`
- [ ] Create / edit / delete — n/a: no feature
- [ ] Empty state, invalid input, boundaries — n/a: no UI surface
- [ ] Role access matrix, every login — n/a: no page or card changes
- [ ] A login without access blocked server-side — n/a: no page or card changes

## 5. Cross-cutting

- [ ] Nav, manual, translations — n/a: no UI surface
- [ ] Mobile viewport, console, network — n/a: no UI surface

## 6. Regression

- [ ] Pages nearest the change — n/a: no app code changed
- [ ] Shared file checked from a second page — n/a: only a comment changed in a script library
- [ ] **Every fault leaves a test.** — n/a: the fault is in prose steps a person runs on an empty Supabase project; no repository test executes the README, and the owner check added as step 5 is what catches it at restore time
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: sync was already up to date

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file added: `docs/decisions/2026-12-28-restore-keeps-owners.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a disaster-recovery document; nothing appears, moves or disappears for anyone
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested build, deployed build, deploy safety, migration ordering, rollback — n/a: documentation and a comment; nothing is deployed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | The old restore recipe left definer functions owned by `postgres`, so shelters could read each other | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty — n/a: nothing to look at
Manual verification by: n/a: nothing on screen

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's diff
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a: documentation only
