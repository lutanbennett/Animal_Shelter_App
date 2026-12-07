# Feature test plan: shelter-trial-demo

## Header

| | |
|---|---|
| Feature | A read-only demo shelter a visitor can look round |
| Backlog item | `docs/backlog.md` → `#trial` |
| Branch / worktree | `claude/shelter-trial-demo` @ `C:\Development\Animal_Shelter_shelter-trial-demo` |
| Dev server | `http://localhost:3003` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | the branch head |

## 1. Scope and risk

- [x] Change is described in one sentence: a visitor presses one button and looks round a made-up shelter without being able to change it
- [x] Files/areas touched: `src/app/demo/`, `src/lib/auth/demo-guest*.ts`, `src/lib/public-paths.ts`, `SignOutButton.tsx`, product overview, both dictionaries, `scripts/demo-shelter.mjs`, `scripts/check-demo-guest.mjs`, eslint and security registry
- [x] Cards affected: none change; the guest holds `view_residents`, `view_medical`, `view_contacts`, `dashboard`, `view_health_schedule`. Signed-out visitors gain `/demo`
- [x] Out of scope: seeding UAT or production, the `demo.` address, photographs, account self-service

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged cleanly
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 16s
=== gates: lint exited 0 after 103s
=== gates: test exited 0 after 145s
=== gates: build exited 0 after 97s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: `/demo`, the button, Home, residents, one record, contacts (driven in headless Chrome)
- [ ] Data persists after reload — n/a: the guest changes nothing
- [ ] Create / edit / delete — n/a: refused on all 139 tables by `scripts/check-demo-guest.mjs`; no such control found on the pages driven
- [x] Empty state renders sensibly: resident sections with no rows read as "0" or "None recorded"
- [ ] Invalid input is rejected — n/a: nothing to type
- [x] Boundary cases: two visitors at once, one signs out, the other stays in; a name typed on the shared login is cleared at the next entry

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | unchanged | unchanged | not retested: no admin code touched |
| demo guest (the five view cards) | demo shelter pages, read only | no write control on those cards' pages; no other shelter's rows | pass, apart from the account page forms (defect 1) |
| exactly the cards of dev `management` | its own residents page | none of the sample animals | pass |
| signed out | `/demo` on the demo shelter; not-found elsewhere | same | pass |

- [x] Every login above tested, except admin as stated
- [x] Blocked server-side: database sweep; `/admin/security` goes to `/no-access`

## 5. Cross-cutting

- [ ] Nav entry — n/a: no app nav change
- [ ] Manual updated — n/a: staff do nothing differently
- [ ] Translation path — n/a: interface strings are in both dictionaries
- [x] Mobile viewport (375px): `/demo` and Home have no sideways overflow
- [x] Browser console: one 502, a product-page photo from Drive on dev (`/platform/photo/…`), not part of this change
- [x] Network: as above

## 6. Regression

- [x] Product overview loads with the link on the demo shelter and without it on another
- [x] Shared files: ordinary shelter's residents page loaded as another login
- [x] Nothing merged from `main` was broken: gates green after sync

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file `docs/decisions/2026-12-07-demo-shelter-access.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no visitor can reach it until the production shelter is seeded, its address added and the app deployed
- [x] Commit messages say why
- [x] Claims were measured; the unchecked ones are listed as unchecked in the decision file

## 8. Pre-production gate

- [ ] Deploy checks — deferred: release manager
- [ ] Seed and address the demo on production — deferred: release manager and Lutan

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | The guest sees "Save name" and "Change password" on `/account/password` | accepted; decision file, "Found, not fixed" |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Whether the sample animals and the wording are good enough to show a stranger (there are no photographs) | `/demo` |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [ ] The manual list — pending: a person to look at the demo

Manual verification by: pending: a person to look at the demo

### Result

- [x] Open defects are fixed or accepted above
- [x] Checklist referenced from the PR
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
