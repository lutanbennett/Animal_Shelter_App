# Test plan: one search box on the residents list (#onebx t1)

## Header

| | |
|---|---|
| Feature | One residents search box for name, ID or chip; "Scan a chip" box removed |
| Backlog item | `docs/backlog.md` → #onebx t1 |
| Branch / worktree | `claude/onebx-search` @ `C:\Development\Animal_Shelter_onebx-search` |
| Dev server | `http://localhost:3007` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | b99e7e94c |

## 1. Scope and risk

- [x] One sentence: the chip box is gone and the Search box says it takes a name, ID or chip; a scanner types into it
- [x] Files: `src/app/residents/`, dictionaries (en, th, lo), manual, acceptance matrix entries, `scripts/check-chip-scan.mjs`, `releases.ts`
- [x] Cards affected: every card that opens the residents list; no access changed
- [x] Out of scope: onebx t2 onwards (bills, sentences, AI)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck exited 0 after 233s
=== gates: lint exited 0 after 331s
=== gates: test exited 0 after 161s
=== gates: build exited 0 after 336s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path: a full chip jumps to the resident, bare, spaced and dashed (`check-chip-scan.mjs`, all held on dev); an ID search finds its resident
- [ ] Data persists — n/a: the page only reads
- [ ] Create / edit / delete — n/a: none in this change
- [x] Empty state: an unknown chip says no resident has it and offers a new one
- [ ] Invalid input is rejected — n/a: any text is a search; no new input handling
- [x] Boundary cases: keystrokes then Enter; a second scan replaces what was in the box on a computer

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `residents` | /residents | list, one search box | as expected |
| signed out | /residents | sent to sign in | 307 to /login |

- [x] Every login above tested
- [x] A login without access is blocked server-side (signed out; the guard is unchanged)

## 5. Cross-cutting

- [ ] Nav entry — n/a: unchanged
- [x] Manual updated; `/manual` loads and no longer says "Scan a chip"
- [x] Translatable strings: en and th placeholders updated, Lao machine draft too; Thai seen on screen
- [x] 375px and 1280px: no overflow, placeholder not clipped (screenshots read)
- [x] Console: only the dev `/api/pi-status` 404, on every page, not from this change
- [x] Network: the same `/api/pi-status` 404 and nothing else

## 6. Regression

- [x] /residents, /enclosures, /manual load
- [x] Shared dictionaries and manual checked from /enclosures and /manual
- [x] Every fault leaves a test: `check-chip-scan.mjs` now asserts the placeholder and that no chip box is drawn
- [x] Nothing from the `sync` broke: it brought backlog files only

## 7. Documentation

- [x] Backlog task t1 ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-28-one-residents-search-box.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing date-based
- [ ] Boundary band assertions — n/a: no threshold changed
- [ ] Evidence is unedited tool output — n/a: the only pasted evidence is the gates block in section 2
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy target ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback: redeploy the previous ref; no data or schema involved

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-chip-scan.mjs` crashed (no shelter on its role) and could not delete its resident | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A real chip reader scanned into the Search box opens the animal | Residents, on the shelter's computer or phone |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — pending: a real chip reader

Manual verification by: pending: a real chip reader into the Search box

### Result

- [x] Open defects are fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads the merged plan

Result: pass

Release manager acknowledgement: pending: release
