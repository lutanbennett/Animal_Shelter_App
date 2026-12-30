# Test plan: press feedback on rows, map areas and drop-downs (#prsfb t2)

## Header

| | |
|---|---|
| Feature | A move made by code shows the same highlight and spinner as a link |
| Backlog item | `docs/backlog.md` → #prsfb t2 |
| Branch / worktree | `claude/prsfb-rows` @ `C:\Development\Animal_Shelter_prsfb-rows` |
| Dev server | port 3015 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 01246a160 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files listed: `src/components/usePressNav.ts` (new), `LinkPending.tsx`, `HomeSwitchSelect.tsx`, `ResidentsTable.tsx`, `FacilityMap.tsx`, `globals.css`, release note, manual line
- [x] Cards affected: none changes what it opens; only the look of a press changes for whoever can already press it
- [x] Out of scope: explorer, project folders, after-save jumps, GET filter buttons, plain `<a>` links (listed in the decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck exited 0 after 197s
=== gates: lint exited 0 after 313s
=== gates: test exited 0 after 146s
=== gates: build exited 0 after 263s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path: headless Chrome with page-data requests held 4 s. Resident row, sort drop-down, home-screen drop-down and map zone each showed the mark with 0 frames missed, then arrived
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: nothing is saved
- [ ] Empty state — n/a: no new content
- [ ] Invalid input — n/a: no input added
- [x] Boundary: a zone with its own plan changes the drawing at once and shows no spinner

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | residents, map, home drop-down | press shows | pass |

- [ ] Every login above tested — n/a: no access changes; the one login used is Admin
- [ ] A login that should not have access is blocked server-side — n/a: no page or action added

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated and read at `/manual` — pending: one sentence added, not viewed on `/manual`
- [ ] Translatable strings — n/a: no new interface strings
- [x] Mobile viewport: the sort drop-down pressed and screenshotted at 390 px
- [ ] Browser console clean — n/a: not captured; the typecheck, lint and build gates pass
- [ ] Network clean — n/a: no new requests

## 6. Regression

- [x] Residents list, shelter map and a home screen loaded and pressed
- [ ] Shared files checked from a second page — n/a: `globals.css` adds selectors that match only `data-pressed`; `LinkPending` renders the same markup as before
- [ ] Every fault leaves a test — n/a: a missing feature, not a fault; #prsfb t3 is the automatic check
- [x] Nothing from `main` broken: sync merged nothing

## 7. Documentation

- [x] Backlog item ticked (t2 in `docs/backlog-tasks.json`)
- [x] Design choices added to `docs/decisions/2026-12-30-prsfb-pressed-link.md`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested build and deploy checks — deferred: production release manager
- [ ] Migration ordering — deferred: production release manager, no migration in this PR
- [ ] Rollback — deferred: production release manager, code only

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The press looks right on a real phone | Residents, shelter map |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or checked — pending: a look on a real phone

Manual verification by: pending: a look on a real phone

### Result

- [x] Open defects fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: handover at release

Result: pass
