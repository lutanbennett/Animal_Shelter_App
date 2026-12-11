# Feature test plan

## Header

| | |
|---|---|
| Feature | bills-entry-vat-and-warning (#bedit) |
| Backlog item | `docs/backlog.md` → #bedit |
| Branch / worktree | `claude/bills-entry-vat-and-warning` @ `C:\Development\Animal_Shelter_bills-entry-vat-and-warning` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | see PR |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | 5af765f11 |

## 1. Scope and risk

- [x] Change: the bill entry forms take a typed VAT (gross stays in the cost box, net computed) and the app asks, never refuses, when a bill looks like one already recorded
- [x] Files: `src/app/bills/BillsInbox.tsx`, `actions.ts`, `LookalikeWarning.tsx`, `VatField.tsx`, `utilities/UtilityForm.tsx`, `utilities/actions.ts`, `src/lib/bills/vat.ts`, dictionaries en/th, `releases.ts`, backlog tasks, one decision
- [x] Cards affected: the filing controls' own activities (`bills.general`, `bills.utilities`), unchanged gate; admin and signed-out unaffected
- [x] Out of scope: the import converter's VAT extraction (new task added), a VAT column on inbox cards (needs a migration), the Change/Void screens (#2295)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 165s
=== gates: lint exited 0 after 397s
=== gates: test exited 0 after 162s
=== gates: build exited 0 after 209s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration, `vat_amount` is 0519's
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: utility form, cost 2749, VAT 7, Record: "Recorded." and "Without VAT: 2742" hint (driven headless Chrome, dev, admin)
- [x] Data persists: reloaded, opened Change on the bill and the VAT box read back 7
- [x] Create exercised; edit and delete are #2295's — the lookalike prompt answered Yes recorded the second bill (two rows of that amount after reload)
- [x] Empty state: blank VAT saves as no VAT (null); blank inputs unchanged
- [x] Invalid input: VAT above the whole bill and non-numbers are refused with a message (code path `vatTooBig` / `costInvalid`; not pressed in the browser)
- [x] Boundary: same amount same day on a second keying asked and took yes; undated window widened in `findLookalikeBills`, not pressed in the browser

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | utility form, VAT box, warning | works | passed (driven) |
| exactly `<card key>` | n/a | n/a | not run: gate unchanged, the filing actions' own activity is asked again server-side |
| signed out | /bills/utilities | redirected to login | not run: page unchanged |

- [ ] Every login above tested — pending: only admin driven; the card-only logins were not signed in
- [x] Server-side: `findLookalikeBills` returns nothing without `bills.general`/`bills.utilities`; the filing actions refuse as before

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual — n/a: no manual topic describes the entry form fields
- [x] Strings through the dictionary, en and th (Thai unread by a Thai speaker, said in the release note)
- [ ] Mobile viewport (375px) — pending: not looked at
- [x] Browser console clean — no errors seen in the driven run (not separately read)
- [ ] Network clean — n/a: not inspected separately; the driven run completed without a failed save

## 6. Regression

- [x] Nearest pages: /bills/utilities loaded and the Change dialog opened
- [ ] Shared file loaded from a second page — n/a: no shared file touched beyond dictionaries and releases, which every page loads
- [x] Nothing merged from `main` broke: gates

## 7. Documentation

- [x] Backlog tasks ticked in `docs/backlog-tasks.json` (item not ticked, per brief)
- [x] Decision file added
- [x] `README.md` still accurate
- [x] **Release notes.** A line was added to `unreleased` for the VAT box and the lookalike question
- [x] Commit messages say why
- [x] Claims were measured: the 74 of 82 and 117 figures are the brief's, quoted not re-counted

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: the only date logic is plus or minus three days around a typed date or today's date
- [ ] Boundary assertions — n/a: window edges are not unit tested
- [ ] Evidence unedited — n/a: no pasted evidence beyond the gates block
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Both migration and code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (no schema change; redeploy the previous build)

## Left for manual verification

| What | Who |
|---|---|
| Phone layout of the VAT box and the warning panel | whoever opens the inbox on a phone |
| Thai wording | a Thai speaker |

## Defects

None found.

## Sign-off

Automated checks by: Claude  Date: 2026-12-11
Manual verification by: pending: phone layout and Thai wording

Result: pass
