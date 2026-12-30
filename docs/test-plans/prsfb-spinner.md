# Feature test plan

## Header

| | |
|---|---|
| Feature | Every press shows straight away: the shared link highlights and spins |
| Backlog item | `docs/backlog.md` → `#prsfb` t1 |
| Branch / worktree | `claude/prsfb-spinner` @ `C:\Development\Animal_Shelter_prsfb-spinner` |
| Dev server | `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 9ebc1407b |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: every link lights up and shows a spinner from the press until the next page, and a link in a sentence lights up only.
- [x] Files/areas touched listed: `src/components/Link.tsx`, `LinkPending.tsx`, `src/app/globals.css`, the seven places that called LinkPending by hand, `releases.ts`, `manual/en.ts`, backlog tasks, a decision file.
- [x] Cards affected identified: none; nothing about access changes. The public website uses the same Link, so it gets the spinner too.
- [x] Anything explicitly **out of scope** written down: table rows, map areas, drop-downs (t2) and the automatic check (t3); plain `<a>` links.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the gates line, every exit code 0:

```
=== gates: typecheck exited 0 after 62s
=== gates: lint exited 0 after 122s
=== gates: test exited 0 after 119s
=== gates: build exited 0 after 189s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [ ] Constraints harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven in headless Chrome, page requests held 4 s. Menu, current menu entry, card, back link, ActionLink, zone chip, table name, stretched card, in-sentence link and the 375 px drawer: marker present in the first animation frame (10 to 23 ms after the click), box size unchanged, spinner hidden only on the sentence link.
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: navigation only
- [ ] Empty state — n/a: no rows involved
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no values handled

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | all pages | pressed state shows | pass (the proof above) |
| exactly any card | unchanged | unchanged | not run: the change reads no card |
| signed out | public pages | unchanged access | not run: same shared component |

- [ ] Every login above tested — n/a: no access rule is read or changed
- [ ] Server-side block — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no entry added or removed, `NavLinks.tsx` untouched
- [ ] Manual updated (`src/lib/manual/en.ts`): one line under Signing in — pending: added and builds, but not viewed on `/manual`
- [ ] Translatable strings — n/a: no new interface words; the manual is English only
- [x] Mobile viewport (375px): drawer press and back link show the pressed state, nothing moves
- [x] Browser console clean apart from 404s on `/api/pi-status`, which dev has no Pi for
- [x] Network clean apart from the same `/api/pi-status` 404

## 6. Regression

- [x] The pages nearest the change still work: home, residents, enclosures, settings, campaigns, diets, manual were loaded and pressed
- [x] Any shared file touched checked from a second page by loading it (the pages above)
- [ ] Every fault leaves a test — n/a: a new behaviour, not a fault; the automatic check is `#prsfb` t3
- [x] Nothing merged from `main` during `sync` was broken by this branch: the merge brought only backlog tasks

## 7. Documentation

- [x] Backlog task t1 ticked in `docs/backlog-tasks.json`; the item stays open for t2 and t3
- [x] Design choices in `docs/decisions/2026-12-30-prsfb-pressed-link.md`
- [ ] `README.md` still accurate — n/a: it does not describe pressing
- [x] **Release notes.** One line in `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: the timings above are from the driven run

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no dates
- [ ] Boundary assertions — n/a: no threshold
- [ ] Evidence is tool output — n/a: the gates block above is the only pasted evidence
- [ ] Public pages re-checked — deferred: release manager
- [ ] Deploy project ref — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration before deploy — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The spinner and highlight look right on a real phone | any menu press |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to see it on a phone

Manual verification by: pending: see it on a real phone

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: it is committed with the PR
- [ ] Handed to the production release manager — pending: not handed over; the release manager picks this plan up at release

Result: pass

Release manager acknowledgement: pending: at release
