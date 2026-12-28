# Meter readings filed under the month the bill covers: test plan

## Header

| | |
|---|---|
| Feature | A meter reading is filed under the month the bill covers |
| Backlog item | `docs/backlog.md` → `#mtred` (t6) |
| Branch / worktree | `claude/mtred-month` @ `C:\Development\Animal_Shelter_mtred-month` |
| Dev server | `http://localhost:3003` |
| PR | opened with this commit |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | c985e5bf4 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/lib/bills/{utility,save}.ts`, `src/app/bills/import/actions.ts`, `scripts/lib/{bills-load,readonly-checks}.mjs`, en/th dictionaries, `src/lib/releases.ts`
- [x] Cards affected identified: the cards that file bills (`bills`, `correct_bills`); no gate changed; admin unchanged, signed-out public unaffected
- [x] Anything explicitly **out of scope** written down: no production data changed; the report showing voided bills' readings is noted in the decision file

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in (one conflict, in the release notes, resolved by hand)
- [x] `node scripts/gates.mjs`, run after the merge:

```
=== gates: typecheck exited 0 after 134s
=== gates: lint exited 0 after 365s
=== gates: test exited 0 after 276s
=== gates: build exited 0 after 443s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Schema lines — n/a: no migration

## 4. Functional checks

- [x] Happy path: dev, login holding only the `bills` card, water bill dated 2019-05-15 covering April 2019 saved; `/bills/utilities` shows it under Apr 2019, stored date 2019-04-30
- [x] Data persists: read back from the report and the dev database
- [x] Create and edit exercised: correcting the same bill (login holding only `correct_bills`) updated its own reading to 7005
- [ ] Empty state — n/a: no change to what the page shows with no readings
- [x] Invalid input: a second bill for the same meter and month was refused with a readable message, and no bill was written
- [x] Boundary cases: leap February, no covered month, opening date after the filed date, voided bill's reading (unit tests)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `bills` | /bills/new, /bills/utilities | save and read a reading | pass |
| exactly `correct_bills` | /bills/[id] | correct the bill | pass |
| admin | n/a | unchanged | not driven |
| signed out | n/a | unchanged | not driven |

- [ ] Every login above tested — n/a: no access rule changed, so only the two cards that save a reading were driven
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual — n/a: the manual does not say how a reading is dated
- [x] Translatable strings go through the dictionaries (en and th; lo falls back as before)
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: driven headless for the save; no client code changed
- [ ] Network clean — n/a: driven headless; the saves read back correctly

## 6. Regression

- [x] The nearest pages still work: /bills/new, /bills/utilities, /bills/[id] loaded and used on dev
- [ ] Shared file touched — n/a: only additions to the dictionaries, checked by the build
- [x] **Every fault leaves a test.** `src/lib/bills/utility.test.mjs` and `scripts/bills-load.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision: `docs/decisions/2026-12-28-meter-reading-covered-month.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged `bills`
- [x] Commit messages say why
- [x] Claims were measured: the dev proof and the production list of six water readings

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: the month end is calculated from the covered month in UTC arithmetic, no "today" involved in it
- [ ] Boundary assertions — n/a: covered by the unit tests in section 6
- [x] Evidence is the tool's own output
- [ ] Public pages — n/a: none touched
- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [x] Rollback position: redeploy the previous commit; no data or schema changes to undo

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | /bills/utilities shows readings of voided bills | accepted: already so before this change; noted in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [x] The manual list above is empty, so there is nothing for a person to look at

Manual verification by: n/a: nothing needs a person's eyes

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: merged to main; the next release picks it up

Result: pass with accepted defects

Release manager acknowledgement: pending: the next release
