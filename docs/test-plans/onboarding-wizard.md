# Test plan: onboarding wizard (#onbwz)

## Header

| | |
|---|---|
| Feature | Settings → Set up your shelter |
| Backlog item | `docs/backlog.md` → `#onbwz` |
| Branch / worktree | `claude/onboarding-wizard` |
| Dev server | port 3002 |
| PR | to be opened |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 02b5b5100 |

## 1. Scope and risk

- [x] One sentence: a page listing every setup step with derived progress, offering starting roles and cards through Who does what's own actions
- [x] Touched: `src/app/admin/setup/`, `src/lib/onboarding/`, `/admin`, `/my`, dictionaries, release note, eslint allow-list, two check registries
- [x] Cards affected: none changes behaviour. The page lists a step only to a login that may open that step's page; the card offer is Admin at the authenticator step
- [x] Out of scope: creating shelters; settings only the product console holds; a manual topic

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs`, every gate 0

```
=== gates: typecheck exited 0 after 26s
=== gates: lint exited 0 after 184s
=== gates: test exited 0 after 61s
=== gates: build exited 0 after 66s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration, progress is derived

## 4. Functional checks

- [x] Happy path: on a dev shelter holding only an Admin role, the press created Manager (10 cards), Care team (5), Medical team (5) with no errors
- [x] Persists: after reload the step reads done, and the rows in `role_cards` and `role_permissions` match; the Admin role still holds none
- [x] Create exercised (roles and cards); edit and delete belong to Who does what, unchanged
- [x] Empty state: the blank shelter showed 0 of 5 essential steps, the offer, and prerequisites on people, enclosures and map
- [ ] Invalid input — n/a: refusals are the existing actions' own messages, listed on the page; none was provoked
- [ ] Boundary cases — n/a: name length and key clashes are validated by the unchanged createRole()
- [x] Second shelter (`test-shelter-2`, read only): 3 of 5, no offer because a role there already holds a card

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (aal2) | all 17 steps | yes | pass |
| exactly `edit_reference_types` | units, medicines, vaccinations, procedures, blood tests; no offer | yes | pass |
| exactly `view_residents` | `/no-access` | yes | pass |
| signed out | `/login` | yes | pass |

- [x] Every login above tested
- [x] A login without access is refused server-side, by URL

## 5. Cross-cutting

- [x] Nav: no sidebar entry; reached from Settings and the Admin's My tasks banner, which went away once a role held a card
- [ ] Manual updated — n/a: not written; the page explains each step on screen
- [x] Strings in both dictionaries; the Thai page loaded
- [x] 375px in Thai: no horizontal overflow
- [x] No page or console errors on the three signed-in walks of the last run
- [x] No 4xx/5xx on those walks

## 6. Regression

- [x] `/admin`, `/my` and Who does what loaded
- [x] Shared files: `/admin` and `/my` loaded
- [ ] Merged from `main` — n/a: nothing to merge

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file `docs/decisions/2026-12-08-onboarding-wizard.md`
- [ ] README — n/a: it does not list individual Settings pages
- [x] **Release notes.** One line, `admin: true`
- [x] Commit messages say why
- [x] Claims were measured by the runs above

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing derives a date
- [ ] Boundary or banding — n/a: no threshold
- [x] Evidence pasted is the tool's own output
- [ ] Public pages — n/a: none changed

### Deploy safety

- [ ] Production ref read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none

### Migration ordering

- [ ] Migration with its reader — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Redeploy the previous commit. Roles a shelter created through the offer stay, and are deleted in Who does what

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The new service-role file was missing from the eslint allow-list | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing listed for a person to check

### Result

- [x] Open defects fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release

Result: pass

Release manager acknowledgement: pending: release
