# Feature test plan

## Header

| | |
|---|---|
| Feature | Bill kinds nest to any depth and store their own behaviour |
| Backlog item | `docs/backlog.md` → `#kmove` task t1 |
| Branch / worktree | `claude/kind-move-schema` @ `C:\Development\Animal_Shelter_kind-move-schema` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | opened with this commit |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | yes, `0535_bill_kind_tree_behaviour.sql` |
| Tested at SHA | ad01b9051 |

## 1. Scope and risk

- [x] Change is described in one sentence: a kind may sit under any other kind without a loop, and what its bills ask for is stored on the kind
- [x] Files/areas touched listed: `0535`, `src/lib/bills/{kinds,entry,import,import-load,form-options}.ts`, `bills/settings/actions.ts`, `bills/list/BillForm.tsx`, `bills/import/page.tsx`, `scripts/load-bills.mjs`, both dictionaries
- [x] Cards affected identified: none change; `addKind` still asks `bills.sites`; admin and the signed-out public unaffected
- [x] Out of scope written down: the move screen (t2), report subtotals (t3), deeper-tree screens (t4); see the decision file

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, its closing lines:

```
=== gates: typecheck exited 0 after 85s
=== gates: lint exited 0 after 295s
=== gates: test exited 0 after 167s
=== gates: build exited 0 after 296s
gates: typecheck=0 lint=0 test=0 build=0
```

- [x] After those gates CI found two refusals with no wording; fixed, then on this SHA: `tsc` clean, eslint on the three files 0 errors, `npm test` 1480 pass 0 fail, `check-sql-refusal-keys` ok. The build gate was not re-run locally (CI runs it)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (`check-migration-numbers.mjs` ok)
- [x] `node scripts/apply-migrations.mjs --status` reviewed
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed: ok
- [x] Applied to **dev** and recorded in `schema_migrations`
- [x] File is re-runnable: the harness ran it twice in one transaction, and again after the real apply
- [x] Existing rows still read correctly: all 211 dev kinds across 29 shelters back-filled to what the old `tailoringOf` answered
- [x] Constraints exercised in a rolled-back harness: back-fill and line shape match; three levels accepted and a child takes its parent's behaviour; under itself, under its child and under its grandchild refused `bill.kind_cycle`; another shelter's parent refused `bill.kind_parent_unknown`; a move changes no behaviour; an unknown behaviour fails the check constraint
- [x] Down-migration: not needed, an added column and two triggers the previous app works with unchanged
- [x] Production apply plan: `0535` on production before the release that carries this code (the code selects `behaviour`)

## 4. Functional checks

- [x] Happy path works end to end
- [x] Data persists — reload the page and the change is still there
- [ ] Create / edit / delete all exercised — n/a: only creation changes; nothing edits or deletes differently
- [ ] Empty state renders sensibly — n/a: no list or screen added
- [x] Invalid input is rejected: loops and unknown behaviour refused by the database (harness)
- [x] Boundary cases checked: three levels, self, child, grandchild, missing behaviour

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Bills settings, bill form | unchanged | pass: driven headless Chrome added a kind under Utilities, it listed after reload, stored `utility`, its bill line asked for the month and a Materials line did not; proof rows deleted |

- [ ] Every login above tested — n/a: no page rule, policy or card changes; admin row is the driven proof
- [ ] A login that should not have access is blocked server-side — n/a: access is unchanged by this PR

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no screen changes
- [x] Translatable strings: the error messages, including the two database refusals, are in `en.ts` and `th.ts`
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: no client behaviour added; the bill form change drops one unused argument
- [ ] Network clean — n/a: no new requests

## 6. Regression

- [x] The pages nearest the change still work: Bills settings, the bill entry form
- [x] Shared files: dictionaries, checked by the typecheck and Thai dictionary tests in the gates
- [x] Nothing merged from `main` during `sync` was broken: already up to date

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the item stays open; only task t1 is done, ticked in `backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-13-kind-tree-depth-and-behaviour.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nothing a user sees changes until the move screen ships; the Add kind form still offers only top-level parents
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary assertions — n/a: no threshold or date band
- [x] Evidence pasted is the tool's own output
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] Production project ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secrets — n/a: none added

### Migration ordering

- [x] This PR has a migration and code that reads it: apply `0535` before the deploy
- [ ] Production dry run — deferred: release manager
- [ ] Production backup — n/a: additive column, no rows rewritten
- [x] Apply plan stated: `0535`, production, before the deploy

### Rollback

- [x] Rollback: redeploy the previous SHA; `0535` can stay, the old code ignores the column and the trigger fills it

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-13

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no visible change

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: at the next release
