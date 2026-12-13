# Feature test plan: bills-splitter

## Header

| | |
|---|---|
| Feature | The bills converter splits a receipt's description into bill lines by category, and reads the shelter's property addresses from the private places file |
| Backlog item | `docs/backlog.md` → `#blimp` t27 and t37 |
| Branch / worktree | `claude/bills-splitter` @ `C:\Development\Animal_Shelter_bills-splitter` |
| Dev server | port 3003 (not started: no page changed) |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | cda015c0c |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `scripts/bills-import-convert.mjs`, `scripts/lib/bills-split.mjs` (new), `scripts/lib/bills-load.mjs`, `scripts/load-bills.mjs`, `scripts/bills-import-dryrun.mjs`, `src/lib/bills/import-bill.ts`, their two test files
- [x] Cards affected identified: none. The Import screen calls `billArgs()` without lines, so what it writes is unchanged; the loader is a script run as a Bills card holder, as before
- [x] Out of scope written down: lines for vet clinic bills naming no animal (t38), loading UAT (t28) or production, the Import screen

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code `0`

```
=== gates: typecheck exited 0 after 91s
=== gates: lint exited 0 after 115s
=== gates: test exited 0 after 73s
=== gates: build exited 0 after 254s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [x] **Constraints exercised against real rows** on dev, three invented bills through the loader's own SQL inside one transaction that was always aborted (0 rows left): a short bill's Unallocated line typed back to the row's kind; stated VAT 7.00 split 4.20 + 2.80; no remainder, 2.18 + 4.37 = 6.55 reconciled
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: the converter on the shelter's real file wrote the lines sidecar (509 bills, 1,813 lines), and the offline dry run through the real importer checks built 356 bills with lines (counts only, in the decision file)
- [ ] Data persists — n/a: replaced by the read-back inside the aborted transaction above; nothing is meant to persist from a proof
- [ ] Create / edit / delete — n/a: the loader only creates, and was not run against any database for real
- [ ] Empty state — n/a: no list changed
- [x] Invalid input is rejected with a readable message: no places file with utility rows; a places file without a pattern column; a lines sidecar from another run, out of order, or with a non-figure amount; lines over the bill (unit tests)
- [x] Boundary cases: utility, fuel and police-protection descriptions never split; a figure with a thousands comma, a name with a slash and a bracketed list never split; one receipt with one total stays one item; discounts make lines unpriced; VAT rounding to the satang (unit tests)
- [x] Output unchanged by the address move: every text output compared byte for byte on the real file, before and after (identical)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/bills/import` | yes | unchanged: no page or guard touched |
| exactly `bills` | `/bills/import` | yes | unchanged: `billArgs()` without lines writes what it did |
| signed out | `/bills/import` | no | unchanged |

- [ ] Every login above tested — n/a: no page, guard, card or RPC changed
- [ ] A login without access is blocked server-side — n/a: `save_bill()` still asks `bills.all`; unchanged

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual updated — n/a: scripts only; no screen a shelter user sees changed
- [ ] Translatable strings — n/a: no user-facing text
- [ ] Mobile viewport — n/a: no page
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] Nearest pages: the Import screen's own tests (`billArgs()` without lines) pass unchanged in the test gate
- [ ] Shared files checked from a second page — n/a: `import-bill.ts` gained an optional argument; its one screen caller passes none
- [x] Nothing merged from `main` during `sync` was broken by this branch (main brought the release-mail logo work; gates ran after the merge)

## 7. Documentation

- [x] Backlog tasks ticked on this branch (`blimp` t27, t37); t38 added; the blockedBy on t27 removed
- [x] Decision file `docs/decisions/2026-12-13-bills-description-splitter.md`
- [x] `README.md` still accurate (it does not describe the converter's files)
- [ ] **Release notes** — n/a: nobody using the app would notice; the change is in the load scripts, and no bill has been loaded with it
- [x] Commit messages say why
- [x] **Claims in commit messages and decisions were measured** (every count read from a run on the real file; the dev proof read back)

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: scripts run from a checkout, not from the deployed build
- [ ] Smoke test — n/a: no page changed
- [ ] Timezone-sensitive behaviour — n/a: no "today" is derived
- [ ] Boundary change — n/a: no threshold changed
- [ ] Evidence unedited — n/a: no deployed evidence
- [ ] Public pages — n/a: no public page changed

### Deploy safety

- [ ] Production ref read — n/a: nothing deploys; the production load is `#blimp` t29, after t28 on UAT
- [ ] strip-baked-env seen — n/a: nothing deploys
- [ ] New secrets — n/a: none

### Migration ordering

- [ ] Migration and code together — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback: revert the PR; no bill has been loaded with it, and the old converter needs its addresses back from the private file's three columns

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | 153 vet clinic bills split in the file but stay one line, because a vet line must name an animal | deferred to backlog: `#blimp` t38 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-13

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: no screen changed; the reading on UAT is t28

Manual verification by: n/a: no screen changed; the first look at the lines is the UAT run, t28

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted with the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: the next release
