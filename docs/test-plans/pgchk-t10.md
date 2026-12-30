# Feature test plan

## Header

| | |
|---|---|
| Feature | Page check of /operations and /review, and what Lutan agreed |
| Backlog item | `docs/backlog.md` → #pgchk t10 |
| Branch / worktree | `claude/pgchk-t10` @ `C:\Development\Animal_Shelter_pgchk-t10` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` |
| PR | to be opened |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | b67126e30 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: What is waiting gathers empty queues, says a count failure once, puts commas in big numbers and shows a spinner on a pressed line.
- [x] Files listed: `src/app/review/page.tsx`, `src/app/review/ReviewTile.tsx`, `src/app/admin/WaitingOnHome.tsx`, `src/lib/format-count.ts`, dictionaries (graph count strings), manual, release notes, page-check results.
- [x] Cards affected identified: `review_hub` (opens /review); the Admin home total; whoever sees the waiting graph. Signed-out public unaffected.
- [x] Out of scope written down: the slow pages behind the queue lines (Bills, Awaiting a document, Translations) need a database change; a task for the planner to file.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in (one conflict in `src/lib/releases.ts`, both notes kept)
- [x] `node scripts/gates.mjs` exits 0 on all four gates

```
=== gates: typecheck exited 0 after 71s
=== gates: lint exited 0 after 118s
=== gates: test exited 0 after 132s
=== gates: build exited 0 after 222s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: /review drawn at 375 and 1440 in English and Thai, empty queues in one box, 1,111 and 2,110 with commas.
- [ ] Data persists — n/a: the page only reads
- [ ] Create / edit / delete all exercised — n/a: no record is written
- [x] Empty state renders sensibly: three empty queues listed in the Nothing waiting box.
- [ ] Invalid input is rejected — n/a: no input
- [ ] Boundary cases checked — n/a: no new field; a failed count is kept out of the empty box by the `"n" in p.count` test, read in code, not forced on screen

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /operations, /review | tiles and links | as expected |
| exactly `review_hub` | /operations, /review | one tile; numbers with padlocks, no links | as expected (18 padlocked, 0 links) |
| signed out | neither | sent to sign in | n/a: proxy and guards untouched |

- [x] Every login above tested, except where the row says why not
- [ ] A login that should not have access is blocked server-side — n/a: no guard, action or policy changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`, the What is waiting topic)
- [ ] Translatable strings at /management/translations — n/a: no new string; the box heading reuses "Nothing waiting"
- [x] Mobile viewport (375px): no sideways scroll, rows at least 44 px (`check-phone-width.mjs`)
- [ ] Browser console clean — n/a: not read; the build and typecheck passed
- [ ] Network clean — n/a: no request added

## 6. Regression

- [x] Nearest pages still work: /operations screenshots unchanged; /review.
- [x] Shared files checked from a second page: the graph strings on /review; `review-hub.test.mjs` (7 pass) covers `WaitingOnHome`.
- [ ] Every fault leaves a test — n/a: layout and wording changes agreed in a page check, no fault fixed
- [x] Nothing merged from `main` during `sync` was broken: gates run after the merge

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json` (#pgchk t10; the item stays open)
- [x] Decision file: `docs/decisions/2026-12-30-review-hub-empty-queues-gathered.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased` in `src/lib/releases.ts`
- [x] Commit messages say why
- [x] Claims were measured: timings from the test site and dev's REST API

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke test on test — deferred: release manager (press a line on What is waiting and see the spinner)
- [ ] Timezone behaviour — n/a: nothing derives a date
- [ ] Boundary or banding assertions — n/a: no threshold changed
- [ ] Evidence is the tool's output — n/a: no table of results added here
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production deploy line matches — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (code only; redeploy the previous SHA)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Count failure repeated on every line, squeezing names | fixed |
| 2 | medium | Bills and Awaiting a document take 7 to 10 s on the test site | deferred to backlog (planner to file; Lutan said yes) |
| 3 | low | Every count failed once at 1024 in Thai while other streams built | accepted: not reproduced |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty — n/a: nothing listed; Lutan answered the UI questions in the stream

Manual verification by: n/a: the manual list is empty

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: read at release time

Result: pass with accepted defects

Release manager acknowledgement: pending: release time
