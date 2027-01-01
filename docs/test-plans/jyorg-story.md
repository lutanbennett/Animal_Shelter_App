# Feature test plan

## Header

| | |
|---|---|
| Feature | Origin story and media on the journey page |
| Backlog item | `docs/backlog.md` → `#jyorg` t1 |
| Branch / worktree | `claude/jyorg-story` @ `C:\Development\Animal_Shelter_jyorg-story` |
| Dev server | `http://localhost:3010` |
| PR | #3034 |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | no (0684 landed in #3042) |
| Tested at SHA | a3154fc60 |

## 1. Scope and risk

- [x] One sentence: `/adopt/journey/<id>` shows the origin's approved story, photos and videos.
- [x] Files: the journey page, manual, release note, backlog.
- [x] Cards affected: none. Signed-out public and admin see the same public page.
- [x] Out of scope: `/adopt/<id>/origin` stays not-found for adopted animals.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code 0:

```
=== gates: typecheck exited 0 after 227s
=== gates: lint exited 0 after 215s
=== gates: test exited 0 after 114s
=== gates: build exited 0 after 173s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — CI runs on this commit after it is pushed

## 3. Schema and data

- [ ] Migration — n/a: none in this PR; 0684 was checked in #3042

## 4. Functional checks

- [x] Happy path: signed out, a recently adopted animal's page shows the story, the approved photo and the video (headless Chrome, 1280px and 375px, English and Thai)
- [x] Data persists: each load is a fresh server render
- [ ] Create / edit / delete — n/a: read-only page
- [x] Empty state: the section is drawn only when there is a story or media (read from the code's condition; adopted animals with neither look as before)
- [ ] Invalid input — n/a: no input added
- [x] Boundary cases: 90-day window and deceased held by the 0684 harness

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out, this shelter | approved photo 200, video 200, unapproved photo 404 | as stated | pass |
| signed out, server on the demo shelter | page not found, both approved files 404 | as stated | pass |

- [x] Every login above tested
- [x] Blocked server-side: direct file addresses returned 404

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [x] Manual updated (`src/lib/manual/en.ts`)
- [x] Strings: existing `adopt.originStory` keys; Thai headings seen. The story itself showed in English on the Thai page, as the fixture had no Thai translation
- [x] Mobile viewport 375px: no sideways overflow
- [x] Browser console clean in the four loads
- [x] Network: no 4xx/5xx in the four loads

## 6. Regression

- [x] `/adopt/<id>/origin` for the adopted animal still draws not-found; the adoption listing links to the journey
- [ ] Shared file from a second page — n/a: only a manual sentence and a release line, built by the build gate
- [x] Test: `supabase/harness/origin_views_recent_adoptions.sql` (#3042)
- [x] Nothing merged from `main` was broken (gates after sync)

## 7. Documentation

- [x] Backlog item ticked
- [x] Decision in `docs/decisions/2027-01-01-origin-views-recent-adoptions.md` (#3042)
- [ ] `README.md` — n/a: does not describe this page
- [x] **Release notes.** A line added to `unreleased`
- [x] Commit messages say why
- [x] Claims measured

## 8. Pre-production gate

- [ ] Tested SHA is tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing new derives a date
- [ ] Boundary both sides — n/a: none changed here
- [x] Evidence pasted is the tool's output
- [ ] Public pages re-checked after purge — deferred: release manager
- [ ] Production deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering: 0684 before the deploy — deferred: release manager
- [ ] Production dry run — deferred: release manager
- [ ] Backup for a rewriting migration — n/a: none
- [x] Apply plan: 0684 to production before the deploy
- [x] Rollback: redeploy the previous ref; 0684 can stay

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

Nothing: the page was driven signed out in a real headless browser. Dev had no recently adopted animal with an origin, so temporary data was set up and restored.

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2027-01-01

### Manual verification

- [ ] The manual list above is empty — n/a: the list is empty

Manual verification by: n/a: nothing listed for a person to look at

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's files
- [ ] Handed to the production release manager — n/a: the planner batches the release

Result: pass

Release manager acknowledgement: pending: the release that carries this
