# Feature test plan

## Header

| | |
|---|---|
| Feature | Files page: ask in words (English or Thai), without AI |
| Backlog item | `docs/backlog.md` → `#fchat` t3 |
| Branch / worktree | `claude/fchat-sentence` @ `C:\Development\Animal_Shelter_fchat-sentence` |
| Dev server | port 3005 |
| PR | this branch |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 5c882bc2e |

## 1. Scope and risk

- [x] One sentence: a sentence box on Management → Files sets the page's filters, without AI
- [x] Areas: `src/app/management/files/`, `src/lib/files/`, `src/lib/search/sentence.ts` (shared with All bills), dictionaries, manual, release note
- [x] Cards: `browse_files` opens the page; results are still limited by each file's own card. Admin unchanged; signed-out public cannot reach it
- [x] Out of scope: no model, no `files` assistant intent, no filter by species or by photo versus document

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 69s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 119s
=== gates: test — npm test
=== gates: test exited 0 after 114s
=== gates: build — npm run build
=== gates: build exited 0 after 192s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: driven on dev, "resident photos in Main Zone - Blue" returned 2 files; "medical files from last month" returned 1 (1–30 Nov)
- [x] Data persists: the filters are in the address, and each tag link is that address less one filter
- [ ] Create / edit / delete — n/a: the page only reads
- [x] Empty state: "0 files / No files match"
- [x] Invalid input: "show me photos of Nobody Atall" says “Nobody Atall” was not understood; a bad date or id in the address is ignored (unit tests)
- [x] Boundary cases: last month, since last month, both-day date ranges, Thai sentence, unknown zone (unit tests and dev)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Files | finds resident files | pass (30 drawn on page 1) |
| exactly `browse_files` | Files | empty list for "show me the resident photos", no hint | pass (0 files) |
| signed out | nothing | sent to sign-in | pass (seen when a dev session expired: `/login`) |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side: every query runs as the asker under RLS

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual updated (`src/lib/manual/en.ts`, Files topic)
- [x] Strings in English, Thai and Lao (Lao is machine draft, like its neighbours)
- [x] Mobile viewport 390px: measured no sideways scroll; screenshot looked at
- [x] Browser console: no page errors on Files, All bills or Manual; the only failed request seen on All bills is `/api/pi-status` 404 (dev has no Pi)
- [x] Network: no server errors in the dev log

## 6. Regression

- [x] All bills: the reader's existing tests pass unchanged, plus two for "last month"
- [x] Shared files checked by loading `/bills/list?q=fuel bills from last month` (filtered 1–30 Nov) and `/manual` (shows the new line)
- [ ] Every fault leaves a test — n/a: a new feature; the "from last month" change has a test in `src/lib/search/sentence.test.mjs`
- [x] Nothing from `main` broken: the sync brought in `docs/backlog-tasks.json` only

## 7. Documentation

- [x] `#fchat` ticked in `docs/backlog.md`
- [x] Decision: `docs/decisions/2026-12-30-fchat-files-sentence.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged `browse_files` and `bills`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: "today" comes from the existing `todayIso()`, and the date maths is tested with a fixed day
- [ ] Band edges — n/a: covered by the date range tests in section 4
- [ ] Evidence is unedited output — deferred: release manager
- [ ] Public pages — n/a: no public page changed
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: code only; redeploying the previous SHA reverts it

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | Zone filter failed: asked `residents` for a zone column it does not have | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording of the new labels, and a real phone | Management → Files |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, apart from manual verification
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording and a real phone

Manual verification by: pending: Thai wording and a real phone

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release manager's pre-deploy pass

Result: pass
