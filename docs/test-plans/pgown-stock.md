# Feature test plan: pgown-stock

## Header

| | |
|---|---|
| Feature | Stock use, Bills waiting and Release notes load only what is shown |
| Backlog item | `docs/backlog.md` → #pgown t2, t5 |
| Branch / worktree | `claude/pgown-stock` @ `C:\Development\Animal_Shelter_pgown-stock` |
| Dev server | `http://localhost:3006` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | 1b75f7906 |

## 1. Scope and risk

- [x] Change is described in one sentence: Stock use asks each forecast only for its own date windows, and Bills and Release notes read a card's or release's details when it is opened.
- [x] Files touched: `src/app/management/stock-usage/page.tsx`, `src/app/bills/` (`page.tsx`, `BillsInbox.tsx`, `card-detail.ts`), `src/app/releases/` (`page.tsx`, `ReleaseNotes.tsx`, `actions.ts`, `notes.ts`), `src/lib/releases.ts`
- [x] Cards affected: whatever carries `bills.all` (the card detail read asks it), `record_bill` (no detail read), `stock.usage`; release notes for every signed-in login
- [x] Out of scope: #pgown t6, t7, t8; no medicine/food switch added; `record_files_waiting` per card left

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: merged `origin/main`; one conflict in `src/lib/releases.ts`, both notes kept
- [x] `node scripts/gates.mjs`, all four 0. The first run failed lint (the new release-notes action was not listed in `check-permission-catalogue.mjs`); this is the run after that fix:

```
=== gates: typecheck exited 0 after 47s
=== gates: lint exited 0 after 237s
=== gates: test exited 0 after 106s
=== gates: build exited 0 after 65s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration in this change

## 4. Functional checks

- [x] Happy path: opened a bill card, three slip cards, an older release in both views and a `#v…` link; text and form fields identical between old and new code on the same data
- [ ] Data persists — n/a: the change is to what is read; no save path changed
- [ ] Create / edit / delete — n/a: no save path changed
- [x] Empty state: Stock use with no comparable counts drew its empty message before test counts were added
- [ ] Invalid input — n/a: no new input
- [x] Boundary cases: a card with no photo, slips with no date and no payee match, a release opened from a link

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/bills`, `/releases`, `/management/stock-usage` | bill form on open | as expected |
| exactly `record_bill` | `/bills` | amount and note card, no bill form | as expected |
| signed out | `/bills` | refused by the unchanged page and proxy | not re-driven; `loadCardDetail` asks `bills.all` itself |

- [x] Signed-in logins above tested
- [ ] A login without access is blocked server-side — n/a: page guards unchanged; the new actions check `bills.all` (bills) and a signed-in login (releases) in code, and were not called directly

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: nothing a person does has changed
- [ ] Translatable strings — n/a: only existing strings used
- [x] Mobile viewport (375px): an opened bill card and an opened release have no sideways overflow (measured, not looked at)
- [x] Browser console clean apart from the `/api/pi-status` 404 dev always gives
- [x] Network: no other 4xx/5xx on Bills or Release notes

## 6. Regression

- [x] Pages checked: Stock use, Bills, Release notes (both views)
- [ ] Shared files — n/a: only `releases.ts` data touched, shown on `/releases` which was loaded
- [ ] Every fault leaves a test — n/a: not a fault fix; it changes how much is loaded
- [x] Nothing merged from `main` was broken: it touched none of these pages

## 7. Documentation

- [x] Backlog tasks #pgown t2 and t5 ticked on this branch; the story stays open
- [x] Decision file `docs/decisions/2026-12-31-pgown-stock-bills-releases.md`
- [ ] `README.md` — n/a: nothing it describes changed
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims measured: figures in the decision file are from runs on 2026-12-31

## 8. Pre-production gate

- [ ] Tested build and deployed checks — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| What | How |
|---|---|
| Opening a bill and an older release on a phone | press one of each and see it fills in |

## Sign-off

Automated checks by: Claude  Date: 2026-12-31
Manual verification by: pending: nobody has looked at it on a screen
Result: pass
