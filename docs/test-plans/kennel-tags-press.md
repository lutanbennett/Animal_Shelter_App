# Test plan: kennel tags press

## Header

| | |
|---|---|
| Feature | Enclosures → Kennel tags: download the QR tag artwork in the app |
| Backlog item | `docs/backlog.md` → `#qr3dp`, `#noscr` |
| Branch / worktree | `claude/kennel-tags-press` @ `C:\Development\Animal_Shelter_kennel-tags-press` |
| Dev server | `http://localhost:3009` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | the merge of origin/main into this branch |

## 1. Scope and risk

- [x] A card holder downloads their shelter's tag artwork with no developer script
- [x] Areas: `/enclosures`, `/enclosures/tags`, `src/lib/tags/`, `scripts/kennel-tags.mjs`, manual, dictionaries, `package.json` (fontkit now a runtime dependency)
- [x] Cards: `enclosures` and any card granting `facility.enclosures` at read; Admin; signed-out public refused
- [x] Out of scope: plate size, module arithmetic, read distance, the print and weather test

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` equivalent: origin/main merged; four conflicts resolved by hand
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 85s
=== gates: lint exited 0 after 137s
=== gates: test exited 0 after 101s
=== gates: build exited 0 after 244s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: both downloads pressed in headless Chrome, 64 tags on dev; the sheet rendered and looked at
- [x] Same artwork as the script: sheet, CSV and all 64 tag files byte-identical for the same shelter and origin
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: read only
- [ ] Empty state — n/a: not driven; dev's shelter has enclosures, the branch is a single message
- [ ] Invalid input — n/a: no input
- [x] Boundaries: long name shrinks (seen on the sheet), Thai glyph coverage and numeric order tested, 600 tags measured in Node (9.8 s)

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/enclosures/tags` | downloads | pass |
| exactly `enclosures` | link and page | downloads | pass |
| exactly `website_photos` | typed URL | no link, `/no-access` | pass |
| signed out | typed URL | sign-in | pass |

- [x] Every login above tested
- [x] Refused server-side by URL

## 5. Cross-cutting

- [x] Nav: link on the Enclosures page; no menu entry added
- [x] Manual topic added and present at `/manual`
- [ ] Translation path — n/a: interface strings are in both dictionaries, no stored content
- [x] 375px: no overflow
- [x] Console clean, no 4xx/5xx

## 6. Regression

- [x] `/enclosures` and `/manual` loaded
- [x] Shared files: `/manual` loaded; dictionaries covered by typecheck and tests
- [x] Gates pass after the merge

## 7. Documentation

- [x] Backlog note added to `#qr3dp` here; the `#noscr` progress note goes on the `backlog` branch after merge. Neither ticked
- [x] Decision: `docs/decisions/2026-12-07-kennel-tags-press.md`
- [x] README still accurate
- [x] **Release notes.** Line added, tagged `enclosures`
- [x] Commit messages say why
- [x] Claims measured

## 8. Pre-production gate

- [ ] Tested SHA is main's tip — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke test on test: both downloads — deferred: release manager
- [ ] Timezone behaviour — n/a: no dates
- [ ] Band edges — n/a: no threshold changed
- [x] Evidence is tool output
- [ ] Public pages — n/a: none changed
- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback: redeploy the previous ref; no schema to revert

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | main holds the two dictionaries with CRLF line endings | accepted: left as main has them |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Print one plate from the app's file and scan it (already `#qr3dp`'s open half) | Enclosures → Kennel tags |

## Sign-off

- [x] Everything verifiable without human eyes was run
- [x] Nothing ticked that was not executed

Automated checks by: Claude  Date: 2026-12-07

- [ ] The manual list is checked by a person — pending: the print test

Manual verification by: pending: print and scan one plate

- [x] Open defects fixed or accepted
- [ ] Checklist pasted into the PR — n/a: linked from the PR body
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
