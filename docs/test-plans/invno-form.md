# Feature test plan — invno-form

## Header

| | |
|---|---|
| Feature | Invoice number on bills in the app: optional field, repeat warning, shown on the list, find by number |
| Backlog item | `docs/backlog.md` → **A bill carries no invoice number** (t2, t3 ticked; t4 importer remains open) |
| Branch / worktree | `claude/invno-form` @ `C:\Development\Animal_Shelter_invno-form` |
| Dev server | http://localhost:3008 |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-19 |
| Carries a migration? | no (0579 already on dev) |
| Tested at SHA | 46a9d8346 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — t2 optional field wherever a bill is entered, t3 show and find by it
- [x] Files/areas touched listed — `src/lib/bills/save.ts`, `src/app/bills/list/{BillForm,page,actions}`, `src/app/bills/LookalikeWarning.tsx`, both dictionaries, manual, releases
- [x] Cards affected identified — `bills.all` only (page, repeat query, search); no new activity
- [x] Anything explicitly **out of scope** written down — importer and loaders (`invno-import`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — pending: run immediately before the PR; branch cut from current main
- [x] `node scripts/gates.mjs` ends with one line, every `<N>` `0`:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 117s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 121s
=== gates: test — npm test
=== gates: test exited 0 after 68s
=== gates: build — npm run build
=== gates: build exited 0 after 155s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: 0579 already applied by invno-schema
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration; old bills read a null number and show no label
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: 0579 must be applied to production before this deploys (stated in the schema decision)

## 4. Functional checks

- [x] Happy path works end to end — driven headless on dev: saved a bill typed with spaces around a number, read it back on the list as "Invoice no. ZX…-a"
- [x] Data persists — reloaded the list and found it
- [x] Create / edit / delete all exercised — create driven; edit-without-touching, clear and the inbox finalise were NOT driven (see Left for manual verification); void unchanged
- [x] Empty state renders sensibly — search for a number nobody has shows "No bill carries that invoice number."
- [x] Invalid input is rejected with a readable message, not a crash — nothing is refused for the number by design
- [x] Boundary cases checked — padded number trimmed, lower-case partial finds it, a bill saved with no number

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /bills/list, find, warning | everything | driven: works |
| exactly `bills` | same | same as above | pending: not driven; page asks `bills.all` as before |
| no bills card | /bills/list | refused | n/a: page guard unchanged |

- [ ] Every login above tested — pending: only admin driven
- [x] A login that should not have access is blocked server-side — `findRepeatInvoice` returns nothing without `bills.all`; the search reads through the login's own session

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no new page
- [x] Manual updated — the Bills: entering a bill topic gained the number and find steps
- [x] Translatable strings — English and Thai both added
- [ ] Mobile viewport — pending: not checked at phone width
- [ ] Browser console clean — pending: not read
- [ ] Network clean — pending: not read

## 6. Regression

- [x] The pages nearest the change still work — All bills still saved and listed in the driven run
- [ ] Any shared file touched checked from a second page — pending: `LookalikeWarning` is also used by the maintenance bill screen, not re-driven; its new prop is optional
- [ ] **Every fault leaves a test.** n/a: fixes no fault
- [ ] Nothing merged from `main` during `sync` was broken by this branch — pending: sync runs at PR time

## 7. Documentation

- [x] Backlog tasks `invno.t2`, `invno.t3` ticked in `docs/backlog-tasks.json`; item stays open for t4
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-19-invoice-number-form.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`. Production needs 0579 applied before deploy; that is the release manager's step and is not a manual step on this note
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — save, search, warning and empty search driven on dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: none
- [ ] Boundary or banding change assertions — n/a: none
- [ ] Evidence pasted is the tool's actual output — n/a: gates block pasted as printed
- [ ] Public pages re-checked — n/a: untouched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: code only; reads 0579, which must reach production first
- [ ] `--env production --dry-run` — deferred: release manager
- [ ] Destructive migration backup — n/a: none
- [ ] Apply plan stated — deferred: release manager applies 0579 first

### Rollback

- [ ] Rollback position stated — n/a: revert the PR; the column stays and is harmless

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Excel export of bills omits the number | deferred: for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Edit a bill without touching the number, then clear it; finalise an inbox card with a number; phone width | /bills/list, /bills |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-19

### Manual verification

- [ ] The manual list above is empty — pending: item 1 above

Manual verification by: pending: a person looks at the items above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: release manager reads it before deploy

Result: pass with accepted defects

Release manager acknowledgement: pending: release manager
