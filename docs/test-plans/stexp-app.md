# Test plan: who paid a bill, and repaying them (#stexp t3)

## Header

| | |
|---|---|
| Feature | Who paid a bill; the Repay people screen |
| Backlog item | `docs/backlog.md` → `#stexp` |
| Branch / worktree | `claude/stexp-app` @ `C:\Development\Animal_Shelter_stexp-app` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | 7cb4123af |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a bill records who paid it, `/bills/owed` shows what each person is owed and records the repayment with its slip
- [x] Files/areas touched listed: `src/app/bills/`, `src/app/maintenance/`, `src/app/api/bills/[kind]/[id]`, `src/lib/bills/`, `src/components/PayerSelect.tsx` and `BillPhotosSection.tsx`, dictionaries, manual, releases
- [x] Cards affected identified: Bills and Correct bills (who paid), Repay people (the screen); Admin through the bypass; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down: see "Not covered" in `docs/decisions/2026-12-17-staff-paid-app.md`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (one release-note conflict, both lines kept)
- [x] `node scripts/gates.mjs` output:

```
=== gates: typecheck exited 0 after 10s
=== gates: lint exited 0 after 131s
=== gates: test exited 0 after 62s
=== gates: build exited 0 after 54s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] n/a: no migration; reads and calls what `0553` already applied to dev

## 4. Functional checks

- [x] Happy path works end to end (driven on dev: bill paid by a person, owed, repaid with a slip)
- [x] Data persists — reload the page and the change is still there
- [x] Create / edit / delete all exercised: record, undo; an edit and a void of a repaid bill were refused
- [ ] n/a: the empty state ("Nobody is owed anything") was not rendered, because dev holds unpaid bills from this proof
- [x] Invalid input is rejected with a readable message, not a crash (the repaid-bill refusals; Record stays disabled with nothing ticked)
- [ ] n/a: no new boundary logic in the app; totals and negatives are refused by `remit_bills()`, proved in the schema PR

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | job bill form with Who paid, saved | allowed | payer saved, read back from the database |
| exactly `bills` | enters a bill with a payer | allowed | saved; `/bills/owed` went to `/no-access`, no controls |
| exactly `repay_people` | `/bills/owed`, record, undo | allowed | worked |
| exactly `correct_bills` | change / void a repaid bill | refused by the database | both refused with the sentence |
| signed out | none | redirected by the existing route gate | not driven |

- [x] Every login above tested, except signed out
- [ ] n/a: signed out was not driven; the route entry and `requirePermission` are unchanged from the schema PR
- [x] A login that should not have access is blocked server-side (a Bills-only login was sent to `/no-access`)

## 5. Cross-cutting

- [ ] n/a: no nav change; the card's tile and route came with the schema PR
- [x] Manual updated (`src/lib/manual/en.ts`): the new topic's title was found on `/manual` by an Admin login; two acceptance-matrix rows added
- [ ] pending: the new Thai strings have not been read by a Thai speaker
- [x] Mobile viewport (375px) — no overflow (measured 0px on `/bills/owed`)
- [x] Browser console clean apart from 502s for two placeholder slip photos another stream left in dev (`/api/photos/bphfl-proof-slip`, `-slip2`)
- [x] Network clean apart from the same two

## 6. Regression

- [x] The pages nearest the change still work: `/bills/list`, a maintenance job page, `/manual`
- [x] Shared files checked by loading a page: dictionaries and manual via `/manual` and `/bills/list`
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates above ran after the merge)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added in `docs/decisions/2026-12-17-staff-paid-app.md`
- [x] `README.md` still accurate (nothing in it describes bill entry)
- [x] **Release notes.** Two lines added to `unreleased`
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] deferred: release-time checks, for the release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | A sign-in with no display name showed as a blank name on Repay people | fixed |
| 2 | medium | Voiding a repaid bill showed the raw key `bill.repaid` (found reading the code) | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai wording | `/bills/owed` and the bill form in Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-17

### Manual verification

- [ ] pending: the item above needs a person

Manual verification by: pending: the Thai wording has not been read by a Thai speaker

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] n/a: pasted into the PR by link to this file
- [ ] n/a: handed over at release time

Result: pass
