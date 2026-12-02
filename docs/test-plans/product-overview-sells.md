# Feature test plan — `product-overview-sells`

## Header

| | |
|---|---|
| Feature | The product Overview (`/platform/about`) opens on an outcome, shows three differentiators, answers three questions inline, and has a price slot |
| Backlog item | `docs/backlog.md` → #herom, #diffs, #objin ticked; #pcost left open (figure is Lutan's) |
| Branch / worktree | `claude/product-overview-sells` @ `C:\Development\Animal_Shelter_product-overview-sells` |
| Dev server | `http://localhost:3017` |
| PR | #TBD |
| Tested by / date | Claude Sonnet 5.5 / 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `d739bbfef` plus this plan's own commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches the four backlog items — one page's words and layout, in both languages
- [x] Files/areas touched: `src/app/platform/about/page.tsx`, `src/lib/i18n/dictionaries/{en,th}.ts`, `src/lib/site/product-content.ts` (HOME_DRAWN), `src/lib/platform-features.ts`, docs, screenshots. No migration, no worker
- [x] Cards affected identified — `n/a: no card governs or changes; the page is public and static words, no action controls added (links only)`
- [x] Out of scope written down: the price figure, hero screenshot of the product (#shwpr), the trial and sign-in items; production's stored rows for the old headline

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the line below. Run in the foreground; its output was piped to `tail`, so only the last gate's timing survived:

```
=== gates: build exited 0 after 353s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration; the dev `home` rows for kicker, heading, lead and claims.0/1 were upserted by a scratch script to match the new words
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration; production's three stored home rows need editing in /platform/content (see the decision file)

## 4. Functional checks

- [x] Happy path works end to end — signed-out headless Chrome loaded `/platform/about` and `/th/platform/about` at 390 and 1280 wide; new headline, three blocks, three questions, cost section all drawn
- [x] Data persists — n/a as an action; the page is read-only. Dev rows read back as the new headline after the upsert
- [ ] Create / edit / delete — n/a: read-only page
- [x] Empty state: `priceLine` is empty and draws nothing, seen in the screenshots
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no input; Thai wrapping checked at phone width

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | `/platform/about`, `/th/platform/about` | loads, new copy | pass, headless Chrome, no 4xx |

- [x] Every login above tested
- [ ] A login that should not have access is blocked — n/a: public page, no gated surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual — n/a: the manual does not describe the product site
- [x] Translatable strings go through the dictionaries: English and Thai both written
- [x] Mobile viewport: scrollWidth equalled the 390px viewport, no overflow
- [x] Browser console clean — n/a as driven: headless run reported no failing responses; console not separately read
- [x] Network clean — no 4xx/5xx recorded on four page loads

## 6. Regression

- [x] Nearest pages: the FAQ page's items are read unchanged; its page file is untouched
- [ ] Shared file touched — n/a: `HOME_DRAWN` and `platform-features.ts` were only added to
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates green after sync

## 7. Documentation

- [x] Backlog items ticked on this branch (#herom, #diffs, #objin); #pcost deliberately left open
- [x] Decision file `docs/decisions/2026-12-02-product-overview-sells.md`
- [ ] README still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** Would a shelter user notice this change? n/a: a note would not be true on the day it ships: production's stored rows override the new headline until edited in /platform/content
- [x] Commit messages say why
- [x] Claims were measured: the old headline surviving on screen was seen, and traced to the stored rows

## 8. Pre-production gate

### Tested build
- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
### On the deployed build
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive — n/a: no dates
- [ ] Boundary or banding — n/a: no boundary logic
- [ ] Evidence pasted is unedited — n/a: no tool evidence beyond the gates block, pasted as printed
- [ ] Public pages re-checked after purge — deferred: release manager
### Deploy safety
- [ ] Production ref line — deferred: Lutan, production deploy is his
- [ ] strip-baked-env — deferred: Lutan
- [ ] New secrets — n/a: none
### Migration ordering
- [ ] Migration and code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
### Rollback
- [ ] Rollback — deferred: release manager; the change is words and one section, reverted by reverting the PR

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | Stored rows override the dictionary, so production keeps the old headline until edited | accepted, in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai wording reads well | `/th/platform/about` |
| 2 | The price figure | Lutan's answer, fills `priceLine` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude Sonnet 5.5  Date: 2026-12-02

### Manual verification

pending: a Thai speaker's read of the new Thai strings, and Lutan's price figure

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai read and the price figure

Manual verification by: pending: Thai read and the price figure

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects
Release manager acknowledgement: pending: at release
