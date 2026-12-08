# Feature test plan

## Header

| | |
|---|---|
| Feature | Follow-up to PR 2194: register the new service-role read |
| Backlog item | `docs/backlog.md` → `#mlogo` |
| Branch / worktree | `claude/shelter-logo-register` |
| Dev server | `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 6f75ed69d |

## 1. Scope and risk

- [x] One record added to `docs/service-role-sites-registry.json`; PR 2194 was merged with this check red
- [x] Touched: the registry and this plan
- [ ] Cards affected identified — n/a: no behaviour changes
- [x] Out of scope: any code change

## 2. Automated gates

- [x] Branched from `origin/main`
- [ ] `node scripts/gates.mjs` — n/a: a JSON register and a plan only; `check-service-role-sites.mjs` and `check-hard-coded-security.mjs` run locally, both clean
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [ ] Happy path, data, input and boundaries — n/a: no code changes
- [ ] Role access matrix — n/a: no page, action or permission changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no navigation change
- [ ] Manual updated — n/a: no screen or step changes
- [ ] Translatable strings — n/a: no new interface strings
- [ ] Mobile viewport — n/a: no page changed
- [ ] Browser console — n/a: no page changed
- [ ] Network — n/a: no page changed

## 6. Regression

- [ ] Nearby pages — n/a: no code changes

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#mlogo` is unchanged by this follow-up
- [ ] Decision file — n/a: no design choice
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a register entry nobody would see
- [x] Commit messages say why
- [x] Claims were measured or marked as not proved

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted is unedited
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy line matches production — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback: redeploy the previous ref; no schema or data to revert

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | PR 2194 left `main` with an unregistered service-role call | fixed |

## Left for manual verification

Nothing.

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [x] The manual list is empty

Manual verification by: n/a: nothing to look at

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — n/a: linked from the PR body
- [ ] Handed to the release manager — n/a: no deploy step of its own

Result: pass

Release manager acknowledgement: pending: next release
