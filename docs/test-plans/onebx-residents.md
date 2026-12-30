# Feature test plan

## Header

| | |
|---|---|
| Feature | A sentence on Residents becomes filters |
| Backlog item | `docs/backlog.md` → #onebx (task t4) |
| Branch / worktree | `claude/onebx-residents` @ `C:\Development\Animal_Shelter_onebx-residents` |
| Dev server | `http://localhost:3007` |
| PR | not open at this commit |
| Tested by / date | Claude / 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | a2d59fe1d |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the Residents search box turns a sentence into removable filters for status, zone, enclosure and no microchip
- [x] Files/areas touched listed: `src/lib/search/sentence.ts`, `src/lib/residents/sentence-words.ts`, `src/app/residents/`, `src/app/management/files/ask.ts`, dictionaries, manual, releases
- [x] Cards affected identified: View residents (`resident.record`); the Files browse card gains part zone names
- [x] Out of scope written down: records attached to animals (t8), playing cards (t13), dates, ages, species

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` already up to date
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 218s
=== gates: lint exited 0 after 228s
=== gates: test exited 0 after 166s
=== gates: build exited 0 after 255s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All lines — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (driven headless on dev: typed in the box, Enter, filter tags shown)
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: a read-only filter
- [x] Empty state renders sensibly (Middle Zone is empty on dev: 0 residents)
- [x] Invalid input is rejected with a readable message ("dogs", "last month", a status beside a zone)
- [x] Boundary cases checked (unit tests: two front zones, colour picking one, Thai, names searched directly)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `view_residents` | /residents | sentences filter the list | pass |
| exactly `website_photos` | /residents?q=<sentence> | refused | pass: "You don't have access to this page" |
| admin | /management/files?ask=photos in the front zone | part zone name read | pass |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`)
- [x] Translatable strings go through the dictionaries (en, th)
- [ ] Mobile viewport — n/a: no layout change; the same box and tags, with a longer placeholder
- [ ] Browser console — n/a: the driven run did not collect it
- [ ] Network — n/a: the driven run did not collect it

## 6. Regression

- [x] The pages nearest the change still work (/residents, /management/files with a sentence, /enclosures)
- [x] Shared reader checked: All bills and Files unit tests pass
- [ ] Every fault leaves a test — n/a: no fault fixed; new behaviour is tested in `src/lib/residents/sentence-words.test.mjs`
- [ ] Nothing merged from main was broken — n/a: the sync brought nothing in

## 7. Documentation

- [ ] Backlog item ticked — n/a: #onebx stays open; task t4 is ticked in `docs/backlog-tasks.json`
- [x] Decision file added (`docs/decisions/2026-12-30-onebx-residents-sentence.md`)
- [ ] README — n/a: it does not describe the Residents search
- [x] **Release notes.** One line, tagged `view_residents`
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Deploy checks — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai wording of the placeholder and the warnings, and Thai sentences as people would type them | /residents |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list is empty or checked — pending: Thai wording

Manual verification by: pending: Thai wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: at PR creation
- [ ] Handed to the production release manager — pending: at release

Result: pass
