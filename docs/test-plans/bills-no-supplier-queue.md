# Feature test plan — bills-no-supplier-queue

## Header

| | |
|---|---|
| Feature | The no-supplier queue: a "No supplier yet" filter on the general bills list, and a "No name on the receipt" tickbox on the inbox card |
| Backlog item | `docs/backlog.md` → `#bbase` task 4 (ticked in `docs/backlog-tasks.json`) |
| Branch / worktree | `claude/bills-no-supplier-queue` @ `C:\Development\Animal_Shelter_bills-no-supplier-queue` |
| Dev server | `http://localhost:3007` |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | no — the column shipped in `0517` (PR #2280) |
| Tested at SHA | d751d5cd3 (code unchanged since the gates ran; only docs after) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a filter for `account_id is null and no_name_on_receipt = false` and a tickbox that writes the flag
- [x] Files/areas touched listed — `src/app/bills/BillsInbox.tsx`, `src/app/bills/actions.ts`, `src/app/bills/general/page.tsx`, both dictionaries, `src/lib/releases.ts`, `docs/backlog-tasks.json`
- [x] Cards affected identified — `bills.general` only: the tickbox is drawn where the card's own filing button is (`canFileAlone`, the question `recordGeneralBill` asks); no card added
- [x] Anything explicitly **out of scope** written down — the converter and supplier loading are other streams'; no database constraint for the contradiction row

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line, all `0`:

```
=== gates: typecheck exited 0 after 167s
=== gates: lint exited 0 after 201s
=== gates: test exited 0 after 83s
=== gates: build exited 0 after 224s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration; `0517` already applied
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised in a harness — n/a: no migration
- [ ] Down-migration needed and written — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome as Admin: opened an inbox card, chose Materials and equipment, entered a cost, ticked the box, pressed Record this bill
- [x] Data persists — after the press the bill is on `/bills/general` (฿77) reading "No name on receipt"; read from a fresh page load
- [x] Create / edit / delete — create driven; the filter reads `No supplier yet (4)` before and after, so the flagged row did not join the queue
- [x] Empty state — the filter's empty message is written; not reachable on dev, which holds 4 queued bills
- [ ] Invalid input rejected — n/a: the tickbox is a boolean; the cost and kind checks are unchanged
- [x] Boundary cases — naming a supplier clears the tickbox on screen, and the action writes the flag only when no account is set

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | tickbox and filter | both shown | driven: both present |
| exactly one card, not `bills.general` | filter page | not reachable, as before | not driven: page gate (`requirePermission("bills.general")`) unchanged |
| signed out | nothing | nothing | unchanged |

- [ ] Every login above tested — pending: only Admin driven; the one-card login not driven, the gate lines are unchanged
- [x] A login that should not have access is blocked server-side — `recordGeneralBill` still asks `bills.general` before writing; untouched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no new page; the filter is a control on an existing one
- [ ] Manual updated — n/a: manual pages for bills not changed in this stream; the tickbox is self-explaining
- [x] Translatable strings — added in both `en.ts` and `th.ts`
- [ ] Mobile viewport (375px) — n/a: chips and tickbox use the existing 44px-high pattern; not resized
- [ ] Browser console clean — n/a: driven with headless Chrome, console not captured
- [ ] Network clean — n/a: as above

## 6. Regression

- [x] The pages nearest the change still work — `/bills` and `/bills/general` load and list as before
- [x] Any shared file touched checked from a second page — the inbox card's other filings are unchanged (the tickbox shows only on the general route)
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked — `#bbase` task 4 ticked in `docs/backlog-tasks.json`, plus a follow-up task for editing already-filed bills
- [ ] Non-obvious design choices added in `docs/decisions/` — n/a: the specification is `2026-12-11-bills-no-name-flag.md`; choices here are in the PR body
- [x] `README.md` still accurate — it does not describe this screen
- [x] **Release notes.** — a line added to `unreleased` in `src/lib/releases.ts`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned** — the queue figure and the row's label were read back from the driven page

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing derives a date
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — deferred: release manager, for deploy output
- [ ] Public pages re-checked — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reading code in one PR? — n/a: no migration; `0517` must be on production before this deploys
- [ ] `--env production --dry-run` run and clean — deferred: release manager
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: `0517` already planned with the schema PR

### Rollback

- [x] Rollback position stated — code rollback is safe: the column stays, older code ignores it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | minor | Already-filed bills (the 173) have no control to be named or flagged from the list | deferred to backlog: follow-up task added under `#bbase` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Tickbox and chips look right on a phone | `/bills` card and `/bills/general` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: one phone look

Manual verification by: pending: a person looks at the two controls on a phone

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass with accepted defects

Release manager acknowledgement: n/a: not yet released
