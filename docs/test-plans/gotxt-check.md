# Feature test plan

## Header

| | |
|---|---|
| Feature | Check home page navigation with 40 real sentences |
| Backlog item | `docs/backlog.md` → #gotxt t3 |
| Branch / worktree | `claude/gotxt-check` @ `C:\Development\Animal_Shelter_gotxt-check` |
| Dev server | `http://localhost:3006` |
| PR | not yet open at this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | ead2019f0 |

## 1. Scope and risk

- [x] Change is described in one sentence: 40 sentences are kept and scored, and the plain misses are fixed (22/40 to 30/40).
- [x] Files touched: `src/lib/assistant/` (sentence fixture and test, navigate.ts, navigate-catalogue.ts, intents/lookups.ts), releases.ts, backlog, decision file
- [x] Cards affected: the assistant card's home box; admin unchanged in access; signed-out public unaffected
- [x] Out of scope: the findings listed in `docs/decisions/2026-12-31-gotxt-sentence-score.md`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of four exit codes, all `0`

```
=== gates: typecheck exited 0 after 87s
=== gates: lint exited 0 after 220s
=== gates: test exited 0 after 204s
=== gates: build exited 0 after 448s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 4. Functional checks

- [x] Happy path works end to end (driven Chrome on port 3006: four sentences typed on /assistant landed on /stocktake, /deliveries/new, /medical/weight, /stocktake)
- [ ] Data persists — n/a: navigation saves nothing
- [ ] Create / edit / delete all exercised — n/a: navigation saves nothing
- [ ] Empty state renders sensibly — n/a: no list or page added
- [x] Invalid input: a sentence matching nothing gives "none" (existing navigate.test.mjs)
- [x] Boundary cases: "where is <animal>" still goes to the where request (parse.test.mjs)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | every page | sentences open the page | pass |
| exactly one card | only that card's pages | others never offered | pass (navigate-catalogue.test.mjs) |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no route or permission changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page added
- [ ] Manual updated — n/a: the manual describes no list of accepted sentences that changed
- [ ] Translatable strings — n/a: no new interface strings; Thai additions are matching words
- [ ] Mobile viewport (375px) — n/a: no layout change
- [ ] Browser console clean — n/a: no component changed
- [ ] Network clean — n/a: no request added

## 6. Regression

- [x] The pages nearest the change still work: the 15 keyword requests' tests pass (113 assistant tests)
- [x] Shared files: releases.ts only gains one line
- [x] **Every fault leaves a test.** `src/lib/assistant/navigate-sentences.test.mjs` fails if the score drops below 18 English and 12 Thai
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file added
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [x] **Release notes.** One line in `unreleased`, tagged with the assistant card
- [x] Commit messages say why
- [x] Claims were measured: scores come from the test's own output

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing derives a date
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] `deploy: production` ref matches — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and code in one PR — n/a: no migration
- [x] Rollback position stated: redeploy the previous SHA; no schema or data changes

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | 10 of 40 sentences still miss (see the decision file) | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty — n/a: nothing needs a person to look

Manual verification by: n/a: nothing needs a person to look

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links to this file
- [ ] Handed to the production release manager — n/a: the release pass reads this file

Result: pass with accepted defects

Release manager acknowledgement: pending: release pass
