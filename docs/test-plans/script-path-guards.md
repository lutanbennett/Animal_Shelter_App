# Feature test plan

## Header

| | |
|---|---|
| Feature | `--receipt` refuses a path inside the repo; `check-assets.mjs` stops at its own fatal |
| Backlog item | `docs/backlog.md` → `#r7q41`, `#ckast` |
| Branch / worktree | `claude/script-path-guards` @ `C:\Development\Animal_Shelter_script-path-guards` |
| Dev server | n/a, operator scripts only |
| PR | this one |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | 3c06ca18e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `scripts/fix-residents.mjs`, `scripts/correct-resident.mjs`, `scripts/load-residents.mjs`, `scripts/pi/check-assets.mjs`
- [ ] Cards affected identified — n/a: operator scripts, no card's behaviour changes
- [x] Out of scope written down: `backup.mjs`, `outside-repo.mjs`, every default receipt location

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends `gates:` with all four 0

```
=== gates: typecheck exited 0 after 62s
=== gates: lint exited 0 after 148s
=== gates: test exited 0 after 72s
=== gates: build exited 0 after 311s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 4. Functional checks

- [x] Happy path: with `--receipt` outside the repo, and with none, all three dry runs against dev go on to read the database; `check-assets` exits 0 on a matching stylesheet
- [ ] Data persists — n/a: dry runs only, nothing written
- [ ] Create / edit / delete — n/a: no `--apply` run
- [ ] Empty state — n/a: no UI
- [x] Invalid input rejected readably: `--receipt` in this checkout (all three) and in the main checkout's `.local/` exits 2 with the reason and where to put it
- [x] Boundary cases: relative path, another worktree, `--restore-death` default, no stylesheet link, mismatched stylesheet
- [ ] Every login tested — n/a: no UI or access change
- [ ] Server-side block — n/a: no UI or access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: operator tooling
- [ ] Translations — n/a: operator tooling
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] `check-script-exits.mjs` and `check-hard-coded-security.mjs` pass
- [ ] Shared file from a second page — n/a: no shared file changed
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog items ticked on this branch
- [x] Design choices in `docs/decisions/2026-12-07-script-exit-and-receipt-guards.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: operator tooling; no shelter user would notice
- [x] Commit messages say why
- [x] Claims were measured: before and after runs of the forced case

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] `check-assets.mjs` runs on the Pi at the next deploy — deferred: release manager

## Defects found

None.

## Left for manual verification

Nothing: no surface a person needs to look at.

## Sign-off

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-07

- [x] The manual list above is empty

Manual verification by: n/a: nothing to look at, operator scripts

### Result

- [x] Open defects fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: it travels with the PR

Result: pass
