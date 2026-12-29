# Feature test plan: sblog-checks (`#sblog` t1)

## Header

| | |
|---|---|
| Feature | The public-tier check asks the database what anon is granted instead of being refused about 700 times a run |
| Backlog item | `docs/backlog.md` → `#sblog` t1 |
| Branch / worktree | `claude/sblog-checks` @ `C:\Development\Animal_Shelter_sblog-checks` |
| Dev server | n/a, scripts and CI only |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | 5070fb5bb |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `scripts/check-public-views.mjs`, `scripts/lib/anon-privileges.mjs`, `scripts/anon-privileges.test.mjs`, `.github/workflows/ci.yml` (one env line)
- [x] Cards affected identified: none; no app behaviour changes
- [x] Out of scope: t2 (the live system's repeated reads); how often the CI job runs

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0:

```
=== gates: typecheck exited 0 after 164s
=== gates: lint exited 0 after 186s
=== gates: test exited 0 after 150s
=== gates: build exited 0 after 245s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: run against dev, 798 assertions all ok, 157 requests and 11 refused; the previous script gave 798 all ok with 885 and 739
- [ ] Data persists — n/a: the check writes nothing
- [ ] Create / edit / delete — n/a: nothing is created
- [ ] Empty state — n/a: no UI
- [x] Invalid input is handled: with a bad token the catalogue is not read (HTTP 401), every refusal is proven by request, 798 all ok
- [x] Boundary cases: an unknown relation or function never counts as not granted (`scripts/anon-privileges.test.mjs`)

### Role access matrix

- [ ] Every login above tested — n/a: no page or card changes; the only subject is the signed-out role, checked by the script itself
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] Nearest things still work: `scripts/check-public-views-cause.test.mjs` passes
- [ ] Shared file checked from a second page — n/a: no shared app file
- [ ] Every fault leaves a test — n/a: a log-volume change, not a fault; the new logic is covered by `scripts/anon-privileges.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch: the merge touched only backlog files

## 7. Documentation

- [x] Backlog task ticked on this branch (`docs/backlog-tasks.json`, t1); the item stays open
- [x] Design choice in `docs/decisions/2026-12-29-public-views-asks-the-catalogue.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a developer check; nothing a shelter user or an Admin can see
- [x] Commit messages say why, not just what
- [x] Claims were measured: the request counts come from a fetch counter over both versions, the source counts from the test project's edge logs

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — n/a: nothing in the deployed app changes
- [ ] Smoke-tested on test.lannacare.org — n/a: nothing in the deployed app changes
- [ ] Timezone-sensitive behaviour — n/a: no dates
- [ ] Boundary or banding assertions — n/a: no band or threshold
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — n/a: no page changes
- [ ] Production project ref read — n/a: nothing deploys
- [ ] strip-baked-env line — n/a: nothing deploys
- [ ] New secret in production Cloudflare — n/a: none; CI reuses an existing repository secret
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position stated: revert the PR; no schema or data involved

## Defects found

None.

## Left for manual verification

None.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: scripts and CI only, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened after this commit
- [ ] Handed to the production release manager — n/a: nothing ships to users

Result: pass

Release manager acknowledgement: n/a: nothing ships to users
