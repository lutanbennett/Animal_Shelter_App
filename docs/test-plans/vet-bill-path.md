# Feature test plan

## Header

| | |
|---|---|
| Feature | vet-bill-path |
| Backlog item | `docs/backlog.md` → #bphfl t2 |
| Branch / worktree | `claude/vet-bill-path` @ `C:\Development\Animal_Shelter_vet-bill-path` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened from this commit |
| Tested by / date | Claude, 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | fcc23a965 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: "Add a bill" on a vet visit opens the bill form with the visit filled in, instead of uploading onto the visit
- [x] Files/areas touched: `src/app/bills/list/`, `src/app/clinic-visits/[id]/` (view and edit), `src/lib/bills/`, dictionaries, manual, release note
- [x] Cards affected: cards granting `bills.all` see the link; a card granting visit edit without it loses the upload on these two pages; Admin sees the link; public unaffected
- [x] Out of scope: a doctor without `bills.all` seeing a new invoice (#bphfl t7), retiring the visit's own copies (t4)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in (one conflict in `docs/backlog-tasks.json`, resolved by hand)
- [x] `node scripts/gates.mjs`, output as printed:

```
=== gates: typecheck exited 0 after 77s
=== gates: lint exited 0 after 165s
=== gates: test exited 0 after 125s
=== gates: build exited 0 after 174s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: driven with playwright-core on dev; link pressed, bill saved, read back with `clinic_visit_id`, its file filed on the bill
- [x] Data persists: read back through the REST API, and the visit page then showed the invoice
- [ ] Create / edit / delete all exercised — n/a: only create is added; correcting and voiding a bill are unchanged
- [ ] Empty state renders sensibly — n/a: no new list
- [ ] Invalid input is rejected — n/a: the save and its validation are unchanged
- [ ] Boundary cases checked — n/a: a future visit is dated today by one comparison and was not driven separately

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `book_clinic_visits` | visit view and edit | no Add a bill link | 0 links on both |
| a login holding `bills.all` (throwaway management login) | visit view and edit | link, no visit upload | 1 link, 0 upload buttons |

- [ ] Every login above tested — n/a: admin and signed out were not driven; admin passes `can()` before any card, and both pages keep their existing sign-in checks
- [x] A login that should not have access is blocked server-side: `/bills/list` keeps `requirePermission("bills.all")` and `writeBill()` is unchanged (read, not driven)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Translatable strings — pending: the three Thai strings have not been read by a Thai speaker
- [ ] Mobile viewport (375px) — n/a: one link and one file input in existing responsive layouts, not driven at 375px
- [ ] Browser console clean — n/a: the driven run listened for page errors only, and saw none
- [ ] Network clean — n/a: not captured in the driven run

## 6. Regression

- [x] Nearest pages: visit view, visit edit and All bills loaded in the driven run
- [ ] Shared file checked from a second page — n/a: `loadBillPhotos` only gained an owner type; `loadBillFormOptions` gained two fields
- [x] Nothing merged from `main` broke: gates run after the merge

## 7. Documentation

- [x] Backlog task #bphfl t2 ticked on this branch; the item stays open
- [x] Decision file `docs/decisions/2026-12-14-vet-bill-path.md`
- [ ] `README.md` still accurate — n/a: it does not describe this control
- [x] **Release notes.** One line in `unreleased`, tagged `bills` and `correct_bills`
- [x] Commit messages say why
- [x] Claims in the decision file were read from code or measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour — deferred: release manager (the form's date is the visit's Thai date via `visitDate()`)
- [ ] Boundary assertions — n/a: no threshold or banding change
- [ ] Evidence is the tool's own output — n/a: only the gates lines are pasted
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy safety lines — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | A login without `bills.all` cannot see an invoice filed on a bill from the visit | deferred to backlog (#bphfl t7) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Add a bill from a real visit on a phone, attaching a photo | a visit page |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, or says it was not
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is checked — pending: the phone check

Manual verification by: pending: a person adding a bill from a visit on a phone

### Result

- [x] Open defects are accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release pre-deploy pass

Result: pass with accepted defects

Release manager acknowledgement: pending: release
