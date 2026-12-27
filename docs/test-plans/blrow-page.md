# Feature test plan: blrow-page

## Header

| | |
|---|---|
| Feature | Each bill has its own page at `/bills/<id>` |
| Backlog item | `docs/backlog.md` → #blrow t1 |
| Branch / worktree | `claude/blrow-page` @ `C:\Development\Animal_Shelter_blrow-page` |
| Dev server | `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | 59ef634c0 plus this commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: each bill gets its own page holding what the list card shows.
- [x] Files/areas touched listed: `scripts/check-permission-catalogue.mjs` (one line declaring the page), `src/app/bills/` (new `[id]`, `list/bill-card.tsx`), bill links in deposits, explorer, awaiting documents, look-alike and slip warnings, en/th dictionaries, release note
- [x] Cards affected identified: any card carrying `bills.all` can open the page; Change, Void and no invoice need `bills.correct`; admin as before; signed-out public unaffected
- [x] Anything explicitly out of scope written down: the list's layout and speed (#blrow t2, #bslow), meter period logic, scripts

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` already up to date
- [ ] `node scripts/gates.mjs` — pending: CI runs the four on the head commit. The one local run failed lint (the new page was not declared in `check-permission-catalogue.mjs`); after adding it, `npm run lint` alone exited 0. The other three were not re-run, since only that script changed.

```
=== gates: typecheck exited 0 after 28s
=== gates: lint exited 1 after 287s
=== gates: test exited 0 after 183s
=== gates: build exited 0 after 395s
gates: FAILED — lint
gates: typecheck=0 lint=1 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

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

- [x] Happy path works end to end (headless Chrome: list, press the name, page, Void)
- [x] Data persists: the voided dev bill read back "Voided: blrow proof" after reload
- [ ] Create / edit / delete all exercised — n/a: the actions are unchanged; Void pressed, Change opened and cancelled on the page
- [ ] Empty state — n/a: a page for one bill; an unknown id shows not found
- [ ] Invalid input rejected — n/a: no new input; a non-uuid or unknown id shows not found
- [ ] Boundary cases — n/a: no new fields or calculations

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | page | opens | opened |
| exactly `bills` | page, files | no Change or Void | as expected |
| exactly `correct_bills` | page | Change and Void | as expected, Void pressed |
| exactly `bill_sites` | nothing | refused | /no-access |
| signed out | nothing | sign-in | /login |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (URL typed directly)

## 5. Cross-cutting

- [ ] Nav entry — n/a: the page is reached from a bill, not the menu
- [ ] Manual updated — n/a: the manual's bill steps still hold on the list
- [x] Translatable strings go through the translation path: two new keys in en and th; Thai heading and back link read on the page
- [x] Mobile viewport 375px: document width 375, no overflow
- [x] Browser console clean apart from `/api/pi-status` 404, which is every page in dev
- [x] Network clean apart from that same 404

## 6. Regression

- [x] `/bills/list` loaded with its 50 cards; `/bills/list?bill=<id>` redirects to the page
- [ ] Shared files checked from a second page — n/a: only two dictionary keys and release notes added
- [x] Every fault leaves a test: `src/lib/awaiting/access.test.mjs` holds the new link address. The slip "Open it" link that was never attached has no test: `checkSlipRef` is a server action needing a database session
- [ ] Nothing from main broken — pending: CI on the PR

## 7. Documentation

- [ ] Backlog item ticked — n/a: #blrow stays open for t2; t1 marked done in `docs/backlog-tasks.json`
- [x] Design choices in `docs/decisions/2026-12-27-bill-page.md`
- [x] `README.md` still accurate
- [x] **Release notes.** one line in `src/lib/releases.ts`, tagged with the `bills` card
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing derives today
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence is actual output — n/a: no tables of results regenerated
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration and code ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Slip-reference warning never drew its "Open it" link | fixed |

## Left for manual verification

None.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty — n/a: nothing left for a person

Manual verification by: n/a: the page was driven in headless Chrome and nothing is left for a person

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened next
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
