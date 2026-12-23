# Feature test plan — nvsix-personal-layout-schema

## Header

| | |
|---|---|
| Feature | Schema half of the personal navigation layout: `login_nav_layout` (#nvsix t7) |
| Backlog item | `docs/backlog.md` → #nvsix (left open; the app PR ticks t7) |
| Branch / worktree | `claude/nvsix-personal-layout` @ `C:\Development\Animal_Shelter_nvsix-personal-layout` |
| Dev server | not started — no UI surface in this PR |
| PR | schema PR of nvsix-personal-layout |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | yes — `0612_login_nav_layout.sql` |
| Tested at SHA | `386601115` + this commit |

## 1. Scope and risk

- [x] Change is described in one sentence — one table keyed on the login holding where a page sits in the hubs, own-row policies, a 200-row cap
- [x] Files/areas touched listed — the migration, `supabase/harness/0612_login_nav_layout_harness.sql`, the registry record for its `definer_all` policy, this plan
- [x] Roles affected identified — none: nothing reads the table yet; a row can only be read or written by the login that owns it
- [x] Anything explicitly **out of scope** written down — the editor page, the hub pages reading it, the release note: the app PR

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from `origin/main` `386601115`, nothing newer
- [x] `node scripts/gates.mjs` — n/a: a migration, a SQL harness and a JSON record only; no app code changed (the app PR runs the four gates)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` — `0612` after `0611`; the batch's only migration
- [x] `--status` reviewed before applying — 0612 the only pending file
- [x] `--dry-run` reviewed — `ok`
- [x] Applied to **dev** and recorded — applied; it was applied once, then the file changed before commit (an original-delete trigger was dropped), so dev's copy was dropped, `--forget` run and the final file applied: `applying 0612_login_nav_layout.sql … ok`
- [x] File is re-runnable — `if not exists`, `or replace`, `drop … if exists` throughout
- [x] Existing rows still read correctly — new table, nothing else touched
- [x] **Constraints and policies exercised against real rows** in a `begin; … rollback;` harness (claims role=authenticated): a second original for one page is refused by the unique index; another login reads 0 of a's rows, cannot insert for a, cannot delete a's rows (0 affected) and reads only its own. Result: `ALL PASSED (rolled back)`
- [x] Down-migration written, or the reason one is not needed — undo line in the file header: drop the table and the cap function
- [x] Production apply plan stated — `0612` on production with the release carrying the app PR; `-- consumer:` names the files that read it

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads the table yet
- [ ] Data persists — n/a: no UI surface; persistence asserted in the harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; exercised in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected — n/a: no UI input; the database refusals are in the harness
- [ ] Boundary cases checked — n/a: no UI surface

- [ ] Every role tested — n/a: the policy is the login's own row, with no role or card in it; the harness proves another login is refused
- [ ] A role that should not have access is blocked server-side — n/a: covered by the harness (another login reads nothing); anon has no grant

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — n/a in effect: a new table nothing reads; `check-hard-coded-security.mjs` prints `no coded security outside the Admin bypass`
- [ ] Any shared file touched checked from a second page — n/a: no app file touched
- [x] Nothing merged from `main` was broken — nothing merged in

## 7. Documentation

- [ ] Backlog item ticked — n/a: left open; the app PR ticks t7
- [x] Non-obvious design choices — recorded in the app PR's decision file `2026-12-23-personal-nav-layout.md` (the migration header holds the schema half)
- [x] `README.md` still accurate — it does not list tables
- [ ] **Release notes.** — n/a: no screen changes in this PR
- [x] Commit messages say why
- [x] **Claims were measured** — the harness output above is the tool's own

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates derived
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted is unedited** — n/a: the harness line above is verbatim
- [ ] Public pages re-checked — n/a: public site reads none of this
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var exists in production — n/a: none
- [x] **Does this PR contain both a migration and code that reads it?** — no; the code is the next PR
- [ ] `--env production --dry-run` clean — deferred: release manager
- [ ] Production backup — n/a: additive only
- [x] Apply plan stated — with the release that carries the app PR
- [x] Rollback position stated — older code ignores the table

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | info | `check-hard-coded-security.mjs` required a registry record for the `definer_all` policy, as for 0598 | fixed — recorded |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: no UI surface, nothing reads the table yet

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
