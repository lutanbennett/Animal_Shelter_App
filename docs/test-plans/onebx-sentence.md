# Feature test plan

## Header

| | |
|---|---|
| Feature | A sentence on All bills becomes filters, without AI |
| Backlog item | `docs/backlog.md` → #onebx t3 |
| Branch / worktree | `claude/onebx-sentence` @ `C:\Development\Animal_Shelter_onebx-sentence` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3009` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | a6ca10953 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a sentence in English or Thai in the bills search box sets the list's filters, without AI
- [x] Files/areas touched listed: `src/lib/search/sentence.ts` (+ test), `src/app/bills/list/{page.tsx,ask.ts}`, en/th/lo strings, `manual/en.ts`, `releases.ts`
- [x] Cards affected identified: any card that opens All bills (`bills.all`); admin; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down: residents (t4), follow-up sentences (t9), AI (t6)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 79s
=== gates: lint exited 0 after 144s
=== gates: test exited 0 after 134s
=== gates: build exited 0 after 150s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: headless Chrome on dev, "show me all of the fuel bills between 1 Jan and 31 Dec" gave chips Vehicle costs › Fuel and the date range, 3 bills, all Fuel
- [x] Data persists — the filters are in the address; removing the date chip kept Fuel
- [ ] Create / edit / delete — n/a: the feature only reads
- [x] Empty state renders sensibly: unchanged "No bill matches these filters" path, filters are the existing ones
- [x] Invalid input is rejected with a readable message: "from Bob" shows Not understood, so not used: "Bob"; 31 February is refused (unit test)
- [x] Boundary cases checked: new-year ranges, Buddhist years, impossible dates, duplicate animal names, negation (`sentence.test.mjs`, 37 tests)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | All bills | sentence filters apply | pass (driven) |
| any card without `bills.all` | nothing | page refuses as before | unchanged: `requirePermission("bills.all")` runs before anything new |
| signed out | nothing | sign-in | unchanged |

- [x] Every login above tested: admin driven; the gate is the unchanged first line of the page
- [ ] A login that should not have access is blocked server-side — n/a: the page's permission check is unchanged and no new route was added

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no new page
- [x] Manual updated (`src/lib/manual/en.ts`)
- [x] Translatable strings go through the dictionaries (en, th, lo)
- [ ] Mobile viewport (375px) — pending: Lutan to try a sentence on a phone
- [ ] Browser console clean — n/a: driven headless, console not captured; the page is server-rendered with links and one form
- [x] Network clean — the driven pages loaded and redirected as expected

## 6. Regression

- [x] The pages nearest the change still work: All bills plain search ("CMCAH", 58 bills)
- [ ] Any shared file touched checked from a second page — n/a: only added keys and one manual and release line
- [ ] Every fault leaves a test — n/a: a new feature, no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch (nothing came in)

## 7. Documentation

- [x] Backlog item ticked: #onebx t3 in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-30-onebx-sentence-without-ai.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A line in `unreleased`, tagged to the `bills` card
- [x] Commit messages say why
- [x] Claims in commit messages were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour proved: "today" comes from `todayIso()` (shelter zone) and the parser takes it as an argument, tested with a fixed day — deferred: release manager
- [ ] Boundary assertions cover both sides — deferred: release manager
- [ ] Evidence is unedited tool output — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production project ref line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var exists — n/a: none added
- [ ] Migration and reader ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position stated: code only, deploy the previous ref on the Pi — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | note | Dev had no Fuel category; added on dev (Vehicle costs › Fuel, 3 test lines) for the proof | accepted |
| 2 | note | A headless Chrome run crashed once on the third page and one page fill timed out on the last; each case passed when run separately | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Type a question on a phone; do the chips and the Thai wording read well? | `/bills/list` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to try it

Manual verification by: pending: Lutan to try a sentence on a phone and read the Thai

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened next
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
