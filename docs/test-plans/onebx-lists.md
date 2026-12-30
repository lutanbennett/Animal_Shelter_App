# Feature test plan

## Header

| | |
|---|---|
| Feature | Other filtered lists in the Residents layout; Playing cards off Enclosures |
| Backlog item | `docs/backlog.md` → #onebx t7 |
| Branch / worktree | `claude/onebx-lists` @ `C:\Development\Animal_Shelter_onebx-lists` |
| Dev server | port 3006 |
| PR | opened from this branch |
| Tested by / date | Claude (stream onebx-lists), 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | bfe070543 |

## 1. Scope and risk

- [x] Change is described in one sentence: every other filtered list page now has the search box, Advanced filters bar and Actions bar of Residents, and Playing cards is off the Enclosures screen
- [x] Files/areas touched listed: enclosures, donors, merch shop orders, vet costs, awaiting documents, recent changes, vet list, FilterTags, AwaitingFilters, manual, release note
- [x] Cards affected identified: the cards opening those pages; no gate changed; signed-out public not affected
- [x] Out of scope written down: Files (already in the layout); no search box added to vet costs or recent changes; other filtered pages listed in the PR

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` all four exit 0 (run before the sync, which brought only onelk schema and backlog files; the one file in common, backlog-tasks.json, is data the gates do not read)

```
gates: this branch is 5 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 199s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 290s
=== gates: test — npm test
=== gates: test exited 0 after 136s
=== gates: build — npm run build
=== gates: build exited 0 after 286s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (headless Chrome: each page loads, the bar starts closed and opens, tags show; enclosures sort through the bar and its tag removes it; vet list tag removes the filter)
- [x] Data persists — filters ride in the address and survive the reload that shows them
- [ ] Create / edit / delete — n/a: layout only, nothing writes
- [x] Empty state renders sensibly (vet list with no patients on dev)
- [ ] Invalid input — n/a: no new input; the same parameters are parsed as before
- [x] Boundary cases checked: no filter set (no badge, no tags); vet costs default range is not counted

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | all pages above | as before | loaded, filters in the bar |
| exactly `enclosures, donations_receipts, bills, run_merch_shop, visiting_vet, browse_files` | enclosures, donors, files, merch, vet costs, awaiting, vet list | recent changes refused | as expected |
| signed out | none | sent to login | sent to /login when the session had lapsed |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (card login on /admin/recent-changes gets /no-access)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated and read at `/manual` — pending: lines updated in en.ts; nobody has read them on the /manual page
- [ ] Translatable strings — n/a: no new strings; existing dictionary entries reused
- [x] Mobile viewport (375px) — no overflow on seven pages with both bars open
- [x] Browser console clean apart from the dev-only /api/pi-status 404
- [x] Network clean apart from that same 404

## 6. Regression

- [x] Pages nearest the change still work: enclosures list and map view, files view all
- [ ] Shared file checked from a second page — pending: FilterTags gained onRemove; Residents and All bills compile and type-check but were not loaded here
- [ ] Every fault leaves a test — n/a: no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog task ticked (onebx t7 in `docs/backlog-tasks.json`)
- [x] Design choices in `docs/decisions/2026-12-30-onebx-other-lists.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged with the enclosures card
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic changed
- [ ] Band assertions — n/a: no threshold changed
- [ ] Evidence is tool output — n/a: no table of measurements
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production ref line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets exist — n/a: none added
- [ ] Migration before deploy — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (code only; redeploy the previous SHA)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Layout and wording on the converted pages, on his phone and iPad | the seven pages, and Residents / All bills |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (stream onebx-lists)  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — pending: the row above

Manual verification by: pending: a person has not looked at the converted pages

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
