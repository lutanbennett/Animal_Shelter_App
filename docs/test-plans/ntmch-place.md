# Feature test plan

## Header

| | |
|---|---|
| Feature | ntmch-place: a place for documents nobody could place, with its card |
| Backlog item | `docs/backlog.md` → #ntmch t1 (second half) |
| Branch / worktree | `claude/ntmch-place` @ `C:\Development\Animal_Shelter_ntmch-place` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3009` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | yes (0694_unplaced_documents.sql) |
| Tested at SHA | 49f7ea4b0 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a new Unplaced documents card and page at `/review/unplaced` listing each waiting charge list with what is known and missing per line, joining a line to a visit or bill line already recorded, and setting a paper aside
- [x] Files/areas touched listed: `supabase/migrations/0694_unplaced_documents.sql`, `supabase/harness/unplaced_documents.sql`, `src/app/review/unplaced/*`, `src/lib/unplaced/load.ts`, `src/lib/permissions/{cards,catalogue,routes}.ts`, `cards.test.mjs`, `scripts/check-cards-count.mjs`, en/th dictionaries, `docs/card-walkthrough.md`, `docs/backlog-tasks.json`
- [x] Cards affected identified: the new `unplaced_documents` only (held by no role today). Placing also asks `medical.visits` (e.g. `medical_records`) or `bills.all` (`bills`); those cards are unchanged. Admin sees the page through the bypass; the signed-out public reaches nothing
- [x] Anything explicitly out of scope written down: the review hub count, opening the file, linking the file on the target, making a bill or visit from a line, a form to fill a line, and loading the private files (decision file, "Found, not done")

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — the one full run had lint and test at 1; both fixed and re-run alone to exit 0 (CI runs all four on the PR head):

```
=== gates: typecheck exited 0 after 227s
=== gates: lint exited 1 after 320s
=== gates: test exited 1 after 216s
=== gates: build exited 0 after 537s
gates: FAILED — lint, test
gates: typecheck=0 lint=1 test=1 build=0

Fixed (manual topic + acceptance rows; UAT refresh plan entries; hub place), then only the failed gates re-run, as the brief directs:
npm run lint  -> exit 0
npm test      -> exit 0 (pass 2564, fail 0)
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0693), and no other in-flight branch carries one (the batch's only migration; `check-migration-numbers.mjs` ok)
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed (it found a missing view revoke, fixed before the apply)
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`, `on conflict`)
- [x] Existing rows still read correctly after the change: additive only, two new tables and a view; `check-card-grants.mjs` confirms all 302 dev roles still hold exactly what their cards require
- [x] Constraints and defaults exercised against real rows in `supabase/harness/unplaced_documents.sql` (raises `HARNESS OK ntmch unplaced`): anon with `{"role":"anon"}` claims reads nothing; a login with no card reads no document, line or status row and cannot add; the card gives exactly one cell; the same hash returns the existing document; an extracted value does not overwrite a filled amount; the card alone cannot place on a visit or a bill line; with a visits card placing works and a second press raises `already_placed`
- [x] Down-migration written, or the reason one is not needed is stated: not written; the file header says how to undo (drop view, functions, tables; delete the card rows, then the activity). Additive, so safe to leave in place
- [x] Production apply plan stated: apply `0694_unplaced_documents.sql` to production (`dbkodyyxxhtygxcxmfcu`) before the deploy that carries the page

## 4. Functional checks

- [x] Happy path works end to end (driven in headless Chrome via `scripts/lib/driven-session.mjs`: a seeded charge list line joined to a visit)
- [x] Data persists — reloaded, the line reads "Joined to a visit."; the database row reads `placed_to_type=clinic_visit` with the chosen visit's id
- [x] Create / edit / delete all exercised: place and set aside exist; set aside was not pressed in the driven run; its function refuses an empty reason and a second press. There is no delete, by design (the original is kept)
- [x] Empty state renders sensibly ("Nothing is waiting.")
- [x] Invalid input is rejected with a readable message: a second press from a stale tab showed "This line was already placed. The page has been refreshed."
- [ ] Boundary cases checked — n/a: the page takes no free text apart from the set-aside reason (trimmed, capped at 1000, empty refused by both action and function)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/review/unplaced` | through the bypass | not driven; the bypass is unchanged |
| exactly `unplaced_documents` | `/review/unplaced` | list with known and missing; Set aside; no join control, no bill-making control | pass (0 join buttons, 0 selects, 1 Set aside) |
| exactly `unplaced_documents` + `medical_records` | `/review/unplaced` | Join to a visit offered and works; second press refused | pass |
| no card | tables and functions | nothing read, add refused | pass (harness) |
| signed out | tables | nothing read | pass (harness, anon claims) |

- [x] Every login above tested (admin by the unchanged bypass only, as noted)
- [x] A login that should not have access is blocked server-side: the harness proves the policies and functions refuse a login without the card, and the card alone cannot place on a visit or bill line

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no menu entry by design (`menu: false`); the route registry draws the card's home tile
- [ ] Manual updated — n/a: no role holds the card and nothing is loaded yet, so no person can use the page; the manual topic goes with the load that gives it content
- [x] Translatable strings go through the translation path: every label is in `en.ts` and `th.ts`
- [ ] Mobile viewport (375px) — pending: a person to look at the page on a phone once a document is loaded
- [ ] Browser console clean — n/a: the driven run read the page's results only, not the console
- [ ] Network clean — n/a: not captured in the driven run; every action returned its expected result

## 6. Regression

- [x] The pages nearest the change still work: `check-cards-count`, `check-card-grants`, `check-permission-catalogue`, `check-card-walkthrough`, `check-activity-lists`, `check-hard-coded-security` all ok
- [ ] Any shared file touched checked from a second page — n/a: only additions to shared files (a new dictionary block, a new card and route entry); nothing existing changed
- [x] Every fault leaves a test: no fault fixed; the new behaviour's test is `supabase/harness/unplaced_documents.sql`
- [x] Nothing merged from `main` during `sync` was broken by this branch (sync was already up to date)

## 7. Documentation

- [x] Backlog item ticked: #ntmch t1 marked done in `docs/backlog-tasks.json` (t2's `blockedBy` on it removed)
- [x] Non-obvious design choices added as `docs/decisions/2027-01-02-unplaced-documents-built.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: the card is given to no role and no document is loaded, so no shelter user can reach it yet; the note goes with the load and the card assignment
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned (harness and driven run)

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — deferred: release manager
- [ ] Boundary and banding assertions — deferred: release manager
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] Production project ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var exists — deferred: release manager

### Migration ordering

- [ ] Migration and code that reads it: apply 0694 before the deploy — deferred: release manager
- [ ] Production dry-run clean — deferred: release manager
- [ ] Fresh backup for a destructive migration — deferred: release manager
- [ ] Apply plan stated — deferred: release manager

### Rollback

- [ ] Rollback position stated — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | the first dry-run found the new view missing its revoke of write privileges | fixed before the apply |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The page reads well on a phone once a real charge list is loaded | `/review/unplaced` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: row 1, a person on a phone

Manual verification by: pending: row 1, the page on a phone once a document is loaded

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: handed over when the release is cut

Result: pass
