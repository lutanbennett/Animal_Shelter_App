# Feature test plan

## Header

| | |
|---|---|
| Feature | Playing-card print sheet and chip list |
| Backlog item | `docs/backlog.md` → `#tapcd` |
| Branch / worktree | `claude/playing-card-sheet` @ `C:DevelopmentAnimal_Shelter_playing-card-sheet` |
| Dev server | `http://localhost:3011` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no (`0501` merged first, #2175) |
| Tested at SHA | branch head at PR time |

## 1. Scope and risk

- [x] Change is described in one sentence: Enclosures → Playing cards prints chosen residents ten to an A4 sheet and downloads the chip links in the same order
- [x] Files/areas touched listed (new route `/enclosures/playing-cards`, `lib/tags/playing-card.ts`, links on Enclosures and Kennel tags, route registry, manual, dictionaries)
- [x] Cards affected identified: `print_signage` only, now opening the new page; nothing existing widened; signed-out public unaffected
- [x] Out of scope written down: writing the chips, and the frame itself

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from the current `origin/main`
- [x] `node scripts/gates.mjs` ends clean

```
=== gates: typecheck exited 0 after 12s
=== gates: lint exited 0 after 140s
=== gates: test exited 0 after 77s
=== gates: build exited 0 after 82s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration here
- [ ] Status reviewed — n/a: no migration here
- [ ] Dry run reviewed — n/a: no migration here
- [ ] Applied to dev — n/a: no migration here
- [ ] Re-runnable — n/a: no migration here
- [ ] Existing rows read correctly — n/a: no migration here
- [ ] Constraints exercised — n/a: no migration here
- [ ] Down-migration — n/a: no migration here
- [ ] Production apply plan — n/a: no migration here, `0501` is in the earlier plan

## 4. Functional checks

Driven in headless Chrome with a login holding exactly the card.

- [x] Happy path: three animals chosen, sheet written to PDF, chip list downloaded in the same order
- [ ] Data persists — n/a: the screen saves nothing
- [ ] Create / edit / delete — n/a: read only
- [x] A resident with no photo, no description or no Thai text prints sensibly and the screen says so
- [ ] Invalid input — n/a: only ticks and a search box
- [x] Boundaries: a very long note warns that it is cut off; eleven or more cards make two sheets (2 PDF pages)

Geometry measured from the print layout: card 85.6 × 54 mm, photo column 34 mm, gutter 2.59 mm, one A4 page (595 × 842 pt) for up to ten. The PDF with white margins was looked at with the browser set to dark.

Photos: the residents used had unreviewed or private-only photos; none of those was offered (6 offered beside 3 not public; 1 beside 1; 0 beside 1). Unit test covers private, unreviewed, medical and video.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | all pages | unchanged bypass | not driven |
| exactly `print_signage` | home tile, print page | opens | as expected |
| exactly `enclosures` | Enclosures, not the print page | sent to /no-access, no link | as expected |
| signed out | nothing new | sign-in | not driven |

- [ ] Every login above tested — n/a: admin is the code bypass and signed-out is the proxy rule, neither changed
- [x] A login that should not have access is blocked server-side (URL hit directly)

## 5. Cross-cutting

- [x] Entry points: home tile, and links gated on the same activity the page asks
- [x] Manual updated (`playing-cards` topic)
- [x] Strings in both dictionaries (`check-thai-dictionary.mjs` ok)
- [x] Mobile viewport 375px: no sideways overflow
- [x] Browser console clean
- [x] Network: no 4xx/5xx during the driven run

## 6. Regression

- [x] Checks nearest the change pass (destination and control activity, section hubs, card walkthrough)
- [x] Shared files: the home page loaded with the new tile
- [x] Nothing merged from `main` broken (gates)

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file `docs/decisions/2026-12-07-playing-card-sheet.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged `print_signage`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding assertions — n/a: no threshold
- [ ] Evidence pasted is unedited — n/a: no deployed evidence yet
- [ ] Public pages re-checked — n/a: no public page changes

### Deploy safety

- [ ] Supabase project ref read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secrets exist — n/a: none

### Migration ordering

- [ ] Migration and code that reads it in one PR — n/a: separate PRs; apply `0501` before deploying this
- [ ] Production dry run — deferred: release manager
- [ ] Backup for a destructive migration — n/a: additive only
- [x] Apply plan stated: `0501`, production, before the deploy

### Rollback

- [x] Rollback position stated: code rolls back by ref; the three catalogue rows can stay, no role holds the card

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | in dark mode the printed margins came out black | fixed |
| 2 | low | lint error in the too-long check | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Print one real sheet on vinyl at 100% and check the size against a card | Enclosures → Playing cards |
| 2 | The card sits right in the frame and nothing important is hidden by the frame edge | the frame |
| 3 | The photo side clears the raised chip | a real card |
| 4 | The Thai wording on the card and screen reads well | the printed sheet |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [ ] The manual list above is empty, or every item checked by a person — pending: first printed sheet

Manual verification by: pending: first printed sheet, frame and chip fit (Lutan)

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is part of the PR
- [ ] Handed to the production release manager — n/a: picked up at release time

Result: pass

Release manager acknowledgement: pending: next release
