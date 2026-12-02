# Feature test plan

## Header

| | |
|---|---|
| Feature | Pin `ws` to ^8.23.0 with an `overrides` entry (GHSA-37g9-w4hg-h9qr) |
| Backlog item | `docs/backlog.md` -> `#wsovr` |
| Branch / worktree | `claude/ws-override` @ `C:\Development\Animal_Shelter_ws-override` |
| Dev server | `node scripts/worktree.mjs dev` -> `http://localhost:3003` |
| PR | see the PR this file is in |
| Tested by / date | Claude, 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | 98a12ea98 |

## 1. Scope and risk

- [x] Change is one sentence: `ws` is pinned to ^8.23.0 so the high advisory is gone, and the register entry is moved to `resolved`; it matches `#wsovr`
- [x] Files touched: `package.json`, `package-lock.json` (only `node_modules/ws`, 8.21.0 to 8.23.1), `docs/advisory-register.json`, a decision file, `docs/backlog.md`, this plan
- [ ] Cards affected — n/a: a transitive build-tool dependency, no card, admin or public behaviour changes
- [x] Out of scope: other advisories, the production deploy (Lutan's), `advisories.yml`, any wrangler change

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged; main had no new commits that touch this change at the time of the gates run
- [x] `node scripts/gates.mjs` closing lines, as printed:

```
=== gates: typecheck exited 0 after 140s
=== gates: lint exited 0 after 318s
=== gates: test exited 0 after 51s
=== gates: build exited 0 after 82s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number, status, dry-run, dev apply, re-runnable, existing rows, harness, down-migration, production plan — n/a: no migration

## 4. Functional checks

- [x] `npm run audit:register` with the `ws` entry removed first: passes, only the unrelated registered `glob` advisory remains
- [ ] Data persists, create/edit/delete, empty state, invalid input, boundaries — n/a: no UI surface, a dependency pin
- [ ] Every login tested and server-side block — n/a: no access change, no UI surface

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no UI surface

## 6. Regression

- [x] The deploy chain builds and deploys with the override (real `--env test` deploy, see section 8)
- [ ] Shared file touched checked from a second page — n/a: no shared source file touched
- [x] Nothing merged from main was broken by this branch (gates green on the merged tree)

## 7. Documentation

- [x] Backlog item `#wsovr` ticked in `docs/backlog.md`
- [x] Decision file `docs/decisions/2026-12-02-ws-override.md`
- [ ] README still accurate — n/a: README does not mention `ws`
- [ ] **Release notes.** — n/a: no shelter user, Admin or product administrator meets a transitive dependency
- [x] Commit messages say why
- [x] Claims were measured: lock diff read, audit run, deploy run

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [x] Deployed to test with `--plan` first and then for real, from this branch (deploy timing and readback are in the PR body)
- [ ] Smoke test on the deployed build — n/a: no behaviour change; the build and deploy completing is the check
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding assertions — n/a: no thresholds changed
- [x] Evidence pasted is the tool's own output, not retyped
- [ ] Public pages re-checked — n/a: no public page changes
- [ ] Production Supabase line, strip-baked-env, new secrets — deferred: production deploy is Lutan's; no new secret or env var
- [ ] Migration ordering lines — n/a: no migration
- [ ] Rollback — deferred: the override ships to production only in Lutan's release; rolling back is removing the override line and `npm ci`

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | nothing | n/a |

## Sign-off

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [ ] The manual list is empty — n/a: nothing for a person to look at

Manual verification by: n/a: dependency pin with no surface to look at

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: the release manager's pre-deploy pass

Result: pass

Release manager acknowledgement: pending: release manager
